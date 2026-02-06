/**
 * Integration Adapters
 * Unified interface implementations for each platform.
 */

// Discord
export {
  DiscordAdapter,
  DiscordAdapterFactory,
  registerDiscordAdapter,
  createDiscordAdapter,
} from "./discord";

// Slack
export {
  SlackAdapter,
  SlackAdapterFactory,
  registerSlackAdapter,
  createSlackAdapter,
} from "./slack";

// Gmail
export {
  GmailAdapter,
  GmailAdapterFactory,
  registerGmailAdapter,
  createGmailAdapter,
} from "./gmail";

// Outlook
export {
  OutlookAdapter,
  OutlookAdapterFactory,
  registerOutlookAdapter,
  createOutlookAdapter,
} from "./outlook";

// Teams
export {
  TeamsAdapter,
  TeamsAdapterFactory,
  registerTeamsAdapter,
  createTeamsAdapter,
} from "./teams";

/**
 * Register all adapters with the global registry.
 * Call this once at application startup.
 */
export function registerAllAdapters(): void {
  const { registerDiscordAdapter } = require("./discord");
  const { registerSlackAdapter } = require("./slack");
  const { registerGmailAdapter } = require("./gmail");
  const { registerOutlookAdapter } = require("./outlook");
  const { registerTeamsAdapter } = require("./teams");

  registerDiscordAdapter();
  registerSlackAdapter();
  registerGmailAdapter();
  registerOutlookAdapter();
  registerTeamsAdapter();
}
