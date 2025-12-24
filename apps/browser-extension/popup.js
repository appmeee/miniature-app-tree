// AppMeee Connector - Popup Script

document.addEventListener('DOMContentLoaded', () => {
  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const serverUrl = document.getElementById('server-url');
  const slackButton = document.getElementById('platform-slack');
  const discordButton = document.getElementById('platform-discord');

  // Platform URLs
  const SLACK_URL = 'https://app.slack.com/client';
  const DISCORD_URL = 'https://discord.com/channels/@me';

  // Get auto-detected URL from background script
  chrome.runtime.sendMessage({ type: 'GET_APPMEEE_URL' }, (response) => {
    const url = response?.url || 'https://appmeee.com';
    const isLocal = url.includes('localhost') || url.includes('local.appmeee.com');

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
  });

  // Platform click handlers - open in new tab
  slackButton.addEventListener('click', () => {
    chrome.tabs.create({ url: SLACK_URL });
  });

  discordButton.addEventListener('click', () => {
    chrome.tabs.create({ url: DISCORD_URL });
  });
});
