import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { SlackClient } from "@/lib/integrations/slack/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";
import {
  canAddIntegrationAccount,
  canAddAnyIntegration,
} from "@/lib/billing/subscription";

const stateSchema = z.object({
  userId: z.string(),
  returnUrl: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    // Handle OAuth error
    if (error) {
      console.error("Slack OAuth error:", error);
      return NextResponse.redirect(
        new URL(`/integrations?error=${error}`, request.url),
      );
    }

    // If no code, initiate OAuth flow
    if (!code) {
      // ═══════════════════════════════════════════════════════════════════════
      // PLAN-BASED LIMIT CHECK (PRE-OAUTH)
      // Prevents users from starting OAuth if they've hit their account limit
      // ═══════════════════════════════════════════════════════════════════════
      const [slackChannelCount, totalChannelCount] = await Promise.all([
        prisma.channel.count({
          where: {
            userId: session.user.id,
            type: ChannelType.SLACK,
            isActive: true,
          },
        }),
        // Exclude Matrix from total count - it's core infrastructure, not a user integration
        prisma.channel.count({
          where: {
            userId: session.user.id,
            isActive: true,
            type: { not: ChannelType.MATRIX },
          },
        }),
      ]);

      // Check per-integration limit
      const integrationCheck = await canAddIntegrationAccount(
        session.user.id,
        "slack",
        slackChannelCount,
      );
      if (!integrationCheck.allowed) {
        console.warn(
          `[Slack OAuth] User ${session.user.id} blocked: ${integrationCheck.reason}`,
        );
        return NextResponse.redirect(
          new URL(
            `/app?error=limit_reached&details=${encodeURIComponent(integrationCheck.reason || "Limit reached")}`,
            request.url,
          ),
        );
      }

      // Check total integrations limit
      const totalCheck = await canAddAnyIntegration(
        session.user.id,
        totalChannelCount,
      );
      if (!totalCheck.allowed) {
        console.warn(
          `[Slack OAuth] User ${session.user.id} blocked (total): ${totalCheck.reason}`,
        );
        return NextResponse.redirect(
          new URL(
            `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
            request.url,
          ),
        );
      }

      const slackClient = new SlackClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: (() => {
          const url = searchParams.get("returnUrl") || "/integrations";
          return url.startsWith("/") && !url.startsWith("//") ? url : "/integrations";
        })(),
      };

      const authUrl = slackClient.getAuthUrl(
        Buffer.from(JSON.stringify(stateData)).toString("base64"),
      );

      return NextResponse.redirect(authUrl);
    }

    // Handle OAuth callback
    if (code && state) {
      try {
        // Decode state
        const stateData = stateSchema.parse(
          JSON.parse(Buffer.from(state, "base64").toString()),
        );

        // Verify user matches
        if (stateData.userId !== session.user.id) {
          throw new Error("State mismatch");
        }

        // ═══════════════════════════════════════════════════════════════════════
        // PLAN-BASED LIMIT CHECK (POST-OAUTH) - SECURITY
        // Double-check limits in callback to prevent race conditions/timing attacks
        // User might have added accounts elsewhere while OAuth was in progress
        // ═══════════════════════════════════════════════════════════════════════
        const [slackChannelCount, totalChannelCount] = await Promise.all([
          prisma.channel.count({
            where: {
              userId: session.user.id,
              type: ChannelType.SLACK,
              isActive: true,
            },
          }),
          // Exclude Matrix from total count - it's core infrastructure, not a user integration
          prisma.channel.count({
            where: {
              userId: session.user.id,
              isActive: true,
              type: { not: ChannelType.MATRIX },
            },
          }),
        ]);

        const integrationCheck = await canAddIntegrationAccount(
          session.user.id,
          "slack",
          slackChannelCount,
        );
        if (!integrationCheck.allowed) {
          console.warn(
            `[Slack OAuth] Callback blocked - user ${session.user.id} hit limit during OAuth: ${integrationCheck.reason}`,
          );
          return NextResponse.redirect(
            new URL(
              `/app?error=limit_reached&details=${encodeURIComponent(integrationCheck.reason || "Limit reached")}`,
              request.url,
            ),
          );
        }

        const totalCheck = await canAddAnyIntegration(
          session.user.id,
          totalChannelCount,
        );
        if (!totalCheck.allowed) {
          console.warn(
            `[Slack OAuth] Callback blocked - user ${session.user.id} hit total limit during OAuth: ${totalCheck.reason}`,
          );
          return NextResponse.redirect(
            new URL(
              `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
              request.url,
            ),
          );
        }

        // Exchange code for tokens
        const slackClient = new SlackClient(session.user.id);
        const { teamName } = await slackClient.handleCallback(code);

        // Redirect to success page
        return NextResponse.redirect(
          new URL(
            `${stateData.returnUrl && stateData.returnUrl.startsWith("/") && !stateData.returnUrl.startsWith("//") ? stateData.returnUrl : "/integrations"}?success=slack&team=${encodeURIComponent(teamName)}`,
            request.url,
          ),
        );
      } catch (error) {
        console.error("Slack OAuth callback error:", error);
        return NextResponse.redirect(
          new URL("/integrations?error=oauth_failed", request.url),
        );
      }
    }

    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  } catch (error) {
    console.error("Slack auth route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
