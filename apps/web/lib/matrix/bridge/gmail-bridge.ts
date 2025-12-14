
import { GmailSyncService } from '@/lib/integrations/gmail/sync';
import { prisma } from '@/lib/db/prisma';
import * as sdk from 'matrix-js-sdk';
import { ChannelType } from '@prisma/client';

export class GmailBridge {
    private userId: string;
    private gmailSync: GmailSyncService;
    private matrixClient: sdk.MatrixClient | null = null;
    private pollingInterval: NodeJS.Timeout | null = null;

    constructor(userId: string) {
        this.userId = userId;
        this.gmailSync = new GmailSyncService(userId);
    }

    async initialize() {
        // 1. Get Matrix Credentials for the user
        // In a real app, you might use an Application Service (AS) bot to act on behalf of the user,
        // or use the user's own double-puppeted access token.
        // For this MVP, we will assume the user has a linked Matrix account in the DB.

        // We'll fetch the user's matrix bridge config or just use the main user's matrix credentials if stored.
        // For now, let's assume we can get an accessToken from the Channel or User model.
        // NOTE: This usually requires the user to have logged in to Matrix via the app.

        const channel = await prisma.channel.findFirst({
            where: { userId: this.userId, type: ChannelType.MATRIX, isActive: true }
        });

        if (!channel || !channel.matrixAccessToken) {
            console.warn(`[GmailBridge] No Matrix channel found for user ${this.userId}. Bridging disabled.`);
            return;
        }

        // Decrypt if necessary (assuming plaintext for MVP prompt simplicity unless specified)
        const accessToken = channel.matrixAccessToken;
        const homeserverUrl = channel.matrixHomeserver || process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL || 'http://localhost:8008';
        const matrixUserId = channel.matrixUserId;

        this.matrixClient = sdk.createClient({
            baseUrl: homeserverUrl,
            accessToken: accessToken,
            userId: matrixUserId!,
        });

        await this.matrixClient.startClient({ initialSyncLimit: 10 });

        // Wait for sync to prepare
        await new Promise<void>((resolve) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (this.matrixClient as any).once('sync', (state: string) => {
                if (state === 'PREPARED') resolve();
            });
        });

        console.log(`[GmailBridge] Matrix client started for ${this.userId}`);
    }

    async start() {
        await this.initialize();
        if (!this.matrixClient) return;

        // Start polling Gmail
        // In a real AS, this would be event-driven.
        console.log('[GmailBridge] Starting sync loop...');

        this.pollingInterval = setInterval(async () => {
            await this.syncLoop();
        }, 60 * 1000); // Check every minute

        // Initial sync
        await this.syncLoop();
    }

    async stop() {
        if (this.pollingInterval) clearInterval(this.pollingInterval);
        if (this.matrixClient) this.matrixClient.stopClient();
    }

    async sync() {
        console.log('[GmailBridge] Syncing Gmail...');
        try {
            // 1. Sync from Gmail to DB
            // We need to modify GmailSyncService to return the IDs of what it synced,
            // OR we just query the DB for un-bridged messages.
            await this.gmailSync.syncMessages();

            // 2. Bridge DB -> Matrix
            await this.bridgeToMatrix();

        } catch (e) {
            console.error('[GmailBridge] Sync failed', e);
        }
    }

    private async syncLoop() {
        await this.sync();
    }

    private async bridgeToMatrix() {
        // Find messages in Gmail channels that don't have a MatrixEventSync entry
        // and aren't outbound (we don't need to bridge our own sent emails back to Matrix if we sent them FROM Matrix)
        // But we DO need to bridge them if we sent them from Gmail web UI.

        const unbridgedMessages = await prisma.message.findMany({
            where: {
                channel: { type: ChannelType.GMAIL, userId: this.userId },
                matrixEventSync: { is: null },
                // Safety: limit batch size
                createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24h only
            },
            include: { conversation: true },
            take: 50
        });

        for (const msg of unbridgedMessages) {
            try {
                await this.processMessage(msg);
            } catch (e) {
                console.error(`[GmailBridge] Failed to bridge message ${msg.id}`, e);
            }
        }
    }

    private async processMessage(msg: any) {
        if (!this.matrixClient) return;

        // 1. Ensure Room exists
        let roomId = await this.getOrCreateMatrixRoom(msg.conversation);

        // 2. Send Message to Matrix
        // We simply use the user's client to send it. 
        // In a full bridge, we'd use a "Ghost" user (e.g. @gmail_sender:server) 
        // but for this "Double Puppeting" style personal bridge, we send as the user 
        // or (better) we just post it.

        // Wait: If I send it as ME, it looks like I said it. 
        // If the email is FROM someone else, I should realistically receive it.
        // Since this is a Personal Bridge (not an AS with virtual users), 
        // it's tricky to make it look like "Sender Name".
        // Usually, we just format it: "[Sender Name]: Body"

        const senderName = msg.from;
        const content = `**${senderName}**: ${msg.content}`;

        const event = await this.matrixClient.sendHtmlMessage(roomId, content, content); // Simplified

        // 3. Mark as bridged
        await prisma.matrixEventSync.create({
            data: {
                matrixEventId: event.event_id,
                messageId: msg.id,
                roomId: roomId,
                eventType: 'm.room.message'
            }
        });

        console.log(`[GmailBridge] Bridged message ${msg.id} to room ${roomId}`);
    }

    private async getOrCreateMatrixRoom(conversation: any): Promise<string> {
        // Check GmailThread mapping
        const mapping = await prisma.gmailThread.findUnique({
            where: { userId_gmailThreadId: { userId: this.userId, gmailThreadId: conversation.externalId } }
        });

        if (mapping) return mapping.matrixRoomId;

        // Create Room
        // We create a private room for this thread
        const room = await this.matrixClient!.createRoom({
            name: conversation.title || 'Gmail Thread',
            topic: `Gmail Thread: ${conversation.title}`,
            visibility: 'private' as any, // sdk.Visibility.Private
            preset: 'private_chat' as any, // sdk.Preset.PrivateChat
        });

        // Save Mapping
        await prisma.gmailThread.create({
            data: {
                userId: this.userId,
                gmailThreadId: conversation.externalId,
                matrixRoomId: room.room_id,
                subject: conversation.title
            }
        });

        return room.room_id;
    }
}
