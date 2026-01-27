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
} from './discord';

// Slack
export {
  SlackAdapter,
  SlackAdapterFactory,
  registerSlackAdapter,
  createSlackAdapter,
} from './slack';

// Gmail
export {
  GmailAdapter,
  GmailAdapterFactory,
  registerGmailAdapter,
  createGmailAdapter,
} from './gmail';

/**
 * Register all adapters with the global registry.
 * Call this once at application startup.
 */
export function registerAllAdapters(): void {
  const { registerDiscordAdapter } = require('./discord');
  const { registerSlackAdapter } = require('./slack');
  const { registerGmailAdapter } = require('./gmail');

  registerDiscordAdapter();
  registerSlackAdapter();
  registerGmailAdapter();
}
