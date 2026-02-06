/**
 * IndexedDB storage management for Matrix client
 */

import { useCallback } from "react";
import { CRYPTO_STORE_NAME } from "../constants";

export interface UseStorageManagementReturn {
  clearStores: (excludeDeviceId?: string, forceAll?: boolean) => Promise<void>;
  checkCryptoStoreExists: (deviceId: string) => Promise<boolean>;
  clearDeviceIdFromLocalStorage: (userId?: string) => void;
}

export function useStorageManagement(): UseStorageManagementReturn {
  const clearStores = useCallback(
    async (excludeDeviceId?: string, forceAll = false) => {
      console.log("[Matrix] Cleaning up IndexedDB stores...", {
        excludeDeviceId,
        forceAll,
      });
      try {
        const databases = await window.indexedDB.databases();
        const deletePromises: Promise<void>[] = [];

        for (const db of databases) {
          if (!db.name) continue;
          if (
            !db.name.includes("appmeee-matrix") &&
            !db.name.includes("matrix-js-sdk")
          )
            continue;
          if (excludeDeviceId && db.name.includes(excludeDeviceId)) {
            console.log(`[Matrix] Keeping current store: ${db.name}`);
            continue;
          }
          if (
            !forceAll &&
            (db.name === "matrix-js-sdk::matrix-sdk-crypto" ||
              db.name === "matrix-js-sdk::matrix-sdk-crypto-meta")
          ) {
            console.log(`[Matrix] Keeping SDK crypto store: ${db.name}`);
            continue;
          }
          console.log(`[Matrix] Deleting store: ${db.name}`);

          const dbName = db.name;
          deletePromises.push(
            new Promise<void>((resolve) => {
              const request = window.indexedDB.deleteDatabase(dbName);
              request.onsuccess = () => {
                console.log(`[Matrix] Successfully deleted: ${dbName}`);
                resolve();
              };
              request.onerror = () => {
                console.warn(
                  `[Matrix] Failed to delete: ${dbName}`,
                  request.error,
                );
                resolve();
              };
              request.onblocked = () => {
                console.warn(
                  `[Matrix] Delete blocked for: ${dbName} - database in use`,
                );
                resolve();
              };
            }),
          );
        }

        if (deletePromises.length > 0) {
          console.log(
            `[Matrix] Waiting for ${deletePromises.length} database deletions...`,
          );
          await Promise.all(deletePromises);
          console.log("[Matrix] All database deletions completed");
        }
      } catch (err) {
        console.warn("[Matrix] Failed to enumerate databases:", err);
      }
    },
    [],
  );

  const checkCryptoStoreExists = useCallback(
    async (deviceId: string): Promise<boolean> => {
      try {
        const databases = await window.indexedDB.databases();
        const cryptoStoreName = `${CRYPTO_STORE_NAME}-${deviceId}`;
        return databases.some((db) => db.name === cryptoStoreName);
      } catch {
        return false;
      }
    },
    [],
  );

  const clearDeviceIdFromLocalStorage = useCallback((userId?: string) => {
    try {
      const keyPrefix = userId
        ? `matrix_device_id_${userId}`
        : "matrix_device_id";
      const keysToRemove: string[] = [];

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(keyPrefix)) {
          keysToRemove.push(key);
        }
      }

      for (const key of keysToRemove) {
        localStorage.removeItem(key);
        console.log(`[Matrix] Removed localStorage key: ${key}`);
      }

      if (keysToRemove.length === 0) {
        console.log(
          `[Matrix] No localStorage keys found with prefix: ${keyPrefix}`,
        );
      }
    } catch (err) {
      console.warn(
        "[Matrix] Failed to clear device ID from localStorage:",
        err,
      );
    }
  }, []);

  return {
    clearStores,
    checkCryptoStoreExists,
    clearDeviceIdFromLocalStorage,
  };
}
