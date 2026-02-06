/**
 * Recovery key server sync API helpers
 * For cross-platform recovery key synchronization
 */

/**
 * Check if recovery key exists on server
 */
export async function checkServerRecoveryKey(): Promise<{
  exists: boolean;
  matrixUserId?: string;
}> {
  try {
    const response = await fetch("/api/user/recovery-key");
    if (!response.ok) {
      return { exists: false };
    }
    const data = await response.json();
    return { exists: data.exists, matrixUserId: data.matrixUserId };
  } catch (err) {
    console.warn("[Matrix] Failed to check server recovery key:", err);
    return { exists: false };
  }
}

/**
 * Save recovery key to server (encrypted with passphrase)
 */
export async function saveRecoveryKeyToServer(
  recoveryKey: string,
  passphrase: string,
  matrixUserId: string,
): Promise<boolean> {
  try {
    const response = await fetch("/api/user/recovery-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recoveryKey, passphrase, matrixUserId }),
    });
    if (!response.ok) {
      const error = await response.json();
      console.warn("[Matrix] Failed to save recovery key to server:", error);
      return false;
    }
    console.log(
      "[Matrix Crypto] Recovery key saved to server for cross-platform access",
    );
    return true;
  } catch (err) {
    console.warn("[Matrix] Failed to save recovery key to server:", err);
    return false;
  }
}

/**
 * Retrieve recovery key from server (decrypted with passphrase)
 */
export async function retrieveRecoveryKeyFromServer(
  passphrase: string,
): Promise<string | null> {
  try {
    const response = await fetch("/api/user/recovery-key/retrieve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passphrase }),
    });
    if (!response.ok) {
      const error = await response.json();
      if (error.error === "Invalid passphrase") {
        throw new Error("Invalid passphrase");
      }
      return null;
    }
    const data = await response.json();
    return data.recoveryKey || null;
  } catch (err) {
    if ((err as Error)?.message === "Invalid passphrase") {
      throw err;
    }
    console.warn("[Matrix] Failed to retrieve recovery key from server:", err);
    return null;
  }
}

/**
 * Fetch Matrix credentials from the API
 */
export async function fetchMatrixCredentials(forceNew = false): Promise<{
  provisioned: boolean;
  accessToken: string;
  userId: string;
  deviceId: string;
  password?: string;
  homeserver?: string;
} | null> {
  try {
    const url = forceNew
      ? "/api/matrix/account?forceNewDevice=true"
      : "/api/matrix/account";
    const method = forceNew ? "POST" : "GET";

    const response = await fetch(url, { method });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to fetch Matrix credentials");
    }
    return await response.json();
  } catch (err) {
    console.error("[Matrix] Failed to fetch credentials:", err);
    throw err;
  }
}
