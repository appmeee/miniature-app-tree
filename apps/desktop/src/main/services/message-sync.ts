import { IMessageService, Message } from "./imessage-service";

interface MessageSyncOptions {
  messageService: IMessageService;
  onNewMessage: (message: Message) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export function startMessageSync(options: MessageSyncOptions) {
  const { messageService, onNewMessage, onConnectionChange } = options;

  // Set up message handler for real-time messages
  const messageHandler = (message: Message) => {
    console.log(`New message received: ${message.id}`);
    onNewMessage(message);
  };

  // Register the message handler
  messageService.onMessage(messageHandler);

  // Monitor connection status
  const statusInterval = setInterval(() => {
    const isConnected = messageService.isConnected();
    const status = messageService.getBridgeStatus();

    console.log(
      `Bridge status: ${status.state}, Messages processed: ${status.messagesProcessed}`,
    );

    if (onConnectionChange) {
      onConnectionChange(isConnected);
    }
  }, 5000);

  console.log("Message sync started with iMessage bridge");

  // Return cleanup function
  return () => {
    messageService.removeMessageHandler(messageHandler);
    clearInterval(statusInterval);
    console.log("Message sync stopped");
  };
}
