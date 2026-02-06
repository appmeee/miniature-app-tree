import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { GmailSyncService } from "@/lib/integrations/gmail/sync";
import { z } from "zod";
import { google } from "googleapis";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";
import {
  canAddIntegrationAccount,
  canAddAnyIntegration,
} from "@/lib/billing/subscription";

// Gmail OAuth configuration
const GMAIL_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GMAIL_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ||
  (process.env.NEXTAUTH_URL
    ? `${process.env.NEXTAUTH_URL}/api/integrations/gmail/auth`
    : "https://localhost:3000/api/integrations/gmail/auth");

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

    // Handle OAuth error from Google
    if (error) {
      console.error("[Gmail OAuth] Google returned error:", error);
      return NextResponse.redirect(new URL(`/app?error=${error}`, request.url));
    }

    // If no code, initiate OAuth flow
    if (!code) {
      // ═══════════════════════════════════════════════════════════════════════
      // PLAN-BASED LIMIT CHECK (PRE-OAUTH)
      // Prevents users from starting OAuth if they've hit their account limit
      // ═══════════════════════════════════════════════════════════════════════
      const [gmailChannelCount, totalChannelCount] = await Promise.all([
        prisma.channel.count({
          where: {
            userId: session.user.id,
            type: ChannelType.GMAIL,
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
        "gmail",
        gmailChannelCount,
      );
      if (!integrationCheck.allowed) {
        console.warn(
          `[Gmail OAuth] User ${session.user.id} blocked: ${integrationCheck.reason}`,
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
          `[Gmail OAuth] User ${session.user.id} blocked (total): ${totalCheck.reason}`,
        );
        return NextResponse.redirect(
          new URL(
            `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
            request.url,
          ),
        );
      }

      const gmailClient = new GmailClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: searchParams.get("returnUrl") || "/app?success=gmail",
      };

      const authUrl = await gmailClient.getAuthUrl(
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
        const [gmailChannelCount, totalChannelCount] = await Promise.all([
          prisma.channel.count({
            where: {
              userId: session.user.id,
              type: ChannelType.GMAIL,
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
          "gmail",
          gmailChannelCount,
        );
        if (!integrationCheck.allowed) {
          console.warn(
            `[Gmail OAuth] Callback blocked - user ${session.user.id} hit limit during OAuth: ${integrationCheck.reason}`,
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
            `[Gmail OAuth] Callback blocked - user ${session.user.id} hit total limit during OAuth: ${totalCheck.reason}`,
          );
          return NextResponse.redirect(
            new URL(
              `/app?error=limit_reached&details=${encodeURIComponent(totalCheck.reason || "Limit reached")}`,
              request.url,
            ),
          );
        }

        // Exchange code for tokens and get user profile
        const gmailClient = new GmailClient(session.user.id);

        // First get the tokens using Brand credentials
        if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET) {
          throw new Error("Gmail OAuth credentials not configured");
        }

        const oauth2Client = new google.auth.OAuth2(
          GMAIL_CLIENT_ID,
          GMAIL_CLIENT_SECRET,
          GMAIL_REDIRECT_URI,
        );

        const { tokens } = await oauth2Client.getToken(code);
        oauth2Client.setCredentials(tokens);

        // Get user's email
        const gmail = google.gmail({ version: "v1", auth: oauth2Client });
        const profile = await gmail.users.getProfile({ userId: "me" });
        const email = profile.data.emailAddress!;

        // Now handle the callback with tokens and email
        console.log(
          "[Gmail OAuth] Saving channel for user:",
          session.user.id,
          "email:",
          email,
        );
        await gmailClient.handleCallback(tokens, email);
        console.log("[Gmail OAuth] Channel saved successfully");

        // Trigger initial sync (don't await - let it run in background)
        const syncService = new GmailSyncService(session.user.id);
        syncService
          .syncMessages()
          .then((result) => {
            console.log("[Gmail OAuth] Initial sync completed:", result);
          })
          .catch((err) => {
            console.error("[Gmail OAuth] Initial sync failed:", err);
          });

        // Redirect to app on success
        return NextResponse.redirect(
          new URL(stateData.returnUrl || "/app?success=gmail", request.url),
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        const errorStack = error instanceof Error ? error.stack : "";
        console.error("[Gmail OAuth] Callback error:", errorMessage);
        console.error("[Gmail OAuth] Stack:", errorStack);

        // Include error details in redirect for debugging
        const encodedError = encodeURIComponent(errorMessage.substring(0, 100));
        return NextResponse.redirect(
          new URL(
            `/app?error=oauth_failed&details=${encodedError}`,
            request.url,
          ),
        );
      }
    }

    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  } catch (error) {
    console.error("Gmail auth route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
