import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { TeamsClient, TeamsSyncService } from "@/lib/integrations/teams";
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
    const errorDescription = searchParams.get("error_description");

    // Handle OAuth error from Microsoft
    if (error) {
      console.error(
        "[Teams OAuth] Microsoft returned error:",
        error,
        errorDescription,
      );
      return NextResponse.redirect(
        new URL(
          `/app?error=${error}&details=${encodeURIComponent(errorDescription || "")}`,
          request.url,
        ),
      );
    }

    // If no code, initiate OAuth flow
    if (!code) {
      // ═══════════════════════════════════════════════════════════════════════
      // PLAN-BASED LIMIT CHECK (PRE-OAUTH)
      // Prevents users from starting OAuth if they've hit their account limit
      // ═══════════════════════════════════════════════════════════════════════
      const [teamsChannelCount, totalChannelCount] = await Promise.all([
        prisma.channel.count({
          where: {
            userId: session.user.id,
            type: ChannelType.TEAMS,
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
        "teams",
        teamsChannelCount,
      );
      if (!integrationCheck.allowed) {
        console.warn(
          `[Teams OAuth] User ${session.user.id} blocked: ${integrationCheck.reason}`,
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
          `[Teams OAuth] User ${session.user.id} blocked (total): ${totalCheck.reason}`,
        );
        return NextResponse.redirect(
          new URL(
            `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
            request.url,
          ),
        );
      }

      const teamsClient = new TeamsClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: (() => {
          const url = searchParams.get("returnUrl") || "/app?success=teams";
          return url.startsWith("/") && !url.startsWith("//") ? url : "/app?success=teams";
        })(),
      };

      const authUrl = teamsClient.getAuthUrl(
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
        const [teamsChannelCount, totalChannelCount] = await Promise.all([
          prisma.channel.count({
            where: {
              userId: session.user.id,
              type: ChannelType.TEAMS,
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
          "teams",
          teamsChannelCount,
        );
        if (!integrationCheck.allowed) {
          console.warn(
            `[Teams OAuth] Callback blocked - user ${session.user.id} hit limit during OAuth: ${integrationCheck.reason}`,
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
            `[Teams OAuth] Callback blocked - user ${session.user.id} hit total limit during OAuth: ${totalCheck.reason}`,
          );
          return NextResponse.redirect(
            new URL(
              `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
              request.url,
            ),
          );
        }

        // Exchange code for tokens
        const teamsClient = new TeamsClient(session.user.id);
        const tokens = await teamsClient.exchangeCodeForTokens(code);

        // Get user's email
        const profile = await teamsClient.getUserProfile(tokens.access_token);
        console.log("[Teams OAuth] User profile:", profile.email);

        // Save channel with tokens
        await teamsClient.handleCallback(tokens, profile.email);
        console.log("[Teams OAuth] Channel saved successfully");

        // Trigger initial sync (don't await - let it run in background)
        const syncService = new TeamsSyncService(session.user.id);
        syncService
          .syncMessages()
          .then((result) => {
            console.log("[Teams OAuth] Initial sync completed:", result);
          })
          .catch((err) => {
            console.error("[Teams OAuth] Initial sync failed:", err);
          });

        // Redirect to app on success - use NEXTAUTH_URL to ensure correct domain
        const baseUrl = process.env.NEXTAUTH_URL || request.nextUrl.origin;
        return NextResponse.redirect(
          new URL(
            stateData.returnUrl && stateData.returnUrl.startsWith("/") && !stateData.returnUrl.startsWith("//")
              ? stateData.returnUrl
              : "/app?success=teams",
            baseUrl,
          ),
        );
      } catch (error) {
        console.error("[Teams OAuth] Callback error:", error);

        return NextResponse.redirect(
          new URL(
            `/app?error=oauth_failed&details=connection_failed`,
            request.url,
          ),
        );
      }
    }

    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  } catch (error) {
    console.error("Teams auth route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
