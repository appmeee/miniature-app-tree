// AppMeee Connector - Popup Script
// Cross-browser compatible (Chrome, Firefox, Safari, Opera, Edge, Brave, Arc)

// Browser API compatibility - use 'browser' if available (Firefox), else 'chrome'
const api = typeof browser !== 'undefined' ? browser : chrome;

document.addEventListener('DOMContentLoaded', () => {
  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const serverUrl = document.getElementById('server-url');
  const slackButton = document.getElementById('platform-slack');
  const discordButton = document.getElementById('platform-discord');
  const linkedinButton = document.getElementById('platform-linkedin');
  const messengerButton = document.getElementById('platform-messenger');
  const instagramButton = document.getElementById('platform-instagram');

  // Platform URLs
  const SLACK_URL = 'https://app.slack.com/client';
  const DISCORD_URL = 'https://discord.com/channels/@me';
  const LINKEDIN_URL = 'https://www.linkedin.com/messaging/';
  const MESSENGER_URL = 'https://www.messenger.com/';
  const INSTAGRAM_URL = 'https://www.instagram.com/';

  // Get auto-detected URL from background script
  // Use Promise-based API for cross-browser compatibility
  (async () => {
    try {
      const response = await api.runtime.sendMessage({ type: 'GET_APPMEEE_URL' });
      const url = response?.url || 'https://appmeee.com';
      // Properly check if URL is local dev environment using URL parsing
      let isLocal = false;
      try {
        const parsedUrl = new URL(url);
        isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === 'local.appmeee.com';
      } catch {
        isLocal = false;
      }

      // Update server URL display (strip protocol)
      serverUrl.textContent = url.replace('https://', '').replace('http://', '');

      // Update status badge
      if (isLocal) {
        statusBadge.className = 'status-badge local';
        statusText.textContent = 'Development';
      } else {
        statusBadge.className = 'status-badge online';
        statusText.textContent = 'Production';
      }
    } catch (err) {
      console.error('[AppMeee Extension] Failed to get URL:', err);
      serverUrl.textContent = 'appmeee.com';
    }
  })();

  // Platform click handlers - open in new tab
  slackButton.addEventListener('click', () => {
    api.tabs.create({ url: SLACK_URL });
  });

  discordButton.addEventListener('click', () => {
    api.tabs.create({ url: DISCORD_URL });
  });

  linkedinButton.addEventListener('click', () => {
    api.tabs.create({ url: LINKEDIN_URL });
  });

  messengerButton.addEventListener('click', () => {
    api.tabs.create({ url: MESSENGER_URL });
  });

  instagramButton.addEventListener('click', () => {
    api.tabs.create({ url: INSTAGRAM_URL });
  });
});
