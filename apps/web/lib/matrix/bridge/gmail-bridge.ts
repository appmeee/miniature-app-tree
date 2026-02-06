
import { GmailSyncService } from '@/lib/integrations/gmail/sync';
import { prisma } from '@/lib/db/prisma';
import * as sdk from 'matrix-js-sdk';
import { ChannelType } from '@prisma/client';
import { getMatrixAccessTokenFromCredentials } from '@/lib/matrix/client';
import { decryptCredentials, encryptCredentials } from '@/lib/security/encryption';

// Helper to detect Matrix authentication errors
function isAuthError(error: unknown): boolean {
    const err = error as {
        httpStatus?: number;
        errcode?: string;
        data?: { errcode?: string };
        message?: string;
    };

    if (err?.httpStatus === 401) return true;
    if (err?.errcode === 'M_UNKNOWN_TOKEN') return true;
    if (err?.data?.errcode === 'M_UNKNOWN_TOKEN') return true;

    const message = err?.message?.toLowerCase() || String(error).toLowerCase();
    return message.includes('invalid access token') ||
           message.includes('[401]') ||
           message.includes('m_unknown_token');
}

export class GmailBridge {
    private userId: string;
    private gmailSync: GmailSyncService;
    private matrixClient: sdk.MatrixClient | null = null;
    private pollingInterval: NodeJS.Timeout | null = null;
    private isRefreshingToken = false;

    constructor(userId: string) {
        this.userId = userId;
        this.gmailSync = new GmailSyncService(userId);
    }

    /**
     * Refresh Matrix credentials by calling the account API
     * This fetches a fresh access token from the homeserver
     */
    private async refreshMatrixCredentials(): Promise<boolean> {
        if (this.isRefreshingToken) {
            console.log('[GmailBridge] Token refresh already in progress, waiting...');
            // Wait for the other refresh to complete
            await new Promise(resolve => setTimeout(resolve, 2000));
            return this.matrixClient !== null;
        }

        this.isRefreshingToken = true;
        console.log('[GmailBridge] Refreshing Matrix credentials...');

        try {
            // Stop the old client
            if (this.matrixClient) {
                this.matrixClient.stopClient();
                this.matrixClient = null;
            }

            // Fetch fresh credentials from the API
            // This will re-login or provision a new token
            const response = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/matrix/account`, {
                method: 'POST', // POST forces new device/token
                headers: { 'Content-Type': 'application/json' },
                // Note: In a server context, we need to pass auth differently
                // For now, we'll directly access the database to refresh
            });

            if (!response.ok) {
                // Fallback: directly refresh via database and homeserver
                return await this.refreshTokenDirectly();
            }

            const data = await response.json();
            if (data.provisioned && data.accessToken) {
                // Reinitialize the client with fresh credentials
                await this.initializeWithCredentials(
                    data.accessToken,
                    data.userId,
                    data.homeserver || process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL || 'http://localhost:8008'
                );
                console.log('[GmailBridge] Successfully refreshed Matrix credentials');
                return true;
            }

            return false;
        } catch (error) {
            console.error('[GmailBridge] Failed to refresh credentials via API:', error);
            // Fallback to direct refresh
            return await this.refreshTokenDirectly();
        } finally {
            this.isRefreshingToken = false;
        }
    }

    /**
     * Directly refresh the token by re-logging into the homeserver
     */
    private async refreshTokenDirectly(): Promise<boolean> {
        try {
            const channel = await prisma.channel.findFirst({
                where: { userId: this.userId, type: ChannelType.MATRIX, isActive: true }
            });

            if (!channel?.matrixUserId || !channel.credentials) {
                console.error('[GmailBridge] No Matrix credentials found for direct refresh');
                return false;
            }

            const homeserverUrl = channel.matrixHomeserver || process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL || 'http://localhost:8008';

            // Extract password from encrypted credentials
            let password: string | undefined;
            try {
                const creds = await decryptCredentials(channel.credentials as string) as { password?: string };
                password = creds?.password;
            } catch {
                console.error('[GmailBridge] Failed to decrypt credentials');
                return false;
            }

            if (!password) {
                console.error('[GmailBridge] No password found in credentials');
                return false;
            }

            // Extract username from Matrix user ID (@username:server)
            const username = channel.matrixUserId.split(':')[0].substring(1);

            // Login to get new access token
            console.log('[GmailBridge] Re-authenticating with homeserver...');
            const loginResponse = await fetch(`${homeserverUrl}/_matrix/client/v3/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'm.login.password',
                    identifier: { type: 'm.id.user', user: username },
                    password: password,
                    initial_device_display_name: 'AppMeee Gmail Bridge'
                })
            });

            if (!loginResponse.ok) {
                const error = await loginResponse.text();
                console.error('[GmailBridge] Login failed:', error);
                return false;
            }

            const loginData = await loginResponse.json();
            const newAccessToken = loginData.access_token;
            const newDeviceId = loginData.device_id;

            // Update encrypted credentials with new token
            // Decrypt current, update device info, re-encrypt
            const currentCreds = await decryptCredentials(channel.credentials as string) as Record<string, unknown>;
            const updatedCreds = {
                ...currentCreds,
                devices: {
                    ...(currentCreds.devices as Record<string, unknown> || {}),
                    GMAIL_BRIDGE: {
                        deviceId: newDeviceId,
                        accessToken: newAccessToken,
                        createdAt: new Date().toISOString(),
                    },
                },
            };

            await prisma.channel.update({
                where: { id: channel.id },
                data: {
                    credentials: await encryptCredentials(updatedCreds),
                    matrixDeviceId: newDeviceId, // Keep device ID for reference
                },
            });

            // Reinitialize client
            await this.initializeWithCredentials(
                newAccessToken,
                channel.matrixUserId,
                homeserverUrl
            );

            console.log('[GmailBridge] Successfully refreshed token directly');
            return true;
        } catch (error) {
            console.error('[GmailBridge] Direct token refresh failed:', error);
            return false;
        }
    }

    /**
     * Initialize the Matrix client with given credentials
     */
    private async initializeWithCredentials(accessToken: string, matrixUserId: string, homeserverUrl: string) {
        this.matrixClient = sdk.createClient({
            baseUrl: homeserverUrl,
            accessToken: accessToken,
            userId: matrixUserId,
        });

        await this.matrixClient.startClient({
            initialSyncLimit: 10,
            pendingEventOrdering: sdk.PendingEventOrdering.Detached,
        });

        // Wait for sync to prepare
        await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Sync timeout')), 30000);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (this.matrixClient as any).once('sync', (state: string, prevState: string, data: any) => {
                clearTimeout(timeout);
                if (state === 'PREPARED') resolve();
                else if (state === 'ERROR') reject(new Error(data?.error?.message || 'Sync failed'));
            });
        });

        console.log(`[GmailBridge] Matrix client ready for ${this.userId}`);
    }

    /**
     * Execute a Matrix operation with automatic token refresh on auth errors
     */
    private async withAuthRetry<T>(operation: () => Promise<T>, retryCount = 0): Promise<T> {
        try {
            return await operation();
        } catch (error) {
            if (isAuthError(error) && retryCount < 1) {
                console.log('[GmailBridge] Auth error detected, refreshing token and retrying...');
                const refreshed = await this.refreshMatrixCredentials();
                if (refreshed) {
                    return this.withAuthRetry(operation, retryCount + 1);
                }
            }
            throw error;
        }
    }

    async initialize() {
        // 1. Get Matrix Credentials for the user
        // In a real app, you might use an Application Service (AS) bot to act on behalf of the user,
        // or use the user's own double-puppeted access token.
        // For this MVP, we will assume the user has a linked Matrix account in the DB.

        const channel = await prisma.channel.findFirst({
            where: { userId: this.userId, type: ChannelType.MATRIX, isActive: true }
        });

        if (!channel) {
            console.warn(`[GmailBridge] No Matrix channel found for user ${this.userId}. Bridging disabled.`);
            return;
        }

        // Extract token from encrypted credentials
        const accessToken = await getMatrixAccessTokenFromCredentials(channel.credentials as string | null);

        if (!accessToken) {
            console.warn(`[GmailBridge] No Matrix access token found for user ${this.userId}. Bridging disabled.`);
            return;
        }

        const homeserverUrl = channel.matrixHomeserver || process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL || 'http://localhost:8008';
        const matrixUserId = channel.matrixUserId;

        try {
            await this.initializeWithCredentials(accessToken, matrixUserId!, homeserverUrl);
            console.log(`[GmailBridge] Matrix client started for ${this.userId}`);
        } catch (error) {
            // If initialization fails due to auth error, try refreshing credentials
            if (isAuthError(error)) {
                console.log('[GmailBridge] Auth error during initialization, attempting token refresh...');
                const refreshed = await this.refreshMatrixCredentials();
                if (!refreshed) {
                    console.error('[GmailBridge] Failed to refresh credentials during initialization');
                    throw error;
                }
                console.log(`[GmailBridge] Matrix client started after token refresh for ${this.userId}`);
            } else {
                throw error;
            }
        }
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

        // Use withAuthRetry to handle token expiration
        await this.withAuthRetry(async () => {
            // 1. Ensure Room exists
            const roomId = await this.getOrCreateMatrixRoom(msg.conversation);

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

            const event = await this.matrixClient!.sendHtmlMessage(roomId, content, content); // Simplified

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
        });
    }

    private async getOrCreateMatrixRoom(conversation: any): Promise<string> {
        // Check GmailThread mapping
        const mapping = await prisma.gmailThread.findUnique({
            where: { userId_gmailThreadId: { userId: this.userId, gmailThreadId: conversation.externalId } }
        });

        if (mapping) return mapping.matrixRoomId;

        // Create Room with auth retry wrapper
        const room = await this.withAuthRetry(async () => {
            return this.matrixClient!.createRoom({
                name: conversation.title || 'Gmail Thread',
                topic: `Gmail Thread: ${conversation.title}`,
                visibility: 'private' as any, // sdk.Visibility.Private
                preset: 'private_chat' as any, // sdk.Preset.PrivateChat
            });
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
