import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { MATRIX_CONFIG, getCfAccessHeaders } from "@/lib/matrix/client";
import {
  encryptCredentials,
  decryptCredentials,
} from "@/lib/security/encryption";
import crypto from "crypto";
import type { ClientType } from "@prisma/client";

// CRITICAL: Server-side rate limiting for device creation
// Client-side cooldown can be bypassed, so we MUST enforce on server
const deviceCreationCooldown = new Map<string, number>();
const DEVICE_COOLDOWN_MS = 60000; // 60 seconds between device creations

function checkDeviceCreationCooldown(userId: string): {
  allowed: boolean;
  waitSeconds?: number;
} {
  const lastCreation = deviceCreationCooldown.get(userId);
  const now = Date.now();

  if (lastCreation) {
    const elapsed = now - lastCreation;
    if (elapsed < DEVICE_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((DEVICE_COOLDOWN_MS - elapsed) / 1000);
      return { allowed: false, waitSeconds };
    }
  }

  return { allowed: true };
}

function recordDeviceCreation(userId: string): void {
  deviceCreationCooldown.set(userId, Date.now());

  // Clean up old entries periodically (keep map from growing)
  if (deviceCreationCooldown.size > 1000) {
    const cutoff = Date.now() - DEVICE_COOLDOWN_MS * 2;
    for (const [key, timestamp] of deviceCreationCooldown.entries()) {
      if (timestamp < cutoff) {
        deviceCreationCooldown.delete(key);
      }
    }
  }
}

// Valid client types (matches Prisma enum)
const VALID_CLIENT_TYPES: ClientType[] = [
  "DESKTOP",
  "WEB",
  "WEB_CHROME",
  "WEB_FIREFOX",
  "WEB_SAFARI",
  "WEB_EDGE",
  "WEB_OPERA",
  "WEB_BRAVE",
  "WEB_ARC",
  "WEB_OTHER",
  "MOBILE",
  "MOBILE_IOS",
  "MOBILE_ANDROID",
];

// Device info stored per client type
interface DeviceInfo {
  deviceId: string;
  accessToken: string;
  createdAt: string;
}

// Credentials structure (stored encrypted)
interface StoredCredentials {
  password: string;
  devices?: Record<ClientType, DeviceInfo>;
}

// Generate a secure random password
function generatePassword(): string {
  return crypto.randomBytes(32).toString("base64");
}

// Generate device ID with client type prefix
function generateDeviceId(clientType: ClientType): string {
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${clientType}_${randomPart}`;
}

// Generate Matrix username from user ID (deterministic - NEVER changes for a given user)
function generateMatrixUsername(userId: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(userId)
    .digest("hex")
    .slice(0, 12);
  return `appmeee_${hash}`;
}

// Parse and validate client type from request
function getClientType(request: Request): ClientType {
  const { searchParams } = new URL(request.url);
  const clientType = searchParams
    .get("clientType")
    ?.toUpperCase() as ClientType;
  if (clientType && VALID_CLIENT_TYPES.includes(clientType)) {
    return clientType;
  }
  return "WEB"; // Default
}

// Login to Matrix and get access token for a specific device
async function matrixLogin(
  username: string,
  password: string,
  deviceId: string,
  clientType: ClientType,
): Promise<{ accessToken: string; deviceId: string; userId: string }> {
  const loginResponse = await fetch(
    `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getCfAccessHeaders(),
      },
      body: JSON.stringify({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: username },
        password,
        device_id: deviceId,
        initial_device_display_name: `AppMeee ${clientType} (${new Date().toISOString().split("T")[0]})`,
      }),
    },
  );

  if (!loginResponse.ok) {
    const error = await loginResponse.json().catch(() => ({}));
    throw new Error(error.error || "Matrix login failed");
  }

  const data = await loginResponse.json();
  return {
    accessToken: data.access_token,
    deviceId: data.device_id,
    userId: data.user_id,
  };
}

// Validate an access token
async function validateToken(accessToken: string): Promise<boolean> {
  try {
    const response = await fetch(
      `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/account/whoami`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...getCfAccessHeaders(),
        },
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

function hasStoredPassword(value: unknown): value is { password: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "password" in value &&
    typeof value.password === "string" &&
    value.password !== ""
  );
}

type StoredCredentialsReading =
  | { state: "usable"; storedCreds: StoredCredentials }
  | { state: "missing" }
  | { state: "unreadable" };

const STORED_CREDENTIALS_UNREADABLE =
  "Stored Matrix credentials could not be read; check the server configuration";

async function readStoredCredentials(
  credentials: unknown,
): Promise<StoredCredentialsReading> {
  if (typeof credentials !== "string") {
    return hasStoredPassword(credentials)
      ? { state: "usable", storedCreds: { password: credentials.password } }
      : { state: "missing" };
  }

  try {
    const decrypted = await decryptCredentials(credentials);
    return hasStoredPassword(decrypted)
      ? { state: "usable", storedCreds: decrypted }
      : { state: "missing" };
  } catch {
    return { state: "unreadable" };
  }
}

async function confirmCredentialsCanBeEncrypted(password: string) {
  await encryptCredentials({ password });
}

async function lookUpMatrixAccount(userId: string) {
  const channels = await prisma.channel.findMany({
    where: { userId, type: "MATRIX" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      matrixUserId: true,
      matrixHomeserver: true,
      credentials: true,
    },
  });

  let credentialsUnreadable = false;
  for (const channel of channels) {
    const reading = await readStoredCredentials(channel.credentials);
    if (reading.state === "usable") {
      return {
        account: { channel, storedCreds: reading.storedCreds },
        credentialsUnreadable,
      };
    }
    if (reading.state === "unreadable") {
      credentialsUnreadable = true;
    }
  }

  return { account: null, credentialsUnreadable };
}

async function findMatrixAccount(userId: string) {
  const { account } = await lookUpMatrixAccount(userId);
  return account;
}

/**
 * ATOMIC: Update credentials with optimistic locking
 * This uses a Prisma transaction to ensure read-modify-write is atomic
 * and prevents race conditions when two requests try to update simultaneously
 */
async function atomicCredentialUpdate(
  channelId: string,
  updateFn: (
    current: StoredCredentials,
  ) => StoredCredentials | Promise<StoredCredentials>,
): Promise<StoredCredentials> {
  return await prisma.$transaction(
    async (tx) => {
      // Read current credentials within transaction (gets a lock)
      const channel = await tx.channel.findUnique({
        where: { id: channelId },
        select: { credentials: true },
      });

      if (!channel) {
        throw new Error("Channel not found");
      }

      // Decrypt
      let storedCreds: StoredCredentials;
      try {
        storedCreds = (await decryptCredentials(
          channel.credentials as string,
        )) as StoredCredentials;
      } catch {
        const legacy = channel.credentials as { password?: string };
        storedCreds = { password: legacy?.password || "" };
      }

      // Apply update
      const updatedCreds = await updateFn(storedCreds);

      // Encrypt and write back (still within transaction)
      await tx.channel.update({
        where: { id: channelId },
        data: { credentials: await encryptCredentials(updatedCreds) },
      });

      return updatedCreds;
    },
    {
      // Use serializable isolation to prevent concurrent modifications
      isolationLevel: "Serializable",
      timeout: 10000, // 10 second timeout
    },
  );
}

// Track device in UserDevice table (fire and forget - don't block on this)
async function trackDevice(
  userId: string,
  deviceId: string,
  clientType: ClientType,
  matrixUserId: string,
): Promise<void> {
  try {
    await prisma.userDevice.upsert({
      where: {
        userId_clientType: { userId, clientType },
      },
      create: {
        userId,
        deviceId,
        clientType,
        matrixUserId,
        displayName: `AppMeee ${clientType}`,
        isActive: true,
      },
      update: {
        deviceId,
        lastSeenAt: new Date(),
        isActive: true,
      },
    });
  } catch (err) {
    // Don't fail the request if tracking fails
    console.warn("[Matrix API] Failed to track device:", err);
  }
}

// GET - Retrieve Matrix credentials for the specified client type
export async function GET(request: Request) {
  const clientType = getClientType(request);
  console.log(`[Matrix API] GET request for ${clientType} client`);

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Find existing Matrix channel
    let matrixAccount = await findMatrixAccount(session.user.id);

    // No channel exists - need to provision
    if (!matrixAccount) {
      console.log("[Matrix API] No channel found, provisioning...");
      const result = await provisionMatrixAccount(session.user.id, clientType);
      if (result.credentials) {
        return NextResponse.json(result.credentials);
      }
      if (!result.heldAccount) {
        return NextResponse.json(
          { error: result.error || "Provisioning failed" },
          { status: result.status || 500 },
        );
      }
      matrixAccount = result.heldAccount;
    }

    const { channel: matrixChannel, storedCreds } = matrixAccount;

    // Check if we have a device for this client type
    const deviceInfo = storedCreds.devices?.[clientType];
    const username = matrixChannel.matrixUserId!.split(":")[0].replace("@", "");

    if (deviceInfo) {
      // Validate existing token
      const isValid = await validateToken(deviceInfo.accessToken);
      if (isValid) {
        console.log(
          `[Matrix API] Returning existing ${clientType} device: ${deviceInfo.deviceId}`,
        );

        // Track device usage (async, don't wait)
        trackDevice(
          session.user.id,
          deviceInfo.deviceId,
          clientType,
          matrixChannel.matrixUserId!,
        );

        return NextResponse.json({
          provisioned: true,
          userId: matrixChannel.matrixUserId,
          homeserver: matrixChannel.matrixHomeserver,
          accessToken: deviceInfo.accessToken,
          deviceId: deviceInfo.deviceId,
          clientType,
          password: storedCreds.password,
        });
      }

      // Token expired - re-login with same device ID
      console.log(
        `[Matrix API] Token expired for ${clientType}, re-logging in...`,
      );
      try {
        const loginResult = await matrixLogin(
          username,
          storedCreds.password,
          deviceInfo.deviceId,
          clientType,
        );

        // Update stored credentials
        storedCreds.devices =
          storedCreds.devices || ({} as Record<ClientType, DeviceInfo>);
        storedCreds.devices[clientType] = {
          deviceId: loginResult.deviceId,
          accessToken: loginResult.accessToken,
          createdAt: deviceInfo.createdAt, // Keep original creation date
        };

        await prisma.channel.update({
          where: { id: matrixChannel.id },
          data: { credentials: await encryptCredentials(storedCreds) },
        });

        // Track device usage
        trackDevice(
          session.user.id,
          loginResult.deviceId,
          clientType,
          matrixChannel.matrixUserId!,
        );

        return NextResponse.json({
          provisioned: true,
          userId: matrixChannel.matrixUserId,
          homeserver: matrixChannel.matrixHomeserver,
          accessToken: loginResult.accessToken,
          deviceId: loginResult.deviceId,
          clientType,
          password: storedCreds.password,
        });
      } catch (loginErr) {
        console.error(
          `[Matrix API] Re-login failed for ${clientType}:`,
          loginErr,
        );
        // Don't silently create a new device - return error so user can explicitly reset
        return NextResponse.json(
          {
            error: "DEVICE_REAUTH_FAILED",
            errorMessage: `Failed to re-authenticate ${clientType} device. Use forceNewDevice=true to create a new device.`,
            deviceId: deviceInfo.deviceId,
            clientType,
          },
          { status: 401 },
        );
      }
    }

    // No device for this client type yet - create one (first time for this client type)
    console.log(`[Matrix API] Creating first ${clientType} device for user...`);
    const newDeviceId = generateDeviceId(clientType);

    try {
      const loginResult = await matrixLogin(
        username,
        storedCreds.password,
        newDeviceId,
        clientType,
      );

      // Update stored credentials with new device
      storedCreds.devices =
        storedCreds.devices || ({} as Record<ClientType, DeviceInfo>);
      storedCreds.devices[clientType] = {
        deviceId: loginResult.deviceId,
        accessToken: loginResult.accessToken,
        createdAt: new Date().toISOString(),
      };

      await prisma.channel.update({
        where: { id: matrixChannel.id },
        data: { credentials: await encryptCredentials(storedCreds) },
      });

      // Track new device
      trackDevice(
        session.user.id,
        loginResult.deviceId,
        clientType,
        matrixChannel.matrixUserId!,
      );

      console.log(
        `[Matrix API] Created ${clientType} device: ${loginResult.deviceId}`,
      );

      return NextResponse.json({
        provisioned: true,
        userId: matrixChannel.matrixUserId,
        homeserver: matrixChannel.matrixHomeserver,
        accessToken: loginResult.accessToken,
        deviceId: loginResult.deviceId,
        clientType,
        password: storedCreds.password,
      });
    } catch (err) {
      console.error(`[Matrix API] Failed to create ${clientType} device:`, err);
      return NextResponse.json(
        { error: "Failed to create device" },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("[Matrix API] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST - Force create a new device or reset existing device
export async function POST(request: Request) {
  const clientType = getClientType(request);
  const { searchParams } = new URL(request.url);
  const forceNewDevice = searchParams.get("forceNewDevice") === "true";
  const resetDevice = searchParams.get("resetDevice") === "true";

  if (!forceNewDevice && !resetDevice) {
    return NextResponse.json(
      { error: "Missing forceNewDevice or resetDevice parameter" },
      { status: 400 },
    );
  }

  // If resetDevice is requested, use the reset logic (keeps same device ID)
  if (resetDevice) {
    return handleResetDevice(request, clientType);
  }

  console.log(`[Matrix API] POST - Force new ${clientType} device`);

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // CRITICAL: Server-side rate limiting for device creation
  // This prevents device proliferation even if client-side cooldown is bypassed
  const cooldownResult = checkDeviceCreationCooldown(session.user.id);
  if (!cooldownResult.allowed) {
    console.warn(
      `[Matrix API] Device creation rate limited for user ${session.user.id} - wait ${cooldownResult.waitSeconds}s`,
    );
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        errorMessage: `Please wait ${cooldownResult.waitSeconds} seconds before creating a new device`,
        waitSeconds: cooldownResult.waitSeconds,
      },
      { status: 429 },
    );
  }

  try {
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: "MATRIX",
      },
      select: {
        id: true,
        matrixUserId: true,
        matrixHomeserver: true,
        credentials: true,
      },
    });

    if (!matrixChannel) {
      return NextResponse.json(
        { error: "No Matrix account found" },
        { status: 404 },
      );
    }

    // Decrypt credentials
    let storedCreds: StoredCredentials;
    try {
      storedCreds = (await decryptCredentials(
        matrixChannel.credentials as string,
      )) as StoredCredentials;
    } catch {
      const legacy = matrixChannel.credentials as { password?: string };
      storedCreds = { password: legacy?.password || "" };
    }

    if (!storedCreds.password) {
      return NextResponse.json(
        { error: "No password stored" },
        { status: 400 },
      );
    }

    const username = matrixChannel.matrixUserId!.split(":")[0].replace("@", "");

    // Mark old device as inactive in tracking table
    const oldDevice = storedCreds.devices?.[clientType];
    if (oldDevice) {
      try {
        await prisma.userDevice.updateMany({
          where: { userId: session.user.id, deviceId: oldDevice.deviceId },
          data: { isActive: false },
        });
      } catch {
        // Ignore tracking errors
      }

      // Try to delete the old device from Matrix server
      try {
        await fetch(
          `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/devices/${oldDevice.deviceId}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${oldDevice.accessToken}`,
              "Content-Type": "application/json",
              ...getCfAccessHeaders(),
            },
            body: JSON.stringify({
              auth: {
                type: "m.login.password",
                identifier: { type: "m.id.user", user: username },
                password: storedCreds.password,
              },
            }),
          },
        );
        console.log(
          `[Matrix API] Deleted old ${clientType} device: ${oldDevice.deviceId}`,
        );
      } catch (err) {
        console.warn(
          `[Matrix API] Failed to delete old device (continuing):`,
          err,
        );
      }
    }

    // Create new device
    const newDeviceId = generateDeviceId(clientType);
    const loginResult = await matrixLogin(
      username,
      storedCreds.password,
      newDeviceId,
      clientType,
    );

    // ATOMIC: Update stored credentials using transaction
    // This prevents race conditions if two requests update simultaneously
    await atomicCredentialUpdate(matrixChannel.id, (creds) => {
      creds.devices = creds.devices || ({} as Record<ClientType, DeviceInfo>);
      creds.devices[clientType] = {
        deviceId: loginResult.deviceId,
        accessToken: loginResult.accessToken,
        createdAt: new Date().toISOString(),
      };
      return creds;
    });

    // Track new device
    trackDevice(
      session.user.id,
      loginResult.deviceId,
      clientType,
      matrixChannel.matrixUserId!,
    );

    // CRITICAL: Record device creation for rate limiting
    recordDeviceCreation(session.user.id);

    console.log(
      `[Matrix API] Created new ${clientType} device: ${loginResult.deviceId}`,
    );

    return NextResponse.json({
      provisioned: true,
      userId: matrixChannel.matrixUserId,
      homeserver: matrixChannel.matrixHomeserver,
      accessToken: loginResult.accessToken,
      deviceId: loginResult.deviceId,
      clientType,
      password: storedCreds.password,
    });
  } catch (error) {
    console.error("[Matrix API] Error creating new device:", error);
    return NextResponse.json(
      { error: "Failed to create new device" },
      { status: 500 },
    );
  }
}

// Reset a device - delete from server and re-register with SAME device ID
// This clears server-side OTKs and crypto state while keeping the same device ID
async function handleResetDevice(request: Request, clientType: ClientType) {
  console.log(`[Matrix API] POST - Reset ${clientType} device (keep same ID)`);

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // CRITICAL: Server-side rate limiting for device reset (same as creation)
  // Reset re-registers the device, so it counts as a device change
  const cooldownResult = checkDeviceCreationCooldown(session.user.id);
  if (!cooldownResult.allowed) {
    console.warn(
      `[Matrix API] Device reset rate limited for user ${session.user.id} - wait ${cooldownResult.waitSeconds}s`,
    );
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        errorMessage: `Please wait ${cooldownResult.waitSeconds} seconds before resetting device`,
        waitSeconds: cooldownResult.waitSeconds,
      },
      { status: 429 },
    );
  }

  try {
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: "MATRIX",
      },
      select: {
        id: true,
        matrixUserId: true,
        matrixHomeserver: true,
        credentials: true,
      },
    });

    if (!matrixChannel) {
      return NextResponse.json(
        { error: "No Matrix account found" },
        { status: 404 },
      );
    }

    // Decrypt credentials
    let storedCreds: StoredCredentials;
    try {
      storedCreds = (await decryptCredentials(
        matrixChannel.credentials as string,
      )) as StoredCredentials;
    } catch {
      const legacy = matrixChannel.credentials as { password?: string };
      storedCreds = { password: legacy?.password || "" };
    }

    if (!storedCreds.password) {
      return NextResponse.json(
        { error: "No password stored" },
        { status: 400 },
      );
    }

    const username = matrixChannel.matrixUserId!.split(":")[0].replace("@", "");
    const existingDevice = storedCreds.devices?.[clientType];

    if (!existingDevice) {
      return NextResponse.json(
        { error: "No device found for this client type" },
        { status: 404 },
      );
    }

    const deviceIdToReset = existingDevice.deviceId;
    console.log(`[Matrix API] Resetting device: ${deviceIdToReset}`);

    // Step 1: Delete the device from Matrix server (this clears OTKs and all crypto state)
    try {
      const deleteResponse = await fetch(
        `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/devices/${deviceIdToReset}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${existingDevice.accessToken}`,
            "Content-Type": "application/json",
            ...getCfAccessHeaders(),
          },
          body: JSON.stringify({
            auth: {
              type: "m.login.password",
              identifier: { type: "m.id.user", user: username },
              password: storedCreds.password,
            },
          }),
        },
      );

      if (deleteResponse.ok) {
        console.log(
          `[Matrix API] Deleted device from server: ${deviceIdToReset}`,
        );
      } else {
        const deleteError = await deleteResponse.json().catch(() => ({}));
        console.warn(
          `[Matrix API] Delete device returned ${deleteResponse.status}:`,
          deleteError,
        );
        // Continue anyway - the device might already be deleted or in bad state
      }
    } catch (deleteErr) {
      console.warn(
        `[Matrix API] Delete device failed (continuing):`,
        deleteErr,
      );
      // Continue anyway - we'll try to re-register
    }

    // Step 2: Re-login with the SAME device ID (fresh registration on server)
    try {
      const loginResult = await matrixLogin(
        username,
        storedCreds.password,
        deviceIdToReset,
        clientType,
      );

      // ATOMIC: Update stored credentials using transaction
      // This prevents race conditions if two requests update simultaneously
      await atomicCredentialUpdate(matrixChannel.id, (creds) => {
        creds.devices = creds.devices || ({} as Record<ClientType, DeviceInfo>);
        creds.devices[clientType] = {
          deviceId: loginResult.deviceId,
          accessToken: loginResult.accessToken,
          createdAt: new Date().toISOString(), // Reset creation date
        };
        return creds;
      });

      // Track device
      trackDevice(
        session.user.id,
        loginResult.deviceId,
        clientType,
        matrixChannel.matrixUserId!,
      );

      // CRITICAL: Record device reset for rate limiting
      recordDeviceCreation(session.user.id);

      console.log(
        `[Matrix API] Reset device complete: ${loginResult.deviceId}`,
      );

      return NextResponse.json({
        provisioned: true,
        userId: matrixChannel.matrixUserId,
        homeserver: matrixChannel.matrixHomeserver,
        accessToken: loginResult.accessToken,
        deviceId: loginResult.deviceId,
        clientType,
        password: storedCreds.password,
        wasReset: true,
      });
    } catch (loginErr) {
      console.error(`[Matrix API] Re-login after reset failed:`, loginErr);
      return NextResponse.json(
        {
          error: "DEVICE_RESET_FAILED",
          errorMessage: "Failed to re-register device after reset",
          deviceId: deviceIdToReset,
        },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("[Matrix API] Error resetting device:", error);
    return NextResponse.json(
      { error: "Failed to reset device" },
      { status: 500 },
    );
  }
}

// Provision a new Matrix account
async function provisionMatrixAccount(userId: string, clientType: ClientType) {
  const username = generateMatrixUsername(userId);
  const password = generatePassword();

  try {
    console.log(`[Matrix Provision] Registering ${username}...`);

    // Try to register
    const registerResponse = await fetch(
      `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/register`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getCfAccessHeaders(),
        },
        body: JSON.stringify({
          username,
          password,
          initial_device_display_name: `AppMeee ${clientType}`,
          auth: { type: "m.login.dummy" },
        }),
      },
    );

    let data;

    if (!registerResponse.ok) {
      const error = await registerResponse.json().catch(() => ({}));

      if (error.errcode === "M_USER_IN_USE") {
        const { account: heldAccount, credentialsUnreadable } =
          await lookUpMatrixAccount(userId);
        if (heldAccount) {
          console.log(
            `[Matrix Provision] User exists, using stored credentials`,
          );
          return { heldAccount };
        }

        if (credentialsUnreadable) {
          console.error(
            "[Matrix Provision] User exists but its stored credentials could not be read; leaving the account unchanged",
          );
          return { error: STORED_CREDENTIALS_UNREADABLE, status: 500 };
        }

        // User exists - reset password and login
        console.log(`[Matrix Provision] User exists, recovering...`);
        const adminProxyKey = process.env.MATRIX_ADMIN_PROXY_KEY;
        if (!adminProxyKey) {
          return { error: "MATRIX_ACCOUNT_CONFLICT", status: 409 };
        }

        const matrixUserId = `@${username}:${MATRIX_CONFIG.serverName}`;
        await confirmCredentialsCanBeEncrypted(password);
        const resetResponse = await fetch(
          `${MATRIX_CONFIG.homeserverUrl}/_appmeee/admin/reset-password`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": adminProxyKey,
              ...getCfAccessHeaders(),
            },
            body: JSON.stringify({ userId: matrixUserId, password }),
          },
        );

        if (!resetResponse.ok) {
          return { error: "Failed to recover account", status: 500 };
        }

        // Login after password reset
        const deviceId = generateDeviceId(clientType);
        const loginResult = await matrixLogin(
          username,
          password,
          deviceId,
          clientType,
        );
        data = {
          user_id: loginResult.userId,
          access_token: loginResult.accessToken,
          device_id: loginResult.deviceId,
        };
      } else {
        return { error: error.error || "Registration failed", status: 500 };
      }
    } else {
      data = await registerResponse.json();
    }

    // Store credentials with device info
    const storedCreds: StoredCredentials = {
      password,
      devices: {
        [clientType]: {
          deviceId: data.device_id,
          accessToken: data.access_token,
          createdAt: new Date().toISOString(),
        },
      } as Record<ClientType, DeviceInfo>,
    };

    const channelData = {
      name: "Matrix",
      matrixUserId: data.user_id,
      matrixHomeserver: MATRIX_CONFIG.homeserverUrl,
      credentials: await encryptCredentials(storedCreds),
    };

    await prisma.channel.upsert({
      where: {
        userId_type_accountId: {
          userId,
          type: "MATRIX",
          accountId: data.user_id,
        },
      },
      create: {
        userId,
        type: "MATRIX",
        accountId: data.user_id,
        ...channelData,
      },
      update: channelData,
    });

    // Track new device
    trackDevice(userId, data.device_id, clientType, data.user_id);

    console.log(
      `[Matrix Provision] Created account with ${clientType} device: ${data.device_id}`,
    );

    return {
      credentials: {
        provisioned: true,
        userId: data.user_id,
        homeserver: MATRIX_CONFIG.homeserverUrl,
        accessToken: data.access_token,
        deviceId: data.device_id,
        clientType,
        password,
      },
    };
  } catch (error) {
    console.error("[Matrix Provision] Error:", error);
    return { error: "Provisioning failed", status: 500 };
  }
}
