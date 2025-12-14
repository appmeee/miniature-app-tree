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

/**
 * Get cached recovery key from localStorage
 */
export function getCachedRecoveryKey(userId: string): string | null {
  try {
    const storageKey = `appmeee_recovery_key_${userId}`;
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

/**
 * Cache recovery key to localStorage
 */
export function cacheRecoveryKey(userId: string, recoveryKey: string): void {
  try {
    const storageKey = `appmeee_recovery_key_${userId}`;
    localStorage.setItem(storageKey, recoveryKey);
    console.log('[Matrix Crypto] Recovery key cached for device');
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
