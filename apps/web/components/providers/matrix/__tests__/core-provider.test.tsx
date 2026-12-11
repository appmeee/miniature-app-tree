import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor, act } from "@testing-library/react";
import { getCachedRecoveryKey } from "../utils/storage";
import type { MatrixCoreContextValue } from "../types";

const MATRIX_USER_ID = "@fake-person:test.local";
const STORAGE_ENTRY = `appmeee_recovery_key_${MATRIX_USER_ID}`;
const FAKE_RECOVERY_KEY = "fake-recovery-key-for-tests";
const FAKE_PASSPHRASE = "fake passphrase for tests";

const session = {
  data: { user: { id: "fake-app-user" }, expires: "2099-12-31" },
  status: "authenticated",
};

vi.mock("next-auth/react", () => ({
  useSession: () => session,
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() },
}));

vi.mock("matrix-js-sdk", () => ({
  PendingEventOrdering: { Detached: "detached" },
}));

const fakeCrypto = {
  getCrossSigningKeyId: vi.fn(async () => null),
  createRecoveryKeyFromPassphrase: vi.fn(async () => ({
    privateKey: new Uint8Array(32),
    encodedPrivateKey: FAKE_RECOVERY_KEY,
  })),
  bootstrapCrossSigning: vi.fn(async () => undefined),
  bootstrapSecretStorage: vi.fn(async () => undefined),
};

const fakeClient = {
  getCrypto: () => fakeCrypto,
  getUserId: () => MATRIX_USER_ID,
  startClient: vi.fn(async () => undefined),
  stopClient: vi.fn(),
  removeAllListeners: vi.fn(),
};

const matrixClientHook = {
  loadSdk: vi.fn(async () => ({})),
  createMatrixClient: vi.fn(async () => ({ client: fakeClient })),
  fetchMatrixCredentials: vi.fn(async () => ({
    provisioned: true,
    accessToken: "fake-access-value",
    userId: MATRIX_USER_ID,
    deviceId: "WEB_FAKE",
    homeserver: "https://matrix.test.local",
  })),
  requestNewDevice: vi.fn(),
};

const cryptoInitHook = {
  initializeCrypto: vi.fn(async () => ({
    isCryptoEnabled: true,
    cryptoVersion: "fake-crypto",
  })),
  trustBridgeBots: vi.fn(async () => undefined),
};

const recoveryKeyHook = {
  hasServerBackup: false,
  checkServerRecoveryKey: vi.fn(async () => ({ exists: false })),
  saveRecoveryKeyToServer: vi.fn(async () => true),
  retrieveRecoveryKeyFromServer: vi.fn(async () => null),
};

const storageManagementHook = {
  clearStores: vi.fn(async () => undefined),
  checkCryptoStoreExists: vi.fn(async () => true),
  clearDeviceIdFromLocalStorage: vi.fn(),
};

const secretStorageHook = {
  checkAndSetupSecretStorage: vi.fn(async () => ({
    phase: "choose_method",
    hasExistingBackup: false,
  })),
};

const syncHook = { setupSyncHandlers: vi.fn() };
const eventsHook = { setupEventHandlers: vi.fn() };
const dmRoomHook = { getOrCreateDMRoom: vi.fn() };
const messagingHook = {
  notificationCallbackRef: { current: null },
  sendMessage: vi.fn(),
  sendAttachment: vi.fn(),
  sendVoiceMessage: vi.fn(),
  onNewMessageNotification: vi.fn(),
};

vi.mock("../hooks/use-matrix-client", () => ({
  useMatrixClient: () => matrixClientHook,
}));
vi.mock("../hooks/use-crypto-init", () => ({
  useCryptoInit: () => cryptoInitHook,
}));
vi.mock("../hooks/use-recovery-key", () => ({
  useRecoveryKey: () => recoveryKeyHook,
}));
vi.mock("../hooks/use-storage-management", () => ({
  useStorageManagement: () => storageManagementHook,
}));
vi.mock("../hooks/use-secret-storage-setup", () => ({
  useSecretStorageSetup: () => secretStorageHook,
}));
vi.mock("../hooks/use-matrix-sync", () => ({
  useMatrixSync: () => syncHook,
}));
vi.mock("../hooks/use-matrix-events", () => ({
  useMatrixEvents: () => eventsHook,
}));
vi.mock("../hooks/use-dm-room", () => ({
  useDMRoom: () => dmRoomHook,
}));
vi.mock("../hooks/use-read-receipts", () => ({
  useReadReceipts: () => ({}),
}));
vi.mock("../hooks/use-disappearing-messages", () => ({
  useDisappearingMessages: () => ({}),
}));
vi.mock("../hooks/use-messaging", () => ({
  useMessaging: () => messagingHook,
}));
vi.mock("../hooks/use-typing", () => ({
  useTyping: () => ({}),
}));
vi.mock("../hooks/use-reactions", () => ({
  useReactions: () => ({}),
}));
vi.mock("../hooks/use-message-actions", () => ({
  useMessageActions: () => ({}),
}));
vi.mock("../helpers/crypto-helpers", () => ({
  verifyAndSignDevice: vi.fn(async () => true),
  crossSignAllUserDevices: vi.fn(async () => undefined),
  waitForSelfSigningKeyCache: vi.fn(async () => true),
}));

import { MatrixCoreProvider, useMatrixCore } from "../core-provider";

let core: MatrixCoreContextValue | null = null;

function CoreProbe() {
  core = useMatrixCore();
  return null;
}

async function renderConnectedProvider(): Promise<MatrixCoreContextValue> {
  render(
    <MatrixCoreProvider>
      <CoreProbe />
    </MatrixCoreProvider>,
  );
  await waitFor(() => expect(core?.client).toBe(fakeClient));
  if (!core) throw new Error("Provider did not render");
  return core;
}

function rawKeyWrites(setItem: ReturnType<typeof vi.spyOn>): unknown[][] {
  return setItem.mock.calls.filter(
    ([, value]: unknown[]) => value === FAKE_RECOVERY_KEY,
  );
}

describe("MatrixCoreProvider recovery key storage", () => {
  beforeEach(() => {
    core = null;
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it.each([
    {
      label: "a generated key",
      create: (value: MatrixCoreContextValue) =>
        value.createSecretStorageWithGeneratedKey(),
    },
    {
      label: "a key made from a passphrase",
      create: (value: MatrixCoreContextValue) =>
        value.createSecretStorageWithPassphrase(FAKE_PASSPHRASE),
    },
  ])(
    "stores $label in the same wrapped form the reload path reads",
    async ({ create }) => {
      const connected = await renderConnectedProvider();
      const setItem = vi.spyOn(Storage.prototype, "setItem");

      let result: { recoveryKey: string } | null = null;
      await act(async () => {
        result = await create(connected);
      });

      expect(result).toEqual({ recoveryKey: FAKE_RECOVERY_KEY });
      expect(rawKeyWrites(setItem)).toEqual([]);
      const stored = localStorage.getItem(STORAGE_ENTRY);
      expect(stored?.startsWith("encrypted:")).toBe(true);
      await expect(getCachedRecoveryKey(MATRIX_USER_ID)).resolves.toBe(
        FAKE_RECOVERY_KEY,
      );
    },
  );
});
