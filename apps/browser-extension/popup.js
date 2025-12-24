// AppMeee Connector - Popup Script

document.addEventListener('DOMContentLoaded', () => {
  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const serverUrl = document.getElementById('server-url');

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
});
