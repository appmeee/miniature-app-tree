import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';


import { SlackClient } from '@/lib/integrations/slack/client';
import { z } from 'zod';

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
      console.error('Slack OAuth error:', error);
      return NextResponse.redirect(
        new URL(`/integrations?error=${error}`, request.url)
      );
    }

    // If no code, initiate OAuth flow
    if (!code) {
      const slackClient = new SlackClient(session.user.id);

      // Create state parameter
      const stateData = {
        userId: session.user.id,
        returnUrl: searchParams.get('returnUrl') || '/integrations',
      };

      const authUrl = slackClient.getAuthUrl(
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

        // Exchange code for tokens
        const slackClient = new SlackClient(session.user.id);
        const { teamName } = await slackClient.handleCallback(code);

        // Redirect to success page
        return NextResponse.redirect(
          new URL(
            `${stateData.returnUrl}?success=slack&team=${encodeURIComponent(teamName)}`,
            request.url
          )
        );
      } catch (error) {
        console.error('Slack OAuth callback error:', error);
        return NextResponse.redirect(
          new URL('/integrations?error=oauth_failed', request.url)
        );
      }
    }

    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  } catch (error) {
    console.error('Slack auth route error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}