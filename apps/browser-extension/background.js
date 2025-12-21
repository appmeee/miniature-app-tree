// AppMeee Connector - Background Service Worker

// Pending credentials storage (in memory, cleared when extension restarts)
let pendingCredentials = {
  slack: null,
  discord: null
};

// Find and message the AppMeee tab
async function notifyAppMeeeTab(platform, credentials) {
  // Find any existing AppMeee tab (auto-detect local vs production)
  const appmeeeTab = await findAppMeeeTab();

  if (appmeeeTab) {
    // Send message to the existing tab via content script
    try {
      await chrome.tabs.sendMessage(appmeeeTab.id, {
        type: 'APPMEEE_CREDENTIALS',
        platform,
        credentials
      });
      // Focus the AppMeee tab
      await chrome.tabs.update(appmeeeTab.id, { active: true });
      await chrome.windows.update(appmeeeTab.windowId, { focused: true });
      return { success: true, method: 'message' };
    } catch (err) {
      console.error('[AppMeee] Failed to message tab:', err);
      // Tab might not have content script, fall back to URL param
      // Extract base URL from the tab's URL
      const tabBaseUrl = new URL(appmeeeTab.url).origin;
      await chrome.tabs.update(appmeeeTab.id, {
        url: tabBaseUrl + '/en/app?connect=' + platform,
        active: true
      });
      await chrome.windows.update(appmeeeTab.windowId, { focused: true });
      return { success: true, method: 'redirect' };
    }
  } else {
    // No existing tab, create one using auto-detected URL
    const baseUrl = await getAppMeeeUrl();
    await chrome.tabs.create({ url: baseUrl + '/en/app?connect=' + platform });
    return { success: true, method: 'new_tab' };
  }
}

// Known AppMeee URLs (production first, then local)
const APPMEEE_URLS = [
  'https://appmeee.com',
  'https://www.appmeee.com',
  'https://localhost:3000',
  'http://localhost:3000'
];

// Auto-detect AppMeee URL by finding an open tab
async function getAppMeeeUrl() {
  // First, check if there's already an open AppMeee tab
  const tabs = await chrome.tabs.query({});

  for (const url of APPMEEE_URLS) {
    const found = tabs.find(tab => tab.url && tab.url.startsWith(url));
    if (found) {
      // Normalize to https for production
      if (url.includes('appmeee.com')) {
        return 'https://appmeee.com';
      }
      return url;
    }
  }

  // No tab found, default to production
  return 'https://appmeee.com';
}

// Find any AppMeee tab across all known URLs
async function findAppMeeeTab() {
  const tabs = await chrome.tabs.query({});

  for (const url of APPMEEE_URLS) {
    const found = tabs.find(tab => tab.url && tab.url.startsWith(url));
    if (found) return found;
  }

  return null;
}

// Get Slack cookie via chrome.cookies API
async function getSlackCookie() {
  const cookies = await chrome.cookies.getAll({ domain: '.slack.com', name: 'd' });
  if (cookies.length > 0) return cookies[0].value;

  const cookies2 = await chrome.cookies.getAll({ domain: 'slack.com', name: 'd' });
  return cookies2.length > 0 ? cookies2[0].value : null;
}

// Get Discord token cookie
async function getDiscordToken() {
  const cookies = await chrome.cookies.getAll({ domain: '.discord.com', name: 'token' });
  if (cookies.length > 0) return cookies[0].value;

  const cookies2 = await chrome.cookies.getAll({ domain: 'discord.com', name: 'token' });
  return cookies2.length > 0 ? cookies2[0].value : null;
}

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Get auto-detected URL (for popup display)
  if (message.type === 'GET_APPMEEE_URL') {
    getAppMeeeUrl().then(url => sendResponse({ url }));
    return true;
  }

  // Slack connection from content script (legacy - just store)
  if (message.type === 'CONNECT_SLACK') {
    (async () => {
      const cookie = await getSlackCookie();
      if (!cookie) {
        sendResponse({ success: false, error: 'Could not find Slack session cookie' });
        return;
      }

      const token = message.token;
      if (!token) {
        sendResponse({ success: false, error: 'Could not find Slack token' });
        return;
      }

      // Store credentials for AppMeee to retrieve
      pendingCredentials.slack = { token, cookie, timestamp: Date.now() };
      sendResponse({ success: true });
    })();
    return true;
  }

  // Slack connection AND notify AppMeee tab (new flow - no redirect)
  if (message.type === 'CONNECT_SLACK_AND_NOTIFY') {
    (async () => {
      const cookie = await getSlackCookie();
      if (!cookie) {
        sendResponse({ success: false, error: 'Could not find Slack session cookie' });
        return;
      }

      const token = message.token;
      if (!token) {
        sendResponse({ success: false, error: 'Could not find Slack token' });
        return;
      }

      const credentials = { token, cookie, timestamp: Date.now() };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.slack = credentials;

      // Notify the existing AppMeee tab
      const result = await notifyAppMeeeTab('slack', credentials);
      sendResponse({ success: true, method: result.method });
    })();
    return true;
  }

  // Discord connection from content script (legacy - just store)
  if (message.type === 'CONNECT_DISCORD') {
    (async () => {
      let token = await getDiscordToken();
      if (!token && message.token) token = message.token;

      if (!token) {
        sendResponse({ success: false, error: 'Could not find Discord token' });
        return;
      }

      pendingCredentials.discord = { token, timestamp: Date.now() };
      sendResponse({ success: true });
    })();
    return true;
  }

  // Discord connection AND notify AppMeee tab (new flow - no redirect)
  if (message.type === 'CONNECT_DISCORD_AND_NOTIFY') {
    (async () => {
      let token = await getDiscordToken();
      if (!token && message.token) token = message.token;

      if (!token) {
        sendResponse({ success: false, error: 'Could not find Discord token' });
        return;
      }

      const credentials = { token, timestamp: Date.now() };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.discord = credentials;

      // Notify the existing AppMeee tab
      const result = await notifyAppMeeeTab('discord', credentials);
      sendResponse({ success: true, method: result.method });
    })();
    return true;
  }
});

// Handle messages from AppMeee web pages (via externally_connectable)
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  console.log('[AppMeee Extension] External message from:', sender.origin, message);

  // Get pending Slack credentials
  if (message.type === 'GET_SLACK_CREDENTIALS') {
    if (pendingCredentials.slack) {
      const creds = pendingCredentials.slack;
      pendingCredentials.slack = null; // One-time use
      sendResponse({ success: true, ...creds });
    } else {
      sendResponse({ success: false, error: 'No pending Slack credentials' });
    }
    return true;
  }

  // Get pending Discord credentials
  if (message.type === 'GET_DISCORD_CREDENTIALS') {
    if (pendingCredentials.discord) {
      const creds = pendingCredentials.discord;
      pendingCredentials.discord = null; // One-time use
      sendResponse({ success: true, ...creds });
    } else {
      sendResponse({ success: false, error: 'No pending Discord credentials' });
    }
    return true;
  }

  // Check if extension is installed (for feature detection)
  if (message.type === 'PING') {
    sendResponse({ success: true, version: chrome.runtime.getManifest().version });
    return true;
  }
});

// Clean up old credentials periodically
setInterval(() => {
  const maxAge = 5 * 60 * 1000; // 5 minutes
  const now = Date.now();

  if (pendingCredentials.slack && now - pendingCredentials.slack.timestamp > maxAge) {
    pendingCredentials.slack = null;
  }
  if (pendingCredentials.discord && now - pendingCredentials.discord.timestamp > maxAge) {
    pendingCredentials.discord = null;
  }
}, 60000);
