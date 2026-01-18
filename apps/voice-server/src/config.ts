import { z } from 'zod';
import 'dotenv/config';
import type { ServerConfig } from './types.js';

/**
 * Environment variable schema for validation
 */
const envSchema = z.object({
  PORT: z.string().default('4000'),
  DISCORD_BOT_TOKEN: z.string().min(1, 'DISCORD_BOT_TOKEN is required'),
  LIVEKIT_API_KEY: z.string().min(1, 'LIVEKIT_API_KEY is required'),
  LIVEKIT_API_SECRET: z.string().min(1, 'LIVEKIT_API_SECRET is required'),
  // Internal URL for server-to-server communication (Docker network)
  LIVEKIT_SERVER_URL: z.string().url('LIVEKIT_SERVER_URL must be a valid URL'),
  // Public URL for browser clients via Cloudflare Tunnel (e.g., wss://voice.appmeee.com:7880)
  LIVEKIT_PUBLIC_URL: z.string().url('LIVEKIT_PUBLIC_URL must be a valid URL').optional(),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,https://localhost:3000,https://appmeee.com'),
});

/**
 * Load and validate configuration from environment variables
 */
export function loadConfig(): ServerConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('Configuration validation failed:');
    for (const error of result.error.errors) {
      console.error(`  - ${error.path.join('.')}: ${error.message}`);
    }
    throw new Error('Invalid configuration. See errors above.');
  }

  const env = result.data;

  return {
    port: parseInt(env.PORT, 10),
    discordBotToken: env.DISCORD_BOT_TOKEN,
    livekitApiKey: env.LIVEKIT_API_KEY,
    livekitApiSecret: env.LIVEKIT_API_SECRET,
    livekitServerUrl: env.LIVEKIT_SERVER_URL,
    // Use public URL for browsers, fall back to server URL if not set
    livekitPublicUrl: env.LIVEKIT_PUBLIC_URL || env.LIVEKIT_SERVER_URL,
    allowedOrigins: env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
  };
}

/**
 * Check if configuration is complete (for startup validation)
 */
export function validateConfig(): { valid: boolean; missing: string[] } {
  const required = [
    'DISCORD_BOT_TOKEN',
    'LIVEKIT_API_KEY',
    'LIVEKIT_API_SECRET',
    'LIVEKIT_SERVER_URL',
  ];

  const missing = required.filter((key) => !process.env[key]);

  return {
    valid: missing.length === 0,
    missing,
  };
}
