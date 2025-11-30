import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process
// to communicate with the main process
contextBridge.exposeInMainWorld('electronAPI', {
  // Permission checks
  getPermissions: () => ipcRenderer.invoke('get-permissions'),

  // Message operations
  getRecentMessages: (limit?: number) => ipcRenderer.invoke('get-recent-messages', limit),
  sendMessage: (recipient: string, message: string) =>
    ipcRenderer.invoke('send-message', { recipient, message }),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (settings: any) => ipcRenderer.invoke('update-settings', settings),

  // Event listeners
  onNewMessage: (callback: (message: any) => void) => {
    ipcRenderer.on('new-message', (_, message) => callback(message));
  },

  onClientConnected: (callback: (clientId: string) => void) => {
    ipcRenderer.on('client-connected', (_, clientId) => callback(clientId));
  },

  onClientDisconnected: (callback: (clientId: string) => void) => {
    ipcRenderer.on('client-disconnected', (_, clientId) => callback(clientId));
  },

  onNavigate: (callback: (route: string) => void) => {
    ipcRenderer.on('navigate', (_, route) => callback(route));
  },

  // Cleanup
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('new-message');
    ipcRenderer.removeAllListeners('client-connected');
    ipcRenderer.removeAllListeners('client-disconnected');
    ipcRenderer.removeAllListeners('navigate');
  }
});

// Type definitions for TypeScript
export interface ElectronAPI {
  getPermissions: () => Promise<{
    hasFullDiskAccess: boolean;
    hasAutomationPermission: boolean;
    hasContactsAccess: boolean;
  }>;
  getRecentMessages: (limit?: number) => Promise<any[]>;
  sendMessage: (recipient: string, message: string) => Promise<boolean>;
  getSettings: () => Promise<any>;
  updateSettings: (settings: any) => Promise<boolean>;
  onNewMessage: (callback: (message: any) => void) => void;
  onClientConnected: (callback: (clientId: string) => void) => void;
  onClientDisconnected: (callback: (clientId: string) => void) => void;
  onNavigate: (callback: (route: string) => void) => void;
  removeAllListeners: () => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}