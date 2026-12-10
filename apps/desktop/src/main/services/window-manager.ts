/**
 * Window Manager Service
 *
 * Manages multiple windows for the AppMeee desktop app.
 * Allows opening conversations in separate pop-out windows.
 * Business+ tier feature.
 */

import { BrowserWindow, screen } from "electron";
import { join } from "path";
import Store from "electron-store";
import { windowBackgroundColor } from "./window-background";

export interface ConversationWindow {
  conversationId: string;
  title: string;
  window: BrowserWindow;
  createdAt: number;
}

export interface WindowState {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WindowManagerStoreSchema {
  windowStates: Record<string, WindowState>;
}

const DEFAULT_WINDOW_WIDTH = 800;
const DEFAULT_WINDOW_HEIGHT = 600;
const MIN_WINDOW_WIDTH = 400;
const MIN_WINDOW_HEIGHT = 400;

class WindowManager {
  private static instance: WindowManager;
  private windows: Map<string, ConversationWindow> = new Map();
  private store: Store<WindowManagerStoreSchema>;
  private mainWindow: BrowserWindow | null = null;
  private isDev: boolean;
  private webAppUrl: string;

  private constructor() {
    this.isDev = process.env.NODE_ENV !== "production";
    // Default to hardcoded URLs, but can be overridden with setWebAppUrl()
    this.webAppUrl =
      process.env.APP_URL ||
      (this.isDev
        ? "https://local.appmeee.com:3000"
        : "https://www.appmeee.com");

    this.store = new Store<WindowManagerStoreSchema>({
      name: "window-manager",
      defaults: {
        windowStates: {},
      },
    });
  }

  static getInstance(): WindowManager {
    if (!WindowManager.instance) {
      WindowManager.instance = new WindowManager();
    }
    return WindowManager.instance;
  }

  /**
   * Set the web app URL (used for loading conversation windows)
   * Can be used to configure custom deployments, staging environments, etc.
   */
  setWebAppUrl(url: string): void {
    this.webAppUrl = url;
  }

  /**
   * Get the currently configured web app URL
   */
  getWebAppUrl(): string {
    return this.webAppUrl;
  }

  /**
   * Set the main window reference
   */
  setMainWindow(window: BrowserWindow | null): void {
    this.mainWindow = window;
  }

  /**
   * Get the main window reference
   */
  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  /**
   * Open a conversation in a new window
   */
  openConversationWindow(conversationId: string, title: string): BrowserWindow {
    // Check if window already exists
    const existing = this.windows.get(conversationId);
    if (existing && !existing.window.isDestroyed()) {
      existing.window.focus();
      return existing.window;
    }

    // Get saved window state or use defaults
    const savedState = this.store.get(`windowStates.${conversationId}`) as
      | WindowState
      | undefined;

    // Calculate default position (offset from main window or center of screen)
    let defaultX: number | undefined;
    let defaultY: number | undefined;

    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      const mainBounds = this.mainWindow.getBounds();
      defaultX = mainBounds.x + 50;
      defaultY = mainBounds.y + 50;
    } else {
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.workAreaSize;
      defaultX = Math.round((width - DEFAULT_WINDOW_WIDTH) / 2);
      defaultY = Math.round((height - DEFAULT_WINDOW_HEIGHT) / 2);
    }

    // Create the conversation window
    const conversationWindow = new BrowserWindow({
      width: savedState?.width ?? DEFAULT_WINDOW_WIDTH,
      height: savedState?.height ?? DEFAULT_WINDOW_HEIGHT,
      x: savedState?.x ?? defaultX,
      y: savedState?.y ?? defaultY,
      minWidth: MIN_WINDOW_WIDTH,
      minHeight: MIN_WINDOW_HEIGHT,
      show: false,
      webPreferences: {
        preload: join(__dirname, "../preload/index.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: !this.isDev,
      },
      // macOS specific styling
      titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
      trafficLightPosition:
        process.platform === "darwin" ? { x: 15, y: 15 } : undefined,
      movable: true,
      backgroundColor: windowBackgroundColor(),
      title: title || "Conversation",
      // Don't show in taskbar on macOS when main window is shown
      skipTaskbar: false,
    });

    // Load the conversation URL
    const conversationUrl = `${this.webAppUrl}/app?conversation=${encodeURIComponent(conversationId)}&popout=true`;

    if (this.isDev) {
      conversationWindow.loadURL(conversationUrl);
      // Optionally open devtools for debugging
      // conversationWindow.webContents.openDevTools();
    } else {
      conversationWindow.loadURL(conversationUrl);
    }

    // Show window when ready
    conversationWindow.once("ready-to-show", () => {
      conversationWindow.show();

      // Inject CSS for window dragging on macOS
      if (process.platform === "darwin") {
        conversationWindow.webContents.insertCSS(`
          /* Draggable title bar region for macOS */
          body::before {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 38px;
            -webkit-app-region: drag;
            z-index: 9999;
            pointer-events: none;
          }
          /* Make buttons and interactive elements in the title bar area clickable */
          button, a, input, select, [role="button"], [onclick] {
            -webkit-app-region: no-drag;
          }
        `);
      }
    });

    // Save window state on resize/move
    const saveWindowState = () => {
      if (!conversationWindow.isDestroyed()) {
        const bounds = conversationWindow.getBounds();
        this.store.set(`windowStates.${conversationId}`, {
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
        });
      }
    };

    conversationWindow.on("resize", saveWindowState);
    conversationWindow.on("move", saveWindowState);

    // Clean up when window is closed
    conversationWindow.on("closed", () => {
      this.windows.delete(conversationId);
      console.log(
        `[WindowManager] Conversation window closed: ${conversationId}`,
      );
    });

    // Store the window reference
    this.windows.set(conversationId, {
      conversationId,
      title,
      window: conversationWindow,
      createdAt: Date.now(),
    });

    console.log(
      `[WindowManager] Opened conversation window: ${conversationId}`,
    );
    return conversationWindow;
  }

  /**
   * Close a conversation window
   */
  closeConversationWindow(conversationId: string): boolean {
    const conversationWindow = this.windows.get(conversationId);
    if (conversationWindow && !conversationWindow.window.isDestroyed()) {
      conversationWindow.window.close();
      this.windows.delete(conversationId);
      console.log(
        `[WindowManager] Closed conversation window: ${conversationId}`,
      );
      return true;
    }
    return false;
  }

  /**
   * Focus a conversation window
   */
  focusConversationWindow(conversationId: string): boolean {
    const conversationWindow = this.windows.get(conversationId);
    if (conversationWindow && !conversationWindow.window.isDestroyed()) {
      conversationWindow.window.focus();
      return true;
    }
    return false;
  }

  /**
   * Check if a conversation window is open
   */
  isConversationWindowOpen(conversationId: string): boolean {
    const conversationWindow = this.windows.get(conversationId);
    return (
      conversationWindow !== undefined &&
      !conversationWindow.window.isDestroyed()
    );
  }

  /**
   * Get list of all open conversation windows
   */
  getOpenWindows(): Array<{
    conversationId: string;
    title: string;
    createdAt: number;
  }> {
    const result: Array<{
      conversationId: string;
      title: string;
      createdAt: number;
    }> = [];

    this.windows.forEach((convWindow, conversationId) => {
      if (!convWindow.window.isDestroyed()) {
        result.push({
          conversationId,
          title: convWindow.title,
          createdAt: convWindow.createdAt,
        });
      }
    });

    return result;
  }

  /**
   * Get a specific conversation window
   */
  getConversationWindow(conversationId: string): BrowserWindow | null {
    const conversationWindow = this.windows.get(conversationId);
    if (conversationWindow && !conversationWindow.window.isDestroyed()) {
      return conversationWindow.window;
    }
    return null;
  }

  /**
   * Forward a notification to the correct window based on conversation ID
   */
  forwardNotificationToWindow(
    conversationId: string,
    event: string,
    data: unknown,
  ): void {
    const conversationWindow = this.windows.get(conversationId);

    if (conversationWindow && !conversationWindow.window.isDestroyed()) {
      // Send to the specific conversation window
      conversationWindow.window.webContents.send(event, data);
    } else if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      // Fall back to main window
      this.mainWindow.webContents.send(event, data);
    }
  }

  /**
   * Broadcast an event to all windows (main + conversation windows)
   */
  broadcastToAllWindows(event: string, data: unknown): void {
    // Send to main window
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(event, data);
    }

    // Send to all conversation windows
    this.windows.forEach((convWindow) => {
      if (!convWindow.window.isDestroyed()) {
        convWindow.window.webContents.send(event, data);
      }
    });
  }

  /**
   * Close all conversation windows
   */
  closeAllConversationWindows(): void {
    this.windows.forEach((convWindow) => {
      if (!convWindow.window.isDestroyed()) {
        convWindow.window.close();
      }
    });
    this.windows.clear();
    console.log("[WindowManager] Closed all conversation windows");
  }

  /**
   * Handle app quit - close all windows gracefully
   */
  cleanup(): void {
    this.closeAllConversationWindows();
  }

  /**
   * Clear saved window states
   */
  clearWindowStates(): void {
    this.store.set("windowStates", {});
  }

  /**
   * Get window count
   */
  getWindowCount(): number {
    let count = 0;
    this.windows.forEach((convWindow) => {
      if (!convWindow.window.isDestroyed()) {
        count++;
      }
    });
    return count;
  }
}

// Singleton getter
let windowManager: WindowManager | null = null;

export function getWindowManager(): WindowManager {
  if (!windowManager) {
    windowManager = WindowManager.getInstance();
  }
  return windowManager;
}

export { WindowManager };
