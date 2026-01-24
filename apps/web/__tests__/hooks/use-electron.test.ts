import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// Unmock the hook for testing
vi.unmock('@/hooks/use-electron');

// Import after unmocking
import {
  useElectron,
  useElectronNavigation,
  useElectronMatrix,
  useElectronBridges,
  useElectronIMessage,
  useElectronEncryption,
  useElectronNotifications,
  type ElectronAPI,
  type BridgeType,
  type BridgeStatus,
  type MatrixRoom,
  type MatrixMessage,
  type NotificationPreferences,
  type NotificationOptions,
  type MessageNotificationParams,
} from '@/hooks/use-electron';

// ========================================================================
// TEST DATA FACTORIES
// ========================================================================

function createMockMatrixRoom(overrides: Partial<MatrixRoom> = {}): MatrixRoom {
  return {
    roomId: '!room123:server.com',
    name: 'Test Room',
    topic: 'Test topic',
    isDirect: false,
    memberCount: 2,
    isEncrypted: true,
    ...overrides,
  };
}

function createMockMatrixMessage(overrides: Partial<MatrixMessage> = {}): MatrixMessage {
  return {
    id: 'msg123',
    roomId: '!room123:server.com',
    sender: '@user:server.com',
    content: {
      body: 'Hello world',
      msgtype: 'm.text',
    },
    timestamp: Date.now(),
    isEncrypted: true,
    ...overrides,
  };
}

function createMockBridgeStatus(overrides: Partial<BridgeStatus> = {}): BridgeStatus {
  return {
    type: 'whatsapp',
    connected: true,
    lastSync: new Date().toISOString(),
    roomCount: 5,
    pendingMessages: 0,
    ...overrides,
  };
}

function createMockNotificationPreferences(
  overrides: Partial<NotificationPreferences> = {}
): NotificationPreferences {
  return {
    enabled: true,
    soundEnabled: true,
    badgeEnabled: true,
    notifyFor: {
      allMessages: true,
      directMessages: true,
      mentions: true,
      priority: true,
    },
    channels: {},
    doNotDisturb: {
      enabled: false,
      startTime: '22:00',
      endTime: '08:00',
    },
    ...overrides,
  };
}

function createMockElectronAPI(overrides: Partial<ElectronAPI> = {}): ElectronAPI {
  return {
    getAppVersion: vi.fn().mockResolvedValue('1.0.0'),
    getPlatform: vi.fn().mockResolvedValue('darwin'),
    isElectron: vi.fn().mockReturnValue(true),
    minimizeToTray: vi.fn().mockResolvedValue(true),
    toggleFullscreen: vi.fn().mockResolvedValue(undefined),
    getSettings: vi.fn().mockResolvedValue({}),
    updateSettings: vi.fn().mockResolvedValue(true),
    onNavigate: vi.fn().mockReturnValue(() => {}),
    navigate: vi.fn().mockResolvedValue(undefined),
    onOAuthCallback: vi.fn().mockReturnValue(() => {}),
    onFullscreenChanged: vi.fn().mockReturnValue(() => {}),
    notifications: {
      isSupported: vi.fn().mockResolvedValue(true),
      show: vi.fn().mockResolvedValue(true),
      showMessage: vi.fn().mockResolvedValue(true),
      getPreferences: vi.fn().mockResolvedValue(createMockNotificationPreferences()),
      setPreferences: vi.fn().mockResolvedValue(true),
      setChannelEnabled: vi.fn().mockResolvedValue(true),
      setBadgeCount: vi.fn().mockResolvedValue(true),
      incrementBadge: vi.fn().mockResolvedValue(1),
      clearBadge: vi.fn().mockResolvedValue(true),
      getBadgeCount: vi.fn().mockResolvedValue(0),
      resetPreferences: vi.fn().mockResolvedValue(true),
    },
    matrix: {
      initialize: vi.fn().mockResolvedValue(undefined),
      isConnected: vi.fn().mockResolvedValue(false),
      getUserId: vi.fn().mockResolvedValue(null),
      getRooms: vi.fn().mockResolvedValue([]),
      createRoom: vi.fn().mockResolvedValue('!newroom:server.com'),
      joinRoom: vi.fn().mockResolvedValue('!joinedroom:server.com'),
      leaveRoom: vi.fn().mockResolvedValue(undefined),
      getMessages: vi.fn().mockResolvedValue([]),
      sendMessage: vi.fn().mockResolvedValue('$msg123'),
      isRoomEncrypted: vi.fn().mockResolvedValue(true),
      enableRoomEncryption: vi.fn().mockResolvedValue(undefined),
      onMessage: vi.fn().mockReturnValue(() => {}),
      onRoomCreated: vi.fn().mockReturnValue(() => {}),
      onSyncReady: vi.fn().mockReturnValue(() => {}),
      onConnected: vi.fn().mockReturnValue(() => {}),
      onDisconnected: vi.fn().mockReturnValue(() => {}),
      stop: vi.fn().mockResolvedValue(undefined),
    },
    bridges: {
      initialize: vi.fn().mockResolvedValue(undefined),
      getAllStatuses: vi.fn().mockResolvedValue([]),
      getStatus: vi.fn().mockResolvedValue(undefined),
      enableBridge: vi.fn().mockResolvedValue(undefined),
      disableBridge: vi.fn().mockResolvedValue(undefined),
      getEnabledBridges: vi.fn().mockResolvedValue([]),
      sendMessage: vi.fn().mockResolvedValue('msg123'),
      onBridgeConnected: vi.fn().mockReturnValue(() => {}),
      onBridgeDisconnected: vi.fn().mockReturnValue(() => {}),
      onBridgeError: vi.fn().mockReturnValue(() => {}),
      onMessage: vi.fn().mockReturnValue(() => {}),
      stopAll: vi.fn().mockResolvedValue(undefined),
      startQRLogin: vi.fn().mockResolvedValue(undefined),
      cancelQRLogin: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      onQRCode: vi.fn().mockReturnValue(() => {}),
      onLoginSuccess: vi.fn().mockReturnValue(() => {}),
      onLoginCancelled: vi.fn().mockReturnValue(() => {}),
      onQRTimeout: vi.fn().mockReturnValue(() => {}),
    },
    imessage: {
      isAvailable: vi.fn().mockResolvedValue(true),
      getStatus: vi.fn().mockResolvedValue({
        initialized: true,
        matrixConnected: true,
        imessageConnected: true,
        bridgedRooms: 5,
        pendingMessages: 0,
      }),
      initialize: vi.fn().mockResolvedValue(undefined),
      sendMessage: vi.fn().mockResolvedValue({}),
      getRoomForContact: vi.fn().mockResolvedValue('!room:server.com'),
      getBridgedRooms: vi.fn().mockResolvedValue([]),
      onMessageBridged: vi.fn().mockReturnValue(() => {}),
      stop: vi.fn().mockResolvedValue(undefined),
    },
    encryption: {
      getStatus: vi.fn().mockResolvedValue({
        initialized: true,
        deviceId: 'device123',
        crossSigningReady: true,
        backupEnabled: true,
      }),
      createKeyBackup: vi.fn().mockResolvedValue({}),
      exportRoomKeys: vi.fn().mockResolvedValue('encrypted-keys'),
      importRoomKeys: vi.fn().mockResolvedValue(5),
      getUserDevices: vi.fn().mockResolvedValue([]),
      verifyDevice: vi.fn().mockResolvedValue(undefined),
    },
    discord: {
      startBrowserLogin: vi.fn().mockResolvedValue({ success: true, token: 'token123' }),
      cancelLogin: vi.fn().mockResolvedValue(undefined),
      clearSession: vi.fn().mockResolvedValue(undefined),
      hasStoredSession: vi.fn().mockResolvedValue(false),
      joinVoiceChannel: vi.fn().mockResolvedValue({ success: true }),
      openGuild: vi.fn().mockResolvedValue({ success: true }),
      openDMs: vi.fn().mockResolvedValue({ success: true }),
      getChannelUrl: vi.fn().mockResolvedValue('https://discord.com/channels/123/456'),
      onLoginSuccess: vi.fn().mockReturnValue(() => {}),
      onLoginError: vi.fn().mockReturnValue(() => {}),
      onLoginCancelled: vi.fn().mockReturnValue(() => {}),
    },
    slack: {
      startBrowserLogin: vi.fn().mockResolvedValue({ success: true, token: 'token123' }),
      cancelLogin: vi.fn().mockResolvedValue(undefined),
      clearSession: vi.fn().mockResolvedValue(undefined),
      hasStoredSession: vi.fn().mockResolvedValue(false),
      onLoginSuccess: vi.fn().mockReturnValue(() => {}),
      onLoginError: vi.fn().mockReturnValue(() => {}),
      onLoginCancelled: vi.fn().mockReturnValue(() => {}),
    },
    linkedin: {
      startBrowserLogin: vi.fn().mockResolvedValue({ success: true, li_at: 'token', JSESSIONID: 'session' }),
      cancelLogin: vi.fn().mockResolvedValue(undefined),
      clearSession: vi.fn().mockResolvedValue(undefined),
      hasStoredSession: vi.fn().mockResolvedValue(false),
      onLoginSuccess: vi.fn().mockReturnValue(() => {}),
      onLoginError: vi.fn().mockReturnValue(() => {}),
      onLoginCancelled: vi.fn().mockReturnValue(() => {}),
    },
    mautrixImessage: {
      isAvailable: vi.fn().mockResolvedValue({
        available: true,
        hasBinary: true,
        hasFullDiskAccess: true,
      }),
      initialize: vi.fn().mockResolvedValue(undefined),
      getStatus: vi.fn().mockResolvedValue({ running: true, connected: true }),
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
      checkFullDiskAccess: vi.fn().mockResolvedValue(true),
      getFullDiskAccessInstructions: vi.fn().mockResolvedValue([]),
      onConnected: vi.fn().mockReturnValue(() => {}),
      onError: vi.fn().mockReturnValue(() => {}),
    },
    facetime: {
      isAvailable: vi.fn().mockResolvedValue(true),
      createLink: vi.fn().mockResolvedValue({ success: true, link: 'https://facetime.apple.com/join' }),
      startCall: vi.fn().mockResolvedValue({ success: true }),
      checkPermissions: vi.fn().mockResolvedValue({ camera: true, microphone: true, automation: true }),
      requestPermission: vi.fn().mockResolvedValue(true),
      getPermissionInstructions: vi.fn().mockResolvedValue([]),
      startCallMonitoring: vi.fn().mockResolvedValue({ success: true }),
      stopCallMonitoring: vi.fn().mockResolvedValue({ success: true }),
      getActiveCalls: vi.fn().mockResolvedValue([]),
      acceptCall: vi.fn().mockResolvedValue({ success: true }),
      declineCall: vi.fn().mockResolvedValue({ success: true }),
      onCallEvent: vi.fn().mockReturnValue(() => {}),
    },
    quickCompose: {
      show: vi.fn().mockResolvedValue(true),
      onOpen: vi.fn().mockReturnValue(() => {}),
    },
    windows: {
      openConversation: vi.fn().mockResolvedValue({ success: true, windowId: 1, conversationId: 'conv123' }),
      closeConversation: vi.fn().mockResolvedValue({ success: true }),
      focusConversation: vi.fn().mockResolvedValue({ success: true }),
      listOpen: vi.fn().mockResolvedValue([]),
      isOpen: vi.fn().mockResolvedValue(false),
      closeAllConversations: vi.fn().mockResolvedValue({ success: true }),
      getCount: vi.fn().mockResolvedValue(0),
    },
    removeAllListeners: vi.fn(),
    ...overrides,
  };
}

// ========================================================================
// TEST SUITES
// ========================================================================

describe('use-electron hooks', () => {
  let originalWindow: typeof window;
  let mockAPI: ElectronAPI;

  beforeEach(() => {
    vi.clearAllMocks();
    originalWindow = global.window;
    mockAPI = createMockElectronAPI();

    // Reset window.electronAPI
    Object.defineProperty(global, 'window', {
      value: {
        electronAPI: mockAPI,
      },
      writable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(global, 'window', {
      value: originalWindow,
      writable: true,
    });
  });

  // ======================================================================
  // useElectron
  // ======================================================================

  describe('useElectron', () => {
    describe('Platform Detection', () => {
      it('should detect when running in Electron', async () => {
        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.isElectron).toBe(true);
        });
      });

      it('should detect when NOT running in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.isElectron).toBe(false);
        });
      });

      it('should detect when isElectron returns false', async () => {
        mockAPI.isElectron = vi.fn().mockReturnValue(false);

        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.isElectron).toBe(false);
        });
      });

      it('should handle undefined electronAPI gracefully', async () => {
        Object.defineProperty(global, 'window', {
          value: {},
          writable: true,
        });

        const { result } = renderHook(() => useElectron());

        expect(result.current.isElectron).toBe(false);
        expect(result.current.api).toBeNull();
      });

      it('should handle undefined window gracefully (SSR)', () => {
        // We cannot truly simulate undefined window in jsdom,
        // but we can verify the hook handles missing electronAPI
        Object.defineProperty(global, 'window', {
          value: {},
          writable: true,
        });

        const { result } = renderHook(() => useElectron());

        expect(result.current.isElectron).toBe(false);
        expect(result.current.api).toBeNull();
      });
    });

    describe('Platform Information', () => {
      it('should get platform correctly (darwin)', async () => {
        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.platform).toBe('darwin');
        });
      });

      it('should get platform correctly (win32)', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('win32');

        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.platform).toBe('win32');
        });
      });

      it('should get platform correctly (linux)', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('linux');

        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.platform).toBe('linux');
        });
      });

      it('should have null platform when not in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectron());

        expect(result.current.platform).toBeNull();
      });
    });

    describe('App Version', () => {
      it('should get app version correctly', async () => {
        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.appVersion).toBe('1.0.0');
        });
      });

      it('should handle different version formats', async () => {
        mockAPI.getAppVersion = vi.fn().mockResolvedValue('2.5.3-beta.1');

        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.appVersion).toBe('2.5.3-beta.1');
        });
      });

      it('should have null appVersion when not in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectron());

        expect(result.current.appVersion).toBeNull();
      });
    });

    describe('API Access', () => {
      it('should return the electron API when available', async () => {
        const { result } = renderHook(() => useElectron());

        await waitFor(() => {
          expect(result.current.api).not.toBeNull();
        });

        expect(result.current.api?.isElectron).toBeDefined();
      });

      it('should return null API when not in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectron());

        expect(result.current.api).toBeNull();
      });
    });
  });

  // ======================================================================
  // useElectronNavigation
  // ======================================================================

  describe('useElectronNavigation', () => {
    it('should set up navigation listener when in Electron', async () => {
      const onNavigate = vi.fn();
      const cleanup = vi.fn();
      mockAPI.onNavigate = vi.fn().mockReturnValue(cleanup);

      renderHook(() => useElectronNavigation(onNavigate));

      await waitFor(() => {
        expect(mockAPI.onNavigate).toHaveBeenCalledWith(onNavigate);
      });
    });

    it('should not set up navigation listener when not in Electron', async () => {
      (window.electronAPI as ElectronAPI | undefined) = undefined;
      const onNavigate = vi.fn();

      renderHook(() => useElectronNavigation(onNavigate));

      // Should not throw and should not call onNavigate
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it('should call cleanup on unmount', async () => {
      const cleanup = vi.fn();
      mockAPI.onNavigate = vi.fn().mockReturnValue(cleanup);
      const onNavigate = vi.fn();

      const { unmount } = renderHook(() => useElectronNavigation(onNavigate));

      await waitFor(() => {
        expect(mockAPI.onNavigate).toHaveBeenCalled();
      });

      unmount();

      expect(cleanup).toHaveBeenCalled();
    });

    it('should handle path navigation callback', async () => {
      let capturedCallback: ((path: string) => void) | undefined;
      mockAPI.onNavigate = vi.fn().mockImplementation((cb) => {
        capturedCallback = cb;
        return () => {};
      });

      const onNavigate = vi.fn();
      renderHook(() => useElectronNavigation(onNavigate));

      await waitFor(() => {
        expect(capturedCallback).toBeDefined();
      });

      // Simulate navigation event
      capturedCallback?.('/dashboard');

      expect(onNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  // ======================================================================
  // useElectronMatrix
  // ======================================================================

  describe('useElectronMatrix', () => {
    describe('Initial State', () => {
      it('should have correct initial state', async () => {
        const { result } = renderHook(() => useElectronMatrix());

        expect(result.current.isConnected).toBe(false);
        expect(result.current.rooms).toEqual([]);
        expect(result.current.userId).toBeNull();
      });

      it('should report isAvailable as true when Matrix API exists', async () => {
        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });
      });

      it('should report isAvailable as false when not in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronMatrix());

        expect(result.current.isAvailable).toBe(false);
      });
    });

    describe('Connection State', () => {
      it('should check initial connection state', async () => {
        mockAPI.matrix.isConnected = vi.fn().mockResolvedValue(true);
        mockAPI.matrix.getRooms = vi.fn().mockResolvedValue([createMockMatrixRoom()]);
        mockAPI.matrix.getUserId = vi.fn().mockResolvedValue('@user:server.com');

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isConnected).toBe(true);
        });

        expect(result.current.rooms).toHaveLength(1);
        expect(result.current.userId).toBe('@user:server.com');
      });

      it('should update state on connect event', async () => {
        let connectCallback: (() => void) | undefined;
        mockAPI.matrix.onConnected = vi.fn().mockImplementation((cb) => {
          connectCallback = cb;
          return () => {};
        });
        mockAPI.matrix.getRooms = vi.fn().mockResolvedValue([createMockMatrixRoom()]);
        mockAPI.matrix.getUserId = vi.fn().mockResolvedValue('@user:server.com');

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(connectCallback).toBeDefined();
        });

        // Simulate connection
        await act(async () => {
          connectCallback?.();
        });

        await waitFor(() => {
          expect(result.current.isConnected).toBe(true);
        });
      });

      it('should update state on disconnect event', async () => {
        let disconnectCallback: (() => void) | undefined;
        mockAPI.matrix.onDisconnected = vi.fn().mockImplementation((cb) => {
          disconnectCallback = cb;
          return () => {};
        });
        mockAPI.matrix.isConnected = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isConnected).toBe(true);
        });

        await act(async () => {
          disconnectCallback?.();
        });

        expect(result.current.isConnected).toBe(false);
      });
    });

    describe('Room Operations', () => {
      it('should add room when room created event fires', async () => {
        let roomCreatedCallback: ((room: MatrixRoom) => void) | undefined;
        mockAPI.matrix.onRoomCreated = vi.fn().mockImplementation((cb) => {
          roomCreatedCallback = cb;
          return () => {};
        });

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(roomCreatedCallback).toBeDefined();
        });

        const newRoom = createMockMatrixRoom({ roomId: '!newroom:server.com' });

        await act(async () => {
          roomCreatedCallback?.(newRoom);
        });

        expect(result.current.rooms).toContainEqual(newRoom);
      });

      it('should create room successfully', async () => {
        mockAPI.matrix.createRoom = vi.fn().mockResolvedValue('!created:server.com');

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        let roomId: string;
        await act(async () => {
          roomId = await result.current.createRoom({ name: 'New Room' });
        });

        expect(roomId!).toBe('!created:server.com');
        expect(mockAPI.matrix.createRoom).toHaveBeenCalledWith({ name: 'New Room' });
      });

      it('should throw error when creating room without API', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronMatrix());

        await expect(
          act(async () => {
            await result.current.createRoom({ name: 'Test' });
          })
        ).rejects.toThrow('Matrix API not available');
      });
    });

    describe('Message Operations', () => {
      it('should send message successfully', async () => {
        mockAPI.matrix.sendMessage = vi.fn().mockResolvedValue('$eventid123');

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        let eventId: string;
        await act(async () => {
          eventId = await result.current.sendMessage('!room:server.com', 'Hello');
        });

        expect(eventId!).toBe('$eventid123');
        expect(mockAPI.matrix.sendMessage).toHaveBeenCalledWith('!room:server.com', 'Hello', undefined);
      });

      it('should send message with options', async () => {
        mockAPI.matrix.sendMessage = vi.fn().mockResolvedValue('$eventid123');

        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.sendMessage('!room:server.com', 'Hello', {
            formatted: '<b>Hello</b>',
            replyTo: '$replyto123',
          });
        });

        expect(mockAPI.matrix.sendMessage).toHaveBeenCalledWith('!room:server.com', 'Hello', {
          formatted: '<b>Hello</b>',
          replyTo: '$replyto123',
        });
      });

      it('should throw error when sending message without API', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronMatrix());

        await expect(
          act(async () => {
            await result.current.sendMessage('!room:server.com', 'Hello');
          })
        ).rejects.toThrow('Matrix API not available');
      });
    });

    describe('Initialize', () => {
      it('should initialize Matrix correctly', async () => {
        const { result } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.initialize({
            homeserverUrl: 'https://matrix.server.com',
            accessToken: 'token123',
            userId: '@user:server.com',
            deviceId: 'device123',
          });
        });

        expect(mockAPI.matrix.initialize).toHaveBeenCalledWith({
          homeserverUrl: 'https://matrix.server.com',
          accessToken: 'token123',
          userId: '@user:server.com',
          deviceId: 'device123',
        });
      });

      it('should throw error when initializing without API', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronMatrix());

        await expect(
          act(async () => {
            await result.current.initialize({
              homeserverUrl: 'https://matrix.server.com',
              accessToken: 'token123',
              userId: '@user:server.com',
            });
          })
        ).rejects.toThrow('Matrix API not available');
      });
    });

    describe('Cleanup', () => {
      it('should clean up event listeners on unmount', async () => {
        const cleanupConnected = vi.fn();
        const cleanupDisconnected = vi.fn();
        const cleanupRoomCreated = vi.fn();

        mockAPI.matrix.onConnected = vi.fn().mockReturnValue(cleanupConnected);
        mockAPI.matrix.onDisconnected = vi.fn().mockReturnValue(cleanupDisconnected);
        mockAPI.matrix.onRoomCreated = vi.fn().mockReturnValue(cleanupRoomCreated);

        const { unmount } = renderHook(() => useElectronMatrix());

        await waitFor(() => {
          expect(mockAPI.matrix.onConnected).toHaveBeenCalled();
        });

        unmount();

        expect(cleanupConnected).toHaveBeenCalled();
        expect(cleanupDisconnected).toHaveBeenCalled();
        expect(cleanupRoomCreated).toHaveBeenCalled();
      });
    });
  });

  // ======================================================================
  // useElectronBridges
  // ======================================================================

  describe('useElectronBridges', () => {
    describe('Initial State', () => {
      it('should have correct initial state', async () => {
        const { result } = renderHook(() => useElectronBridges());

        expect(result.current.bridgeStatuses).toEqual([]);
        expect(result.current.enabledBridges).toEqual([]);
      });

      it('should report isAvailable correctly', async () => {
        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });
      });

      it('should load initial bridge statuses', async () => {
        const statuses = [
          createMockBridgeStatus({ type: 'whatsapp', connected: true }),
          createMockBridgeStatus({ type: 'discord', connected: false }),
        ];
        mockAPI.bridges.getAllStatuses = vi.fn().mockResolvedValue(statuses);
        mockAPI.bridges.getEnabledBridges = vi.fn().mockResolvedValue(['whatsapp']);

        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.bridgeStatuses).toHaveLength(2);
        });

        expect(result.current.enabledBridges).toContain('whatsapp');
      });
    });

    describe('Bridge Events', () => {
      it('should update status on bridge connected event', async () => {
        let connectedCallback: ((type: BridgeType) => void) | undefined;
        mockAPI.bridges.onBridgeConnected = vi.fn().mockImplementation((cb) => {
          connectedCallback = cb;
          return () => {};
        });
        mockAPI.bridges.getAllStatuses = vi.fn().mockResolvedValue([
          createMockBridgeStatus({ type: 'whatsapp', connected: false }),
        ]);

        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.bridgeStatuses).toHaveLength(1);
        });

        await act(async () => {
          connectedCallback?.('whatsapp');
        });

        expect(result.current.bridgeStatuses[0].connected).toBe(true);
      });

      it('should update status on bridge disconnected event', async () => {
        let disconnectedCallback: ((type: BridgeType) => void) | undefined;
        mockAPI.bridges.onBridgeDisconnected = vi.fn().mockImplementation((cb) => {
          disconnectedCallback = cb;
          return () => {};
        });
        mockAPI.bridges.getAllStatuses = vi.fn().mockResolvedValue([
          createMockBridgeStatus({ type: 'whatsapp', connected: true }),
        ]);

        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.bridgeStatuses).toHaveLength(1);
        });

        await act(async () => {
          disconnectedCallback?.('whatsapp');
        });

        expect(result.current.bridgeStatuses[0].connected).toBe(false);
      });

      it('should update status on bridge error event', async () => {
        let errorCallback: ((data: { type: BridgeType; error: string }) => void) | undefined;
        mockAPI.bridges.onBridgeError = vi.fn().mockImplementation((cb) => {
          errorCallback = cb;
          return () => {};
        });
        mockAPI.bridges.getAllStatuses = vi.fn().mockResolvedValue([
          createMockBridgeStatus({ type: 'whatsapp' }),
        ]);

        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.bridgeStatuses).toHaveLength(1);
        });

        await act(async () => {
          errorCallback?.({ type: 'whatsapp', error: 'Connection failed' });
        });

        expect(result.current.bridgeStatuses[0].error).toBe('Connection failed');
      });
    });

    describe('Enable/Disable Bridges', () => {
      it('should enable bridge successfully', async () => {
        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.enableBridge('whatsapp', { token: 'abc123' });
        });

        expect(mockAPI.bridges.enableBridge).toHaveBeenCalledWith('whatsapp', { token: 'abc123' });
        expect(result.current.enabledBridges).toContain('whatsapp');
      });

      it('should disable bridge successfully', async () => {
        mockAPI.bridges.getEnabledBridges = vi.fn().mockResolvedValue(['whatsapp']);

        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.enabledBridges).toContain('whatsapp');
        });

        await act(async () => {
          await result.current.disableBridge('whatsapp');
        });

        expect(mockAPI.bridges.disableBridge).toHaveBeenCalledWith('whatsapp');
        expect(result.current.enabledBridges).not.toContain('whatsapp');
      });

      it('should throw error when enabling bridge without API', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronBridges());

        await expect(
          act(async () => {
            await result.current.enableBridge('whatsapp');
          })
        ).rejects.toThrow('Bridges API not available');
      });

      it('should throw error when disabling bridge without API', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronBridges());

        await expect(
          act(async () => {
            await result.current.disableBridge('whatsapp');
          })
        ).rejects.toThrow('Bridges API not available');
      });
    });

    describe('QR Login', () => {
      it('should start QR login successfully', async () => {
        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.startQRLogin('whatsapp');
        });

        expect(mockAPI.bridges.startQRLogin).toHaveBeenCalledWith('whatsapp');
      });

      it('should cancel QR login successfully', async () => {
        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.cancelQRLogin('whatsapp');
        });

        expect(mockAPI.bridges.cancelQRLogin).toHaveBeenCalledWith('whatsapp');
      });

      it('should logout successfully', async () => {
        const { result } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.logout('whatsapp');
        });

        expect(mockAPI.bridges.logout).toHaveBeenCalledWith('whatsapp');
      });

      it('should throw error when QR login API not available', async () => {
        mockAPI.bridges.startQRLogin = undefined as unknown as ElectronAPI['bridges']['startQRLogin'];

        const { result } = renderHook(() => useElectronBridges());

        await expect(
          act(async () => {
            await result.current.startQRLogin('whatsapp');
          })
        ).rejects.toThrow('QR Login API not available');
      });
    });

    describe('Cleanup', () => {
      it('should clean up event listeners on unmount', async () => {
        const cleanupConnected = vi.fn();
        const cleanupDisconnected = vi.fn();
        const cleanupError = vi.fn();

        mockAPI.bridges.onBridgeConnected = vi.fn().mockReturnValue(cleanupConnected);
        mockAPI.bridges.onBridgeDisconnected = vi.fn().mockReturnValue(cleanupDisconnected);
        mockAPI.bridges.onBridgeError = vi.fn().mockReturnValue(cleanupError);

        const { unmount } = renderHook(() => useElectronBridges());

        await waitFor(() => {
          expect(mockAPI.bridges.onBridgeConnected).toHaveBeenCalled();
        });

        unmount();

        expect(cleanupConnected).toHaveBeenCalled();
        expect(cleanupDisconnected).toHaveBeenCalled();
        expect(cleanupError).toHaveBeenCalled();
      });
    });
  });

  // ======================================================================
  // useElectronIMessage
  // ======================================================================

  describe('useElectronIMessage', () => {
    describe('Platform Detection', () => {
      it('should be available on darwin platform', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('darwin');
        mockAPI.imessage.isAvailable = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronIMessage());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });
      });

      it('should NOT be available on non-darwin platform', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('win32');

        const { result } = renderHook(() => useElectronIMessage());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(false);
        });
      });

      it('should NOT be available when API reports unavailable', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('darwin');
        mockAPI.imessage.isAvailable = vi.fn().mockResolvedValue(false);

        const { result } = renderHook(() => useElectronIMessage());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(false);
        });
      });
    });

    describe('Status', () => {
      it('should load initial status', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('darwin');
        mockAPI.imessage.getStatus = vi.fn().mockResolvedValue({
          initialized: true,
          matrixConnected: true,
          imessageConnected: true,
          bridgedRooms: 10,
          pendingMessages: 2,
        });

        const { result } = renderHook(() => useElectronIMessage());

        await waitFor(() => {
          expect(result.current.status).not.toBeNull();
        });

        expect(result.current.status?.bridgedRooms).toBe(10);
        expect(result.current.status?.pendingMessages).toBe(2);
      });

      it('should refresh status on message bridged event', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('darwin');
        let messageBridgedCallback: (() => void) | undefined;
        mockAPI.imessage.onMessageBridged = vi.fn().mockImplementation((cb) => {
          messageBridgedCallback = cb;
          return () => {};
        });

        const { result } = renderHook(() => useElectronIMessage());

        await waitFor(() => {
          expect(messageBridgedCallback).toBeDefined();
        });

        mockAPI.imessage.getStatus = vi.fn().mockResolvedValue({
          initialized: true,
          matrixConnected: true,
          imessageConnected: true,
          bridgedRooms: 11,
          pendingMessages: 3,
        });

        await act(async () => {
          messageBridgedCallback?.();
        });

        await waitFor(() => {
          expect(result.current.status?.bridgedRooms).toBe(11);
        });
      });
    });

    describe('Cleanup', () => {
      it('should clean up message bridged listener on unmount', async () => {
        mockAPI.getPlatform = vi.fn().mockResolvedValue('darwin');
        const cleanup = vi.fn();
        mockAPI.imessage.onMessageBridged = vi.fn().mockReturnValue(cleanup);

        const { unmount } = renderHook(() => useElectronIMessage());

        await waitFor(() => {
          expect(mockAPI.imessage.onMessageBridged).toHaveBeenCalled();
        });

        unmount();

        expect(cleanup).toHaveBeenCalled();
      });
    });
  });

  // ======================================================================
  // useElectronEncryption
  // ======================================================================

  describe('useElectronEncryption', () => {
    describe('Initial State', () => {
      it('should have correct initial state', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        expect(result.current.status).toBeNull();
      });

      it('should report isAvailable correctly', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });
      });

      it('should load initial status', async () => {
        mockAPI.encryption.getStatus = vi.fn().mockResolvedValue({
          initialized: true,
          deviceId: 'device123',
          crossSigningReady: true,
          backupEnabled: false,
        });

        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.status).not.toBeNull();
        });

        expect(result.current.status?.deviceId).toBe('device123');
        expect(result.current.status?.crossSigningReady).toBe(true);
        expect(result.current.status?.backupEnabled).toBe(false);
      });
    });

    describe('Encryption Operations', () => {
      it('should expose createKeyBackup function', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        expect(result.current.createKeyBackup).toBeDefined();
      });

      it('should expose exportRoomKeys function', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        expect(result.current.exportRoomKeys).toBeDefined();
      });

      it('should expose importRoomKeys function', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        expect(result.current.importRoomKeys).toBeDefined();
      });

      it('should expose getUserDevices function', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        expect(result.current.getUserDevices).toBeDefined();
      });

      it('should expose verifyDevice function', async () => {
        const { result } = renderHook(() => useElectronEncryption());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        expect(result.current.verifyDevice).toBeDefined();
      });
    });

    describe('Unavailable State', () => {
      it('should report isAvailable false when not in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronEncryption());

        expect(result.current.isAvailable).toBe(false);
      });
    });
  });

  // ======================================================================
  // useElectronNotifications
  // ======================================================================

  describe('useElectronNotifications', () => {
    describe('Initial State', () => {
      it('should have correct initial state', async () => {
        const { result } = renderHook(() => useElectronNotifications());

        expect(result.current.isSupported).toBe(false);
        expect(result.current.preferences).toBeNull();
        expect(result.current.badgeCount).toBe(0);
      });

      it('should load initial state from API', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.getPreferences = vi.fn().mockResolvedValue(createMockNotificationPreferences());
        mockAPI.notifications.getBadgeCount = vi.fn().mockResolvedValue(5);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isSupported).toBe(true);
        });

        expect(result.current.preferences).not.toBeNull();
        expect(result.current.badgeCount).toBe(5);
      });
    });

    describe('Availability', () => {
      it('should report isAvailable correctly when supported', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });
      });

      it('should report isAvailable false when not supported', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(false);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(false);
        });
      });

      it('should report isAvailable false when not in Electron', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronNotifications());

        expect(result.current.isAvailable).toBe(false);
      });
    });

    describe('Show Notification', () => {
      it('should show notification successfully', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.show = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        const options: NotificationOptions = {
          title: 'Test',
          body: 'Test body',
          urgency: 'normal',
        };

        let success: boolean;
        await act(async () => {
          success = await result.current.showNotification(options);
        });

        expect(success!).toBe(true);
        expect(mockAPI.notifications.show).toHaveBeenCalledWith(options);
      });

      it('should return false when API not available', async () => {
        (window.electronAPI as ElectronAPI | undefined) = undefined;

        const { result } = renderHook(() => useElectronNotifications());

        let success: boolean;
        await act(async () => {
          success = await result.current.showNotification({ title: 'Test', body: 'Test' });
        });

        expect(success!).toBe(false);
      });
    });

    describe('Show Message Notification', () => {
      it('should show message notification and increment badge', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.showMessage = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.incrementBadge = vi.fn().mockResolvedValue(1);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        const params: MessageNotificationParams = {
          senderName: 'John Doe',
          message: 'Hello!',
          conversationId: 'conv123',
          channelType: 'discord',
        };

        let success: boolean;
        await act(async () => {
          success = await result.current.showMessageNotification(params);
        });

        expect(success!).toBe(true);
        expect(mockAPI.notifications.showMessage).toHaveBeenCalledWith(params);
        expect(mockAPI.notifications.incrementBadge).toHaveBeenCalled();
        expect(result.current.badgeCount).toBe(1);
      });

      it('should not increment badge when notification fails', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.showMessage = vi.fn().mockResolvedValue(false);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        await act(async () => {
          await result.current.showMessageNotification({
            senderName: 'John',
            message: 'Hi',
            conversationId: 'conv123',
            channelType: 'discord',
          });
        });

        expect(mockAPI.notifications.incrementBadge).not.toHaveBeenCalled();
      });
    });

    describe('Preferences', () => {
      it('should update preferences successfully', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.setPreferences = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.getPreferences = vi.fn().mockResolvedValue(
          createMockNotificationPreferences({ soundEnabled: false })
        );

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        let success: boolean;
        await act(async () => {
          success = await result.current.updatePreferences({ soundEnabled: false });
        });

        expect(success!).toBe(true);
        expect(mockAPI.notifications.setPreferences).toHaveBeenCalledWith({ soundEnabled: false });
        expect(result.current.preferences?.soundEnabled).toBe(false);
      });

      it('should set channel enabled successfully', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.setChannelEnabled = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        let success: boolean;
        await act(async () => {
          success = await result.current.setChannelEnabled('discord', true);
        });

        expect(success!).toBe(true);
        expect(mockAPI.notifications.setChannelEnabled).toHaveBeenCalledWith('discord', true);
      });
    });

    describe('Badge', () => {
      it('should update badge count successfully', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.setBadgeCount = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isAvailable).toBe(true);
        });

        let success: boolean;
        await act(async () => {
          success = await result.current.updateBadgeCount(10);
        });

        expect(success!).toBe(true);
        expect(result.current.badgeCount).toBe(10);
      });

      it('should clear badge successfully', async () => {
        mockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        mockAPI.notifications.getBadgeCount = vi.fn().mockResolvedValue(5);
        mockAPI.notifications.clearBadge = vi.fn().mockResolvedValue(true);

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.badgeCount).toBe(5);
        });

        let success: boolean;
        await act(async () => {
          success = await result.current.clearBadge();
        });

        expect(success!).toBe(true);
        expect(result.current.badgeCount).toBe(0);
      });
    });

    describe('Error Handling', () => {
      it('should handle isSupported error gracefully', async () => {
        // Create a fresh mock that rejects for isSupported
        const errorMockAPI = createMockElectronAPI();
        errorMockAPI.notifications.isSupported = vi.fn().mockRejectedValue(new Error('Failed'));
        (window as unknown as { electronAPI: ElectronAPI }).electronAPI = errorMockAPI;

        const { result } = renderHook(() => useElectronNotifications());

        // Wait a bit for the async operation to complete
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
        });

        // Should not throw and should remain false
        expect(result.current.isSupported).toBe(false);
      });

      it('should handle getPreferences error gracefully', async () => {
        // Create a fresh mock that rejects for getPreferences
        const errorMockAPI = createMockElectronAPI();
        errorMockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        errorMockAPI.notifications.getPreferences = vi.fn().mockRejectedValue(new Error('Failed'));
        (window as unknown as { electronAPI: ElectronAPI }).electronAPI = errorMockAPI;

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isSupported).toBe(true);
        });

        // Should not throw, preferences remain null
        expect(result.current.preferences).toBeNull();
      });

      it('should handle getBadgeCount error gracefully', async () => {
        // Create a fresh mock that rejects for getBadgeCount
        const errorMockAPI = createMockElectronAPI();
        errorMockAPI.notifications.isSupported = vi.fn().mockResolvedValue(true);
        errorMockAPI.notifications.getBadgeCount = vi.fn().mockRejectedValue(new Error('Failed'));
        (window as unknown as { electronAPI: ElectronAPI }).electronAPI = errorMockAPI;

        const { result } = renderHook(() => useElectronNotifications());

        await waitFor(() => {
          expect(result.current.isSupported).toBe(true);
        });

        // Should not throw, badge remains at 0
        expect(result.current.badgeCount).toBe(0);
      });
    });
  });

  // ======================================================================
  // Edge Cases
  // ======================================================================

  describe('Edge Cases', () => {
    it('should handle missing isElectron function gracefully', async () => {
      mockAPI.isElectron = undefined as unknown as () => boolean;

      const { result } = renderHook(() => useElectron());

      expect(result.current.isElectron).toBe(false);
    });

    it('should handle API methods throwing errors', async () => {
      mockAPI.getPlatform = vi.fn().mockRejectedValue(new Error('IPC Error'));
      mockAPI.getAppVersion = vi.fn().mockRejectedValue(new Error('IPC Error'));

      const { result } = renderHook(() => useElectron());

      // Should not throw and should still set isElectron to true
      await waitFor(() => {
        expect(result.current.isElectron).toBe(true);
      });

      // Platform and version remain null due to errors
      expect(result.current.platform).toBeNull();
      expect(result.current.appVersion).toBeNull();
    });

    it('should handle multiple rapid hook re-renders', async () => {
      const { result, rerender } = renderHook(() => useElectron());

      // Rapid re-renders
      for (let i = 0; i < 10; i++) {
        rerender();
      }

      await waitFor(() => {
        expect(result.current.isElectron).toBe(true);
      });
    });

    it('should handle null matrix API gracefully', async () => {
      mockAPI.matrix = null as unknown as ElectronAPI['matrix'];

      const { result } = renderHook(() => useElectronMatrix());

      expect(result.current.isAvailable).toBe(false);
    });

    it('should handle null bridges API gracefully', async () => {
      mockAPI.bridges = null as unknown as ElectronAPI['bridges'];

      const { result } = renderHook(() => useElectronBridges());

      expect(result.current.isAvailable).toBe(false);
    });

    it('should handle null imessage API gracefully', async () => {
      mockAPI.getPlatform = vi.fn().mockResolvedValue('darwin');
      mockAPI.imessage = null as unknown as ElectronAPI['imessage'];

      const { result } = renderHook(() => useElectronIMessage());

      expect(result.current.isAvailable).toBe(false);
    });

    it('should handle null encryption API gracefully', async () => {
      mockAPI.encryption = null as unknown as ElectronAPI['encryption'];

      const { result } = renderHook(() => useElectronEncryption());

      expect(result.current.isAvailable).toBe(false);
    });

    it('should handle null notifications API gracefully', async () => {
      mockAPI.notifications = null as unknown as ElectronAPI['notifications'];

      const { result } = renderHook(() => useElectronNotifications());

      expect(result.current.isAvailable).toBe(false);
    });
  });

  // ======================================================================
  // Type Exports
  // ======================================================================

  describe('Type Exports', () => {
    it('should export BridgeType type', () => {
      const bridgeType: BridgeType = 'whatsapp';
      expect(bridgeType).toBe('whatsapp');
    });

    it('should export BridgeStatus type', () => {
      const status: BridgeStatus = createMockBridgeStatus();
      expect(status.type).toBeDefined();
    });

    it('should export MatrixRoom type', () => {
      const room: MatrixRoom = createMockMatrixRoom();
      expect(room.roomId).toBeDefined();
    });

    it('should export MatrixMessage type', () => {
      const message: MatrixMessage = createMockMatrixMessage();
      expect(message.id).toBeDefined();
    });

    it('should export NotificationPreferences type', () => {
      const prefs: NotificationPreferences = createMockNotificationPreferences();
      expect(prefs.enabled).toBeDefined();
    });

    it('should export NotificationOptions type', () => {
      const options: NotificationOptions = { title: 'Test', body: 'Body' };
      expect(options.title).toBeDefined();
    });

    it('should export MessageNotificationParams type', () => {
      const params: MessageNotificationParams = {
        senderName: 'John',
        message: 'Hi',
        conversationId: 'conv123',
        channelType: 'discord',
      };
      expect(params.senderName).toBeDefined();
    });

    it('should export ElectronAPI type', () => {
      const api: ElectronAPI = createMockElectronAPI();
      expect(api.isElectron).toBeDefined();
    });
  });
});
