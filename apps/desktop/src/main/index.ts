import { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } from 'electron';
import { join } from 'path';
import { startMessageSync } from './services/message-sync';
import { createAPIServer } from './services/api-server';
import { IMessageService } from './services/imessage-service';
import Store from 'electron-store';

// Initialize electron store for settings
const store = new Store();

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let messageService: IMessageService | null = null;

// Security: Enable sandbox for all renderers
app.enableSandbox();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    },
    titleBarStyle: 'hiddenInset',
    icon: join(__dirname, '../../assets/icon.png')
  });

  // Load the UI
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const icon = nativeImage.createFromPath(join(__dirname, '../../assets/tray-icon.png'));
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show AppMeee',
      click: () => mainWindow?.show()
    },
    {
      label: 'Settings',
      click: () => {
        mainWindow?.show();
        mainWindow?.webContents.send('navigate', '/settings');
      }
    },
    { type: 'separator' },
    {
      label: 'Sync Status',
      enabled: false
    },
    {
      label: messageService?.isConnected() ? '✓ Connected' : '✗ Disconnected',
      enabled: false
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit()
    }
  ]);

  tray.setToolTip('AppMeee Desktop');
  tray.setContextMenu(contextMenu);
}

// IPC Handlers for secure communication
ipcMain.handle('get-permissions', async () => {
  return messageService?.checkPermissions();
});

ipcMain.handle('get-recent-messages', async (_, limit = 50) => {
  return messageService?.getRecentMessages(limit);
});

ipcMain.handle('send-message', async (_, { recipient, message }) => {
  return messageService?.sendMessage(recipient, message);
});

ipcMain.handle('get-settings', async () => {
  return store.store;
});

ipcMain.handle('update-settings', async (_, settings) => {
  Object.keys(settings).forEach(key => {
    store.set(key, settings[key]);
  });
  return true;
});

// App event handlers
app.whenReady().then(async () => {
  createWindow();
  createTray();

  // Initialize iMessage service
  messageService = new IMessageService();

  // Start the API server for real-time sync
  const apiPort = store.get('apiPort', 3456) as number;
  const apiKey = store.get('apiKey', '') as string;

  createAPIServer({
    port: apiPort,
    apiKey,
    messageService,
    onConnection: (clientId) => {
      console.log(`Client connected: ${clientId}`);
      mainWindow?.webContents.send('client-connected', clientId);
    },
    onDisconnection: (clientId) => {
      console.log(`Client disconnected: ${clientId}`);
      mainWindow?.webContents.send('client-disconnected', clientId);
    }
  });

  // Start message sync service
  startMessageSync({
    messageService,
    onNewMessage: (message) => {
      // Send to all connected clients via WebSocket
      mainWindow?.webContents.send('new-message', message);
    },
    interval: 5000 // Check every 5 seconds
  });

  // Set dock icon (macOS)
  if (process.platform === 'darwin') {
    app.dock.setIcon(join(__dirname, '../../assets/icon.png'));
  }
});

app.on('window-all-closed', () => {
  // On macOS, keep app running in background
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Security: Prevent new window creation
app.on('web-contents-created', (_, contents) => {
  contents.on('new-window', (event) => {
    event.preventDefault();
  });
});