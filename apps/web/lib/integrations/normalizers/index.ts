/**
 * Message normalizers - transform platform-specific formats to unified structure.
 */

// Base interface
export { type MessageNormalizer, BaseNormalizer } from "./base";

// Platform normalizers
export { DiscordNormalizer, getDiscordNormalizer } from "./discord";
export {
  SlackNormalizer,
  getSlackNormalizer,
  createSlackNormalizer,
} from "./slack";
export {
  GmailNormalizer,
  getGmailNormalizer,
  createGmailNormalizer,
} from "./gmail";

// TODO: Add more normalizers as they are implemented
// export { IMessageNormalizer, getIMessageNormalizer } from './imessage';
// export { MatrixNormalizer, getMatrixNormalizer } from './matrix';
