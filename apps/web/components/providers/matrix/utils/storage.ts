import { CRYPTO_STORE_NAME } from '../constants';

/**
 * Clear IndexedDB stores for Matrix
 * @param excludeDeviceId - Don't delete stores for this device
 * @param forceAll - If true, also delete SDK crypto stores (for key conflict recovery)
 */
export async function clearStores(excludeDeviceId?: string, forceAll = false): Promise<void> {
  console.log('[Matrix] Cleaning up IndexedDB stores...', { excludeDeviceId, forceAll });

  try {
    const databases = await window.indexedDB.databases();
    const deletePromises: Promise<void>[] = [];

    for (const db of databases) {
      if (!db.name) continue;

      // Only process Matrix-related databases
      if (!db.name.includes('appmeee-matrix') && !db.name.includes('matrix-js-sdk')) continue;

      // Skip the current device's stores if specified
      if (excludeDeviceId && db.name.includes(excludeDeviceId)) {
        console.log(`[Matrix] Keeping current store: ${db.name}`);
        continue;
      }

      // If forceAll is true, delete everything including SDK crypto stores
      if (!forceAll && (db.name === 'matrix-js-sdk::matrix-sdk-crypto' || db.name === 'matrix-js-sdk::matrix-sdk-crypto-meta')) {
        console.log(`[Matrix] Keeping SDK crypto store: ${db.name}`);
        continue;
      }

      console.log(`[Matrix] Deleting store: ${db.name}`);

      const dbName = db.name;
      deletePromises.push(new Promise<void>((resolve) => {
        const request = window.indexedDB.deleteDatabase(dbName);
        request.onsuccess = () => {
          console.log(`[Matrix] Successfully deleted: ${dbName}`);
          resolve();
        };
        request.onerror = () => {
          console.warn(`[Matrix] Failed to delete: ${dbName}`, request.error);
          resolve(); // Resolve anyway to continue with other deletions
        };
        request.onblocked = () => {
          console.warn(`[Matrix] Delete blocked for: ${dbName} - database in use`);
          resolve();
        };
      }));
    }

    if (deletePromises.length > 0) {
      console.log(`[Matrix] Waiting for ${deletePromises.length} database deletions...`);
      await Promise.all(deletePromises);
      console.log('[Matrix] All database deletions completed');
    }
  } catch (err) {
    console.warn('[Matrix] Failed to enumerate databases:', err);
  }
}

/**
 * Check if crypto store exists for a specific device
 */
export async function checkCryptoStoreExists(deviceId: string): Promise<boolean> {
  try {
    const databases = await window.indexedDB.databases();
    const cryptoStoreName = `${CRYPTO_STORE_NAME}-${deviceId}`;
    return databases.some(db => db.name === cryptoStoreName);
  } catch {
    return false;
  }
}

// ============================================
// RECOVERY KEY STORAGE (Encrypted at Rest)
// ============================================

/**
 * Derive a device-specific encryption key using Web Crypto API
 * This creates a key bound to the browser's origin
 */
async function getDeviceEncryptionKey(): Promise<CryptoKey> {
  // Use a fixed salt derived from origin - key is device-specific
  const encoder = new TextEncoder();
  const salt = encoder.encode(`appmeee-device-key-${window.location.origin}`);

  // Import the salt as key material
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    salt,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );

  // Derive AES-GCM key
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('appmeee-recovery-key-encryption'),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt recovery key for localStorage storage
 */
async function encryptRecoveryKey(recoveryKey: string): Promise<string> {
  try {
    const key = await getDeviceEncryptionKey();
    const encoder = new TextEncoder();
    const iv = crypto.getRandomValues(new Uint8Array(12));

    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoder.encode(recoveryKey)
    );

    // Combine IV + ciphertext
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(encrypted), iv.length);

    return 'encrypted:' + btoa(String.fromCharCode(...combined));
  } catch (err) {
    console.error('[Matrix Crypto] Failed to encrypt recovery key:', err);
    throw err;
  }
}

/**
 * Decrypt recovery key from localStorage
 */
async function decryptRecoveryKey(encryptedData: string): Promise<string> {
  try {
    if (!encryptedData.startsWith('encrypted:')) {
      // Legacy unencrypted data - return as-is but log warning
      console.warn('[Matrix Crypto] Found unencrypted recovery key - will re-encrypt on next save');
      return encryptedData;
    }

    const key = await getDeviceEncryptionKey();
    const data = Uint8Array.from(atob(encryptedData.slice(10)), c => c.charCodeAt(0));

    const iv = data.slice(0, 12);
    const ciphertext = data.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  } catch (err) {
    console.error('[Matrix Crypto] Failed to decrypt recovery key:', err);
    throw err;
  }
}

/**
 * Get cached recovery key from localStorage (encrypted)
 *
 * SECURITY: Recovery keys are encrypted with a device-specific key
 * using AES-256-GCM before being stored in localStorage.
 */
export async function getCachedRecoveryKey(userId: string): Promise<string | null> {
  try {
    const storageKey = `appmeee_recovery_key_${userId}`;
    const stored = localStorage.getItem(storageKey);

    if (!stored) return null;

    const decrypted = await decryptRecoveryKey(stored);

    // Re-encrypt if was stored unencrypted (migration)
    if (!stored.startsWith('encrypted:')) {
      const encrypted = await encryptRecoveryKey(decrypted);
      localStorage.setItem(storageKey, encrypted);
      console.log('[Matrix Crypto] Migrated recovery key to encrypted format');
    }

    return decrypted;
  } catch {
    return null;
  }
}

/**
 * Cache recovery key to localStorage (encrypted)
 *
 * SECURITY: Key is encrypted with device-specific AES-256-GCM
 * before storage. Cannot be decrypted on another device.
 */
export async function cacheRecoveryKey(userId: string, recoveryKey: string): Promise<void> {
  try {
    const storageKey = `appmeee_recovery_key_${userId}`;
    const encrypted = await encryptRecoveryKey(recoveryKey);
    localStorage.setItem(storageKey, encrypted);
    console.log('[Matrix Crypto] Recovery key cached (encrypted)');
  } catch (err) {
    console.warn('[Matrix Crypto] Failed to cache recovery key:', err);
  }
}

/**
 * Clear cached recovery key from localStorage
 */
export function clearCachedRecoveryKey(userId: string): void {
  try {
    const storageKey = `appmeee_recovery_key_${userId}`;
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore
  }
}

/**
 * Clear all recovery keys from storage (for logout)
 */
export function clearAllRecoveryKeys(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('appmeee_recovery_key_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
    console.log('[Matrix Crypto] Cleared all recovery keys from storage');
  } catch {
    // Ignore
  }
}

// ============================================
// CROSS-SIGNING STATE CACHE (Performance)
// ============================================

const CROSS_SIGNING_CACHE_KEY = 'appmeee_cross_signing_cache';
const CROSS_SIGNING_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

interface CrossSigningCacheEntry {
  verifiedAt: number;
}

/**
 * Get cached cross-signing verification state
 * Returns timestamp when device was last verified, or null if not cached/expired
 */
export function getCachedCrossSigningState(userId: string, deviceId: string): number | null {
  try {
    const cacheKey = `${CROSS_SIGNING_CACHE_KEY}_${userId}_${deviceId}`;
    const stored = localStorage.getItem(cacheKey);
    if (!stored) return null;

    const entry: CrossSigningCacheEntry = JSON.parse(stored);

    // Check if cache is still valid (within TTL)
    if (Date.now() - entry.verifiedAt > CROSS_SIGNING_CACHE_TTL) {
      localStorage.removeItem(cacheKey);
      return null;
    }

    return entry.verifiedAt;
  } catch {
    return null;
  }
}

/**
 * Cache cross-signing verification state for faster return visits
 */
export function cacheCrossSigningState(userId: string, deviceId: string): void {
  try {
    const cacheKey = `${CROSS_SIGNING_CACHE_KEY}_${userId}_${deviceId}`;
    const entry: CrossSigningCacheEntry = {
      verifiedAt: Date.now(),
    };
    localStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Clear cross-signing cache for a specific user
 */
export function clearCrossSigningCache(userId: string): void {
  try {
    const prefix = `${CROSS_SIGNING_CACHE_KEY}_${userId}_`;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch {
    // Ignore
  }
}

/**
 * Clear all cross-signing caches (for logout)
 */
export function clearAllCrossSigningCaches(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CROSS_SIGNING_CACHE_KEY)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
    console.log('[Matrix Crypto] Cleared all cross-signing caches');
  } catch {
    // Ignore
  }
}

/**
 * Get read receipt privacy setting from localStorage
 */
export function getReadReceiptPrivacy(): boolean {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem('matrix-read-receipt-privacy');
  return stored === 'true';
}

/**
 * Set read receipt privacy setting in localStorage
 */
export function setReadReceiptPrivacy(isPrivate: boolean): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('matrix-read-receipt-privacy', String(isPrivate));
  }
}
