import { IMessageService, Message } from './imessage-service';
import { FSWatcher } from 'chokidar';
import { homedir } from 'os';
import { join } from 'path';

interface MessageSyncOptions {
  messageService: IMessageService;
  onNewMessage: (message: Message) => void;
  interval?: number;
}

export function startMessageSync(options: MessageSyncOptions) {
  const { messageService, onNewMessage, interval = 5000 } = options;

  let syncTimer: NodeJS.Timer | null = null;
  let isChecking = false;
  let lastCheckTime = new Date();

  // Function to check for new messages
  const checkForNewMessages = async () => {
    if (isChecking) return;

    isChecking = true;
    try {
      const messages = await messageService.getNewMessages();

      // Filter messages that are newer than our last check
      const newMessages = messages.filter(msg => msg.date > lastCheckTime);

      // Process each new message
      for (const message of newMessages) {
        console.log(`New message detected: ${message.id}`);
        onNewMessage(message);
      }

      if (newMessages.length > 0) {
        lastCheckTime = new Date();
      }
    } catch (error) {
      console.error('Error checking for new messages:', error);
    } finally {
      isChecking = false;
    }
  };

  // Watch the Messages database file for changes (more efficient than polling)
  const dbPath = join(homedir(), 'Library', 'Messages', 'chat.db');
  const dbWalPath = `${dbPath}-wal`; // Write-ahead logging file

  const watcher = new FSWatcher({
    paths: [dbPath, dbWalPath],
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 1000,
      pollInterval: 100
    }
  });

  watcher.on('change', async (path) => {
    console.log(`Messages database changed: ${path}`);
    // Debounce to avoid multiple checks
    if (!isChecking) {
      setTimeout(checkForNewMessages, 500);
    }
  });

  watcher.on('error', (error) => {
    console.error('File watcher error:', error);
  });

  // Also run periodic checks as a fallback
  syncTimer = setInterval(checkForNewMessages, interval);

  // Initial check
  checkForNewMessages();

  console.log(`Message sync started (checking every ${interval}ms + file watch)`);

  // Return cleanup function
  return () => {
    if (syncTimer) {
      clearInterval(syncTimer);
      syncTimer = null;
    }
    watcher.close();
    console.log('Message sync stopped');
  };
}