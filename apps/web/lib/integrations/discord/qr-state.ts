// Shared state for Discord QR login sessions
// In production, replace with Redis or database storage

interface LoginSession {
  roomId: string;
  status: "pending" | "success" | "expired" | "error";
  error?: string;
  timestamp: number;
}

// Global map for login sessions
// This works in development but needs Redis in production for multi-instance deployments
const globalForState = globalThis as unknown as {
  discordLoginSessions: Map<string, LoginSession> | undefined;
};

export const activeLogins =
  globalForState.discordLoginSessions ??
  (globalForState.discordLoginSessions = new Map<string, LoginSession>());

export type { LoginSession };
