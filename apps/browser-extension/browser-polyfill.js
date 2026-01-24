// Browser API Polyfill for Cross-Browser Extension Compatibility
// Works with Chrome, Firefox, Safari, Opera, Edge, Brave, Arc

(function() {
  'use strict';

  // If 'browser' namespace already exists (Firefox), use it
  // Otherwise, wrap 'chrome' namespace with Promise support
  if (typeof globalThis.browser === 'undefined') {
    // Chrome/Edge/Opera/Brave/Arc - wrap chrome APIs
    const chrome = globalThis.chrome;

    if (!chrome) {
      console.error('[Browser Polyfill] No browser extension API found');
      return;
    }

    // Helper to promisify callback-based APIs
    function promisify(fn, context) {
      return function(...args) {
        return new Promise((resolve, reject) => {
          fn.call(context, ...args, (result) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(result);
            }
          });
        });
      };
    }

    // Create browser namespace with null checks for each API
    // Not all APIs are available in all contexts (e.g., content scripts lack tabs API)
    const browser = {
      runtime: chrome.runtime ? {
        sendMessage: promisify(chrome.runtime.sendMessage, chrome.runtime),
        onMessage: chrome.runtime.onMessage,
        onMessageExternal: chrome.runtime.onMessageExternal,
        getManifest: () => chrome.runtime.getManifest(),
        lastError: chrome.runtime.lastError,
        id: chrome.runtime.id,
      } : undefined,
      tabs: chrome.tabs ? {
        query: promisify(chrome.tabs.query, chrome.tabs),
        sendMessage: promisify(chrome.tabs.sendMessage, chrome.tabs),
        update: promisify(chrome.tabs.update, chrome.tabs),
        create: promisify(chrome.tabs.create, chrome.tabs),
        remove: promisify(chrome.tabs.remove, chrome.tabs),
      } : undefined,
      windows: chrome.windows ? {
        update: promisify(chrome.windows.update, chrome.windows),
      } : undefined,
      cookies: chrome.cookies ? {
        getAll: promisify(chrome.cookies.getAll, chrome.cookies),
      } : undefined,
      scripting: chrome.scripting ? {
        executeScript: promisify(chrome.scripting.executeScript, chrome.scripting),
      } : undefined,
      storage: chrome.storage ? {
        local: {
          get: promisify(chrome.storage.local.get, chrome.storage.local),
          set: promisify(chrome.storage.local.set, chrome.storage.local),
          remove: promisify(chrome.storage.local.remove, chrome.storage.local),
        },
        sync: chrome.storage.sync ? {
          get: promisify(chrome.storage.sync.get, chrome.storage.sync),
          set: promisify(chrome.storage.sync.set, chrome.storage.sync),
          remove: promisify(chrome.storage.sync.remove, chrome.storage.sync),
        } : undefined,
      } : undefined,
    };

    globalThis.browser = browser;
  }

  // Ensure chrome namespace also exists (for compatibility)
  if (typeof globalThis.chrome === 'undefined' && typeof globalThis.browser !== 'undefined') {
    globalThis.chrome = globalThis.browser;
  }
})();
