import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { ChannelType } from '@prisma/client';
import { GmailBridge } from '@/lib/matrix/bridge/gmail-bridge';

export const dynamic = 'force-dynamic'; // Prevent caching

export async function GET(request: NextRequest) {
    // Verify cron secret (skip in development for testing)
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (process.env.NODE_ENV !== 'development') {
        if (!cronSecret) {
            console.error('[GmailSync] CRON_SECRET not configured');
            return NextResponse.json(
                { error: 'Server misconfiguration' },
                { status: 500 }
            );
        }
        if (authHeader !== `Bearer ${cronSecret}`) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
    }

    try {
        // Find all users with active Gmail channels
        const channels = await prisma.channel.findMany({
            where: {
                type: ChannelType.GMAIL,
                isActive: true,
            },
            distinct: ['userId'], // One bridge instance per user
            select: { userId: true }
        });

        console.log(`[Cron] Starting Gmail sync for ${channels.length} users`);

        const results = await Promise.allSettled(channels.map(async (c) => {
            const bridge = new GmailBridge(c.userId);
            // We only initialize to setup the client, then sync
            await bridge.initialize();
            await bridge.sync();
            return c.userId;
        }));

        const successful = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected').length;

        console.log(`[Cron] Gmail sync completed. Success: ${successful}, Failed: ${failed}`);

        return NextResponse.json({
            success: true,
            syncedUsers: successful,
            failedUsers: failed,
            total: channels.length
        });
    } catch (error) {
        console.error('Gmail Cron Sync Error:', error);
        return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
    }
}
