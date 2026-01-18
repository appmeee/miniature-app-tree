/**
 * Mautrix Discord Bridge Database Client
 *
 * Queries the mautrix-discord bridge database to retrieve user Discord tokens.
 * The bridge and voice server run on the same VPS, so we can query directly.
 *
 * Tokens are used ephemerally for voice sessions - never persisted by voice server.
 */

import pg from 'pg';
const { Pool } = pg;

// Lazy-initialized connection pool
let pool: pg.Pool | null = null;

function getPool(): pg.Pool {
  if (!pool) {
    const dbUrl = process.env.MAUTRIX_DISCORD_DATABASE_URL;

    if (!dbUrl) {
      throw new Error(
        'MAUTRIX_DISCORD_DATABASE_URL not configured. ' +
          'Set this to the mautrix-discord PostgreSQL connection string.'
      );
    }

    pool = new Pool({
      connectionString: dbUrl,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    pool.on('error', (err) => {
      console.error('[BridgeDB] Pool error:', err.message);
    });
  }

  return pool;
}

interface BridgeUser {
  mxid: string;
  dcid: string | null;
  discord_token: string | null;
}

/**
 * Get Discord user token from mautrix-discord bridge database.
 *
 * @param matrixUserId - The user's Matrix MXID (e.g., @user:appmeee.com)
 * @returns The Discord user token, or null if not found
 */
export async function getDiscordTokenFromBridge(
  matrixUserId: string
): Promise<string | null> {
  console.log(`[BridgeDB] ========== TOKEN LOOKUP ==========`);
  console.log(`[BridgeDB] Looking up token for MXID: ${matrixUserId}`);

  try {
    const dbPool = getPool();
    console.log(`[BridgeDB] Pool acquired, executing query...`);

    const result = await dbPool.query<BridgeUser>(
      'SELECT mxid, dcid, discord_token FROM "user" WHERE mxid = $1',
      [matrixUserId]
    );

    console.log(`[BridgeDB] Query returned ${result.rows.length} rows`);

    if (result.rows.length === 0) {
      console.log(`[BridgeDB] ❌ No user found for MXID: ${matrixUserId}`);
      // Let's also check what MXIDs exist in the table
      const allUsers = await dbPool.query<{ mxid: string }>(
        'SELECT mxid FROM "user" LIMIT 10'
      );
      console.log(`[BridgeDB] Sample MXIDs in bridge DB:`, allUsers.rows.map(r => r.mxid));
      return null;
    }

    const user = result.rows[0];
    console.log(`[BridgeDB] Found user:`);
    console.log(`[BridgeDB]   - MXID: ${user.mxid}`);
    console.log(`[BridgeDB]   - Discord ID: ${user.dcid || '(none)'}`);
    console.log(`[BridgeDB]   - Has token: ${!!user.discord_token}`);

    const token = user.discord_token;
    if (!token) {
      console.log(`[BridgeDB] ❌ User ${matrixUserId} exists but has no Discord token`);
      console.log(`[BridgeDB] User needs to login to Discord through the mautrix bridge`);
      return null;
    }

    // Don't log the actual token, just confirm we got it
    console.log(`[BridgeDB] ✅ Retrieved token for ${matrixUserId} (${token.length} chars)`);
    return token;
  } catch (error) {
    console.error('[BridgeDB] ❌ Error retrieving token:', error);
    throw error; // Re-throw so caller can handle it
  }
}

/**
 * Get Discord user ID from bridge database.
 *
 * @param matrixUserId - The user's Matrix MXID
 * @returns The Discord user ID, or null if not found
 */
export async function getDiscordUserIdFromBridge(
  matrixUserId: string
): Promise<string | null> {
  try {
    const dbPool = getPool();

    const result = await dbPool.query<BridgeUser>(
      'SELECT dcid FROM "user" WHERE mxid = $1',
      [matrixUserId]
    );

    if (result.rows.length === 0 || !result.rows[0].dcid) {
      return null;
    }

    return result.rows[0].dcid;
  } catch (error) {
    console.error('[BridgeDB] Error retrieving Discord ID:', error);
    return null;
  }
}

/**
 * Check if bridge database is configured.
 */
export function isBridgeDbConfigured(): boolean {
  return !!process.env.MAUTRIX_DISCORD_DATABASE_URL;
}

/**
 * Clean up the connection pool.
 */
export async function closeBridgePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
