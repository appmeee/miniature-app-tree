/**
 * Bridge Adapters Index
 *
 * Exports all Matrix-bridged platform adapters.
 * These adapters wrap mautrix bridges via the Matrix Synapse server.
 */

export { WhatsAppBridgeAdapter } from "./whatsapp";
export { SignalBridgeAdapter } from "./signal";
export { DiscordBridgeAdapter } from "./discord";
export { SlackBridgeAdapter } from "./slack";
export { IMessageBridgeAdapter } from "./imessage";
export { LinkedInBridgeAdapter } from "./linkedin";
export { GoogleMessagesBridgeAdapter } from "./googlemessages";
export { GoogleVoiceBridgeAdapter } from "./googlevoice";
export { TelegramBridgeAdapter } from "./telegram";
export { MessengerBridgeAdapter } from "./messenger";
export { InstagramBridgeAdapter } from "./instagram";

// Re-export types for convenience
export type {
  BridgeAdapter,
  BridgeLoginMethod,
  BridgeLoginResult,
  BridgeStatus,
  BridgeCapabilities,
} from "../../types";
