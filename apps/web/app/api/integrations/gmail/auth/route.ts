import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { GmailClient } from '@/lib/integrations/gmail/client';
import { z } from 'zod';
import { google } from 'googleapis';

// Gmail OAuth configuration - uses Brand credentials
const GMAIL_CLIENT_ID = process.env.GOOGLE_CLIENT_ID_BRAND;
const GMAIL_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET_BRAND;
const GMAIL_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI ||
  (process.env.NEXTAUTH_URL ? `${process.env.NEXTAUTH_URL}/api/integrations/gmail/auth` : 'http://localhost:3000/api/integrations/gmail/auth');

const stateSchema = z.object({
  userId: z.string(),
  returnUrl: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    // Handle OAuth error
    if (error) {
      console.error('Gmail OAuth error:', error);
      return NextResponse.redirect(
        new URL(`/settings/integrations?error=${error}`, request.url)
      );
    }

    // If no code, initiate OAuth flow
    if (!code) {
      const gmailClient = new GmailClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: searchParams.get('returnUrl') || '/settings/integrations',
      };

      const authUrl = await gmailClient.getAuthUrl(
        Buffer.from(JSON.stringify(stateData)).toString('base64')
      );

      return NextResponse.redirect(authUrl);
    }

    // Handle OAuth callback
    if (code && state) {
      try {
        // Decode state
        const stateData = stateSchema.parse(
          JSON.parse(Buffer.from(state, 'base64').toString())
        );

        // Verify user matches
        if (stateData.userId !== session.user.id) {
          throw new Error('State mismatch');
        }

        // Exchange code for tokens and get user profile
        const gmailClient = new GmailClient(session.user.id);

        // First get the tokens using Brand credentials
        if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET) {
          throw new Error('Gmail OAuth credentials not configured');
        }

        const oauth2Client = new google.auth.OAuth2(
          GMAIL_CLIENT_ID,
          GMAIL_CLIENT_SECRET,
          GMAIL_REDIRECT_URI
        );

        const { tokens } = await oauth2Client.getToken(code);
        oauth2Client.setCredentials(tokens);

        // Get user's email
        const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
        const profile = await gmail.users.getProfile({ userId: 'me' });
        const email = profile.data.emailAddress!;

        // Now handle the callback with email
        await gmailClient.handleCallback(code, email);

        // Redirect to success page
        return NextResponse.redirect(
          new URL(
            stateData.returnUrl || '/settings/integrations?success=gmail',
            request.url
          )
        );
      } catch (error) {
        console.error('Gmail OAuth callback error:', error);
        return NextResponse.redirect(
          new URL('/settings/integrations?error=oauth_failed', request.url)
        );
      }
    }

    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  } catch (error) {
    console.error('Gmail auth route error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}