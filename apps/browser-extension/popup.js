// AppMeee Connector - Popup Script

document.addEventListener('DOMContentLoaded', async () => {
  const buttons = document.querySelectorAll('.server-btn');
  const statusEl = document.getElementById('status');

  // Get current URL and update UI
  chrome.runtime.sendMessage({ type: 'GET_APPMEEE_URL' }, (response) => {
    const currentUrl = response.url;

    buttons.forEach(btn => {
      btn.classList.remove('active');
      if (btn.dataset.url === currentUrl) {
        btn.classList.add('active');
      }
    });

    statusEl.textContent = `Connected to: ${currentUrl.replace('https://', '')}`;
  });

  // Handle button clicks
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;

      chrome.runtime.sendMessage({ type: 'SET_APPMEEE_URL', url }, () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        statusEl.textContent = `Connected to: ${url.replace('https://', '')}`;
      });
    });
  });
});
