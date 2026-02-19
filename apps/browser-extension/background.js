// AppMeee Connector - Background Service Worker
// Cross-browser compatible (Chrome, Firefox, Safari, Opera, Edge, Brave, Arc)

// Browser API compatibility - use 'browser' if available (Firefox), else 'chrome'
const api = typeof browser !== 'undefined' ? browser : chrome;

// Pending credentials storage (in memory, cleared when extension restarts)
let pendingCredentials = {
  slack: null,
  discord: null,
  linkedin: null,
  messenger: null,
  instagram: null
};

// LinkedIn request headers storage (captured via webRequest API)
// These are required by mautrix-linkedin bridge for authentication
let linkedInHeaders = {
  cookie: null,        // Full Cookie header from request
  xLiTrack: null,      // X-LI-Track header
  xLiPageInstance: null, // X-LI-Page-Instance header
  timestamp: null
};

// Listen for LinkedIn API requests to capture required headers
// The mautrix-linkedin bridge needs: Cookie, X-LI-Track, X-LI-Page-Instance
api.webRequest.onSendHeaders.addListener(
  (details) => {
    // Only capture headers from main frame or XHR requests to LinkedIn API
    if (details.type !== 'main_frame' && details.type !== 'xmlhttprequest') return;

    const headers = details.requestHeaders || [];
    let cookie = null;
    let xLiTrack = null;
    let xLiPageInstance = null;

    for (const header of headers) {
      const name = header.name.toLowerCase();
      if (name === 'cookie') {
        cookie = header.value;
      } else if (name === 'x-li-track') {
        xLiTrack = header.value;
      } else if (name === 'x-li-page-instance') {
        xLiPageInstance = header.value;
      }
    }

    // Only update if we captured meaningful data (at least cookie with li_at)
    if (cookie && cookie.includes('li_at=')) {
      linkedInHeaders = {
        cookie: cookie,
        xLiTrack: xLiTrack,
        xLiPageInstance: xLiPageInstance,
        timestamp: Date.now()
      };
      console.log('[AppMeee] Captured LinkedIn headers:', {
        hasCookie: !!cookie,
        hasXLiTrack: !!xLiTrack,
        hasXLiPageInstance: !!xLiPageInstance
      });
    }
  },
  { urls: ['https://*.linkedin.com/*'] },
  ['requestHeaders', 'extraHeaders']
);

// Security: Generate cryptographically random nonce for credential retrieval
function generateNonce() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Security: Validate that the sender is from a legitimate AppMeee page
function isValidAppMeeeSender(sender) {
  if (!sender.url) return false;

  try {
    const url = new URL(sender.url);
    const validHosts = ['appmeee.com', 'www.appmeee.com', 'local.appmeee.com', 'localhost'];
    const validPaths = ['/app', '/en/app', '/es/app', '/fr/app', '/de/app'];

    // Check host
    if (!validHosts.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) {
      console.warn('[AppMeee] Rejected request from invalid host:', url.hostname);
      return false;
    }

    // Check path - must be on the app page, not arbitrary pages
    if (!validPaths.some(path => url.pathname.startsWith(path))) {
      console.warn('[AppMeee] Rejected request from invalid path:', url.pathname);
      return false;
    }

    return true;
  } catch (e) {
    console.error('[AppMeee] Failed to validate sender URL:', e);
    return false;
  }
}

// Find and message the AppMeee tab
async function notifyAppMeeeTab(platform, credentials) {
  // Find any existing AppMeee tab (auto-detect local vs production)
  const appmeeeTab = await findAppMeeeTab();

  if (appmeeeTab) {
    // Try to send message to the existing tab via content script
    try {
      await api.tabs.sendMessage(appmeeeTab.id, {
        type: 'APPMEEE_CREDENTIALS',
        platform,
        credentials
      });
      // Focus the AppMeee tab
      await api.tabs.update(appmeeeTab.id, { active: true });
      await api.windows.update(appmeeeTab.windowId, { focused: true });
      return { success: true, method: 'message' };
    } catch (err) {
      console.log('[AppMeee] Content script not ready, injecting...');
      // Content script not loaded, inject it programmatically
      try {
        await api.scripting.executeScript({
          target: { tabId: appmeeeTab.id },
          files: ['content-appmeee.js']
        });
        // Wait briefly for script to initialize
        await new Promise(resolve => setTimeout(resolve, 100));
        // Try sending message again
        await api.tabs.sendMessage(appmeeeTab.id, {
          type: 'APPMEEE_CREDENTIALS',
          platform,
          credentials
        });
        await api.tabs.update(appmeeeTab.id, { active: true });
        await api.windows.update(appmeeeTab.windowId, { focused: true });
        return { success: true, method: 'injected' };
      } catch (injectErr) {
        console.warn('[AppMeee] Script injection failed, using redirect:', injectErr);
        // Fall back to URL fragment redirect
        const tabBaseUrl = new URL(appmeeeTab.url).origin;
        const redirectUrl = `${tabBaseUrl}/en/app#connect=${platform}${credentials.nonce ? '&nonce=' + credentials.nonce : ''}`;
        await api.tabs.update(appmeeeTab.id, {
          url: redirectUrl,
          active: true
        });
        await api.windows.update(appmeeeTab.windowId, { focused: true });
        return { success: true, method: 'redirect' };
      }
    }
  } else {
    // No existing tab, create one using auto-detected URL
    // SECURITY: Use fragment for nonce delivery
    const baseUrl = await getAppMeeeUrl();
    const redirectUrl = `${baseUrl}/en/app#connect=${platform}${credentials.nonce ? '&nonce=' + credentials.nonce : ''}`;
    await api.tabs.create({ url: redirectUrl });
    return { success: true, method: 'new_tab' };
  }
}

// Known AppMeee URLs (production first, then local)
const APPMEEE_URLS = [
  'https://appmeee.com',
  'https://www.appmeee.com',
  'https://local.appmeee.com:3000',
  'https://localhost:3000',
  'http://localhost:3000'
];

// Helper to check if a URL is from an allowed AppMeee domain
function isAppMeeeUrl(urlStr) {
  try {
    const url = new URL(urlStr);
    const validHosts = ['appmeee.com', 'www.appmeee.com', 'local.appmeee.com', 'localhost'];
    return validHosts.some(host => url.hostname === host);
  } catch {
    return false;
  }
}

// Auto-detect AppMeee URL by finding an open tab
async function getAppMeeeUrl() {
  // First, check if there's already an open AppMeee tab
  const tabs = await api.tabs.query({});

  for (const tab of tabs) {
    if (!tab.url || !isAppMeeeUrl(tab.url)) continue;

    try {
      const tabUrl = new URL(tab.url);
      // Return the origin (preserves local.appmeee.com:3000)
      // For production domains, normalize to https://appmeee.com
      if (tabUrl.hostname === 'local.appmeee.com' || tabUrl.hostname === 'localhost') {
        return tabUrl.origin; // Keep local dev URL with port
      }
      // Normalize production to https://appmeee.com
      return 'https://appmeee.com';
    } catch {
      continue;
    }
  }

  // No tab found, default to production
  return 'https://appmeee.com';
}

// Find any AppMeee tab across all known URLs
async function findAppMeeeTab() {
  const tabs = await api.tabs.query({});

  // Find a tab with a valid AppMeee URL using proper URL parsing
  return tabs.find(tab => tab.url && isAppMeeeUrl(tab.url)) || null;
}

// Get Slack cookie via api.cookies API
async function getSlackCookie() {
  const cookies = await api.cookies.getAll({ domain: '.slack.com', name: 'd' });
  if (cookies.length > 0) return cookies[0].value;

  const cookies2 = await api.cookies.getAll({ domain: 'slack.com', name: 'd' });
  return cookies2.length > 0 ? cookies2[0].value : null;
}

// Get Discord token cookie
async function getDiscordToken() {
  const cookies = await api.cookies.getAll({ domain: '.discord.com', name: 'token' });
  if (cookies.length > 0) return cookies[0].value;

  const cookies2 = await api.cookies.getAll({ domain: 'discord.com', name: 'token' });
  return cookies2.length > 0 ? cookies2[0].value : null;
}

// Get LinkedIn credentials - cookies AND headers required by mautrix-linkedin bridge
// The bridge needs: cookie_header, x_li_track, x_li_page_instance
async function getLinkedInCookies() {
  // Check if we have captured headers from webRequest (preferred method)
  // Headers must be recent (within last 10 minutes) to be valid
  const headerAge = linkedInHeaders.timestamp ? Date.now() - linkedInHeaders.timestamp : Infinity;
  const maxAge = 10 * 60 * 1000; // 10 minutes

  if (linkedInHeaders.cookie && headerAge < maxAge) {
    // Use captured headers - these are the full request headers the bridge needs
    console.log('[AppMeee] Using captured LinkedIn headers (age: ' + Math.round(headerAge/1000) + 's)');
    return {
      cookie_header: linkedInHeaders.cookie,
      x_li_track: linkedInHeaders.xLiTrack || '',
      x_li_page_instance: linkedInHeaders.xLiPageInstance || '',
      source: 'webRequest'
    };
  }

  // Fallback: Try to get cookies via cookies API
  // This won't have X-LI-Track and X-LI-Page-Instance headers
  console.log('[AppMeee] No recent headers captured, falling back to cookies API');

  let liAt = null;
  let jsessionId = null;

  // Get li_at cookie (authentication token)
  const liAtCookies = await api.cookies.getAll({ domain: '.linkedin.com', name: 'li_at' });
  if (liAtCookies.length > 0) {
    liAt = liAtCookies[0].value;
  } else {
    const liAtCookies2 = await api.cookies.getAll({ domain: 'linkedin.com', name: 'li_at' });
    if (liAtCookies2.length > 0) liAt = liAtCookies2[0].value;
  }

  // Get JSESSIONID cookie
  const jsessionCookies = await api.cookies.getAll({ domain: '.linkedin.com', name: 'JSESSIONID' });
  if (jsessionCookies.length > 0) {
    jsessionId = jsessionCookies[0].value;
  } else {
    const jsessionCookies2 = await api.cookies.getAll({ domain: 'linkedin.com', name: 'JSESSIONID' });
    if (jsessionCookies2.length > 0) jsessionId = jsessionCookies2[0].value;
  }

  if (!liAt || !jsessionId) {
    return null;
  }

  // Build cookie header string from individual cookies
  // Note: This fallback won't have X-LI-Track or X-LI-Page-Instance
  const jsessionValue = jsessionId.startsWith('"') ? jsessionId : `"${jsessionId}"`;
  return {
    cookie_header: `li_at=${liAt}; JSESSIONID=${jsessionValue}`,
    x_li_track: '',
    x_li_page_instance: '',
    source: 'cookiesAPI'
  };
}

// Get Facebook/Messenger cookies required by mautrix-meta bridge
// Bridge needs: c_user, xs, datr, sb (from facebook.com domain)
async function getMessengerCookies() {
  const cookieNames = ['c_user', 'xs', 'datr', 'sb'];
  const cookies = {};

  for (const name of cookieNames) {
    // Try .facebook.com first, then facebook.com
    let found = await api.cookies.getAll({ domain: '.facebook.com', name });
    if (found.length === 0) {
      found = await api.cookies.getAll({ domain: 'facebook.com', name });
    }
    if (found.length > 0) {
      cookies[name] = found[0].value;
    }
  }

  // c_user and xs are required for authentication
  if (!cookies.c_user || !cookies.xs) {
    return null;
  }

  return {
    c_user: cookies.c_user,
    xs: cookies.xs,
    datr: cookies.datr || '',
    sb: cookies.sb || '',
    source: 'cookiesAPI'
  };
}

// Get Instagram cookies required by mautrix-meta bridge
// Bridge needs: sessionid, csrftoken, mid, ig_did, ds_user_id
async function getInstagramCookies() {
  const cookieNames = ['sessionid', 'csrftoken', 'mid', 'ig_did', 'ds_user_id'];
  const cookies = {};

  for (const name of cookieNames) {
    // Try .instagram.com first, then instagram.com
    let found = await api.cookies.getAll({ domain: '.instagram.com', name });
    if (found.length === 0) {
      found = await api.cookies.getAll({ domain: 'instagram.com', name });
    }
    if (found.length > 0) {
      cookies[name] = found[0].value;
    }
  }

  // sessionid is required for authentication
  if (!cookies.sessionid) {
    return null;
  }

  return {
    sessionid: cookies.sessionid,
    csrftoken: cookies.csrftoken || '',
    mid: cookies.mid || '',
    ig_did: cookies.ig_did || '',
    ds_user_id: cookies.ds_user_id || '',
    source: 'cookiesAPI'
  };
}

// Handle messages from content scripts
api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Close the sender's tab (called after successful credential send)
  if (message.type === 'CLOSE_TAB') {
    if (sender.tab?.id) {
      api.tabs.remove(sender.tab.id);
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'No tab to close' });
    }
    return true;
  }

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

      // Generate a nonce for secure credential retrieval
      const nonce = generateNonce();
      const credentials = { token, cookie, timestamp: Date.now(), nonce };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.slack = credentials;

      // Notify the existing AppMeee tab (include nonce for verification)
      const result = await notifyAppMeeeTab('slack', { ...credentials, nonce });
      sendResponse({ success: true, method: result.method, nonce });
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

      // Generate a nonce for secure credential retrieval
      const nonce = generateNonce();
      const credentials = { token, timestamp: Date.now(), nonce };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.discord = credentials;

      // Notify the existing AppMeee tab (include nonce for verification)
      const result = await notifyAppMeeeTab('discord', { ...credentials, nonce });
      sendResponse({ success: true, method: result.method, nonce });
    })();
    return true;
  }

  // LinkedIn connection AND notify AppMeee tab
  if (message.type === 'CONNECT_LINKEDIN_AND_NOTIFY') {
    (async () => {
      const cookies = await getLinkedInCookies();

      if (!cookies) {
        sendResponse({ success: false, error: 'Could not find LinkedIn cookies. Make sure you are logged in.' });
        return;
      }

      // Generate a nonce for secure credential retrieval
      const nonce = generateNonce();
      const credentials = { ...cookies, timestamp: Date.now(), nonce };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.linkedin = credentials;

      // Notify the existing AppMeee tab (include nonce for verification)
      const result = await notifyAppMeeeTab('linkedin', { ...credentials, nonce });
      sendResponse({ success: true, method: result.method, nonce });
    })();
    return true;
  }

  // Facebook Messenger connection AND notify AppMeee tab
  if (message.type === 'CONNECT_MESSENGER_AND_NOTIFY') {
    (async () => {
      const cookies = await getMessengerCookies();

      if (!cookies) {
        sendResponse({ success: false, error: 'Could not find Facebook cookies. Make sure you are logged in to Facebook/Messenger.' });
        return;
      }

      // Generate a nonce for secure credential retrieval
      const nonce = generateNonce();
      const credentials = { ...cookies, timestamp: Date.now(), nonce };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.messenger = credentials;

      // Notify the existing AppMeee tab (include nonce for verification)
      const result = await notifyAppMeeeTab('messenger', { ...credentials, nonce });
      sendResponse({ success: true, method: result.method, nonce });
    })();
    return true;
  }

  // Instagram connection AND notify AppMeee tab
  if (message.type === 'CONNECT_INSTAGRAM_AND_NOTIFY') {
    (async () => {
      const cookies = await getInstagramCookies();

      if (!cookies) {
        sendResponse({ success: false, error: 'Could not find Instagram cookies. Make sure you are logged in to Instagram.' });
        return;
      }

      // Generate a nonce for secure credential retrieval
      const nonce = generateNonce();
      const credentials = { ...cookies, timestamp: Date.now(), nonce };

      // Store credentials (fallback if direct message fails)
      pendingCredentials.instagram = credentials;

      // Notify the existing AppMeee tab (include nonce for verification)
      const result = await notifyAppMeeeTab('instagram', { ...credentials, nonce });
      sendResponse({ success: true, method: result.method, nonce });
    })();
    return true;
  }
});

// Handle messages from AppMeee web pages (via externally_connectable)
api.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  console.log('[AppMeee Extension] External message from:', sender.origin, message);

  // Security: Validate sender for all credential operations
  if (!isValidAppMeeeSender(sender)) {
    console.warn('[AppMeee Extension] Rejected external message from invalid sender');
    sendResponse({ success: false, error: 'Invalid sender' });
    return true;
  }

  // Get pending Slack credentials (requires nonce verification)
  if (message.type === 'GET_SLACK_CREDENTIALS') {
    if (!pendingCredentials.slack) {
      sendResponse({ success: false, error: 'No pending Slack credentials' });
      return true;
    }

    // Security: Verify nonce matches to prevent replay attacks
    if (!message.nonce || message.nonce !== pendingCredentials.slack.nonce) {
      console.warn('[AppMeee Extension] Slack credential request rejected: nonce mismatch');
      sendResponse({ success: false, error: 'Invalid nonce' });
      return true;
    }

    const creds = pendingCredentials.slack;
    pendingCredentials.slack = null; // One-time use
    // Don't return the nonce in the response
    const { nonce: _, ...safeCreds } = creds;
    sendResponse({ success: true, ...safeCreds });
    return true;
  }

  // Get pending Discord credentials (requires nonce verification)
  if (message.type === 'GET_DISCORD_CREDENTIALS') {
    if (!pendingCredentials.discord) {
      sendResponse({ success: false, error: 'No pending Discord credentials' });
      return true;
    }

    // Security: Verify nonce matches to prevent replay attacks
    if (!message.nonce || message.nonce !== pendingCredentials.discord.nonce) {
      console.warn('[AppMeee Extension] Discord credential request rejected: nonce mismatch');
      sendResponse({ success: false, error: 'Invalid nonce' });
      return true;
    }

    const creds = pendingCredentials.discord;
    pendingCredentials.discord = null; // One-time use
    // Don't return the nonce in the response
    const { nonce: _, ...safeCreds } = creds;
    sendResponse({ success: true, ...safeCreds });
    return true;
  }

  // Get pending LinkedIn credentials (requires nonce verification)
  if (message.type === 'GET_LINKEDIN_CREDENTIALS') {
    if (!pendingCredentials.linkedin) {
      sendResponse({ success: false, error: 'No pending LinkedIn credentials' });
      return true;
    }

    // Security: Verify nonce matches to prevent replay attacks
    if (!message.nonce || message.nonce !== pendingCredentials.linkedin.nonce) {
      console.warn('[AppMeee Extension] LinkedIn credential request rejected: nonce mismatch');
      sendResponse({ success: false, error: 'Invalid nonce' });
      return true;
    }

    const creds = pendingCredentials.linkedin;
    pendingCredentials.linkedin = null; // One-time use
    // Don't return the nonce in the response
    const { nonce: _, ...safeCreds } = creds;
    sendResponse({ success: true, ...safeCreds });
    return true;
  }

  // Get pending Messenger credentials (requires nonce verification)
  if (message.type === 'GET_MESSENGER_CREDENTIALS') {
    if (!pendingCredentials.messenger) {
      sendResponse({ success: false, error: 'No pending Messenger credentials' });
      return true;
    }

    // Security: Verify nonce matches to prevent replay attacks
    if (!message.nonce || message.nonce !== pendingCredentials.messenger.nonce) {
      console.warn('[AppMeee Extension] Messenger credential request rejected: nonce mismatch');
      sendResponse({ success: false, error: 'Invalid nonce' });
      return true;
    }

    const creds = pendingCredentials.messenger;
    pendingCredentials.messenger = null; // One-time use
    // Don't return the nonce in the response
    const { nonce: _, ...safeCreds } = creds;
    sendResponse({ success: true, ...safeCreds });
    return true;
  }

  // Get pending Instagram credentials (requires nonce verification)
  if (message.type === 'GET_INSTAGRAM_CREDENTIALS') {
    if (!pendingCredentials.instagram) {
      sendResponse({ success: false, error: 'No pending Instagram credentials' });
      return true;
    }

    // Security: Verify nonce matches to prevent replay attacks
    if (!message.nonce || message.nonce !== pendingCredentials.instagram.nonce) {
      console.warn('[AppMeee Extension] Instagram credential request rejected: nonce mismatch');
      sendResponse({ success: false, error: 'Invalid nonce' });
      return true;
    }

    const creds = pendingCredentials.instagram;
    pendingCredentials.instagram = null; // One-time use
    // Don't return the nonce in the response
    const { nonce: _, ...safeCreds } = creds;
    sendResponse({ success: true, ...safeCreds });
    return true;
  }

  // Check if extension is installed (for feature detection) - PING is safe, no credentials
  if (message.type === 'PING') {
    sendResponse({ success: true, version: api.runtime.getManifest().version });
    return true;
  }
});

// Clean up old credentials periodically
setInterval(() => {
  const maxAge = 5 * 60 * 1000; // 5 minutes
  const now = Date.now();

  for (const platform of ['slack', 'discord', 'linkedin', 'messenger', 'instagram']) {
    if (pendingCredentials[platform] && now - pendingCredentials[platform].timestamp > maxAge) {
      pendingCredentials[platform] = null;
    }
  }
}, 60000);
