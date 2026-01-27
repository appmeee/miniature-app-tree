
import { prisma } from '@/lib/db/prisma';
import { GmailBridge } from './bridge/gmail-bridge';
import { ChannelType } from '@prisma/client';

export class BridgeManager {
    private static instance: BridgeManager;
    private bridges: Map<string, GmailBridge> = new Map();
    private isRunning = false;
    private syncInterval: NodeJS.Timeout | null = null;
    private readonly SYNC_INTERVAL_MS = 30000; // 30 seconds

    private constructor() { }

    public static getInstance(): BridgeManager {
        if (!BridgeManager.instance) {
            BridgeManager.instance = new BridgeManager();
        }
        return BridgeManager.instance;
    }

    public async start() {
        if (this.isRunning) return;
        this.isRunning = true;
        console.log('[BridgeManager] Starting background services...');

        // Perform an initial sync immediately
        await this.syncAll();

        // Start the interval
        this.syncInterval = setInterval(() => {
            this.syncAll();
        }, this.SYNC_INTERVAL_MS);
    }

    public stop() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
        this.isRunning = false;
        console.log('[BridgeManager] Stopped background services.');
    }

    private async syncAll() {
        console.log('[BridgeManager] Running scheduled sync...');

        try {
            // Find all active Gmail channels
            const channels = await prisma.channel.findMany({
                where: { type: ChannelType.GMAIL, isActive: true },
                distinct: ['userId'],
                select: { userId: true }
            });

            // Initialize any new bridges first (sequential to avoid race conditions on bridge creation)
            for (const c of channels) {
                if (!this.bridges.has(c.userId)) {
                    const bridge = new GmailBridge(c.userId);
                    try {
                        await bridge.initialize();
                        this.bridges.set(c.userId, bridge);
                    } catch (e) {
                        console.error(`[BridgeManager] Failed to init bridge for user ${c.userId}`, e);
                    }
                }
            }

            // Run all syncs in parallel
            await Promise.all(
                channels
                    .filter(c => this.bridges.has(c.userId))
                    .map(c => {
                        const bridge = this.bridges.get(c.userId)!;
                        return bridge.sync().catch(e => {
                            console.error(`[BridgeManager] Sync error for user ${c.userId}`, e);
                        });
                    })
            );
        } catch (error) {
            console.error('[BridgeManager] Fatal error in sync loop', error);
        }
    }
}
