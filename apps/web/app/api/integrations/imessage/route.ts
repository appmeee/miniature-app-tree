import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth/auth.config';
import { IMessageClient, isMacOS } from '@/lib/integrations/imessage/client';

// Only enable on macOS
const isEnabled = isMacOS();
let client: IMessageClient | null = null;

if (isEnabled) {
  client = new IMessageClient();
}

export async function GET(req: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authConfig);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if running on macOS
    if (!isEnabled || !client) {
      return NextResponse.json({
        error: 'iMessage integration is only available on macOS',
        platform: process.platform
      }, { status: 400 });
    }

    // Check permissions
    const permissions = await client.checkPermissions();
    if (!permissions.hasFullDiskAccess) {
      return NextResponse.json({
        error: 'Full Disk Access permission required',
        instructions: 'Go to System Settings > Privacy & Security > Full Disk Access and add this application',
        permissions
      }, { status: 403 });
    }

    // Get query parameters
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'permissions':
        return NextResponse.json({ permissions });

      case 'messages':
        const limit = parseInt(searchParams.get('limit') || '50');
        const messages = await client.getRecentMessages(limit);
        return NextResponse.json({ messages });

      case 'chats':
        const chatsLimit = parseInt(searchParams.get('limit') || '20');
        const chats = await client.getRecentChats(chatsLimit);
        return NextResponse.json({ chats });

      default:
        return NextResponse.json({
          available: true,
          platform: process.platform,
          permissions
        });
    }
  } catch (error) {
    console.error('iMessage API error:', error);
    return NextResponse.json({
      error: 'Failed to access iMessage',
      message: error.message
    }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authConfig);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if running on macOS
    if (!isEnabled || !client) {
      return NextResponse.json({
        error: 'iMessage integration is only available on macOS'
      }, { status: 400 });
    }

    // Check permissions
    const permissions = await client.checkPermissions();
    if (!permissions.hasAutomationPermission) {
      return NextResponse.json({
        error: 'Automation permission required',
        instructions: 'Go to System Settings > Privacy & Security > Automation and allow Messages access',
        permissions
      }, { status: 403 });
    }

    // Parse request body
    const body = await req.json();
    const { recipient, message } = body;

    if (!recipient || !message) {
      return NextResponse.json({
        error: 'Missing required fields: recipient, message'
      }, { status: 400 });
    }

    // Send message
    const success = await client.sendMessage(recipient, message);

    // Log to audit trail
    console.log(`iMessage sent by ${session.user?.email} to ${recipient}`);

    return NextResponse.json({
      success,
      recipient,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('iMessage send error:', error);
    return NextResponse.json({
      error: 'Failed to send iMessage',
      message: error.message
    }, { status: 500 });
  }
}