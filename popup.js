(() => {
  const viewNotMaps = document.getElementById('view-not-maps');
  const viewMaps = document.getElementById('view-maps');
  const btnOpenMaps = document.getElementById('btn-open-maps');
  const maxSelect = document.getElementById('max-reviews');
  const btnStart = document.getElementById('btn-start');
  const btnStop = document.getElementById('btn-stop');
  const progressBox = document.getElementById('progress-box');
  const statusText = document.getElementById('status-text');
  const countBadge = document.getElementById('count-badge');
  const progressFill = document.getElementById('progress-fill');
  const errorBox = document.getElementById('error-box');
  const resultCard = document.getElementById('result-card');
  const resBusiness = document.getElementById('res-business');
  const resAddress = document.getElementById('res-address');
  const resCount = document.getElementById('res-count');
  const resPreview = document.getElementById('res-preview');
  const btnSendWp = document.getElementById('btn-send-wp');
  const btnCopy = document.getElementById('btn-copy');
  const btnDownload = document.getElementById('btn-download');
  const sendFeedback = document.getElementById('send-feedback');
  const placeWarning = document.getElementById('place-warning');

  let activeTabId = null;
  let pollTimer = null;
  let currentResult = null;
  let canExtractOnCurrentPage = true;

  function isMapsUrl(url = '') {
    return /^https:\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps/i.test(url);
  }

  function isSearchListUrl(url = '') {
    return /^https:\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps\/search\b/i.test(url);
  }

  function isBusinessPageUrl(url = '') {
    return (
      /^https:\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps\/place\b/i.test(url) ||
      /[?&]cid=\d+/i.test(url)
    );
  }

  function showPlaceWarning(msg) {
    if (!msg) {
      placeWarning.classList.add('hidden');
      placeWarning.textContent = '';
      return;
    }
    placeWarning.textContent = msg;
    placeWarning.classList.remove('hidden');
  }

  function showError(msg) {
    if (!msg) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
      return;
    }
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function showFeedback(msg, isErr = false) {
    sendFeedback.textContent = msg;
    sendFeedback.style.color = isErr ? '#b91c1c' : '#15803d';
    sendFeedback.style.background = isErr ? '#fef2f2' : '#f0fdf4';
    sendFeedback.style.borderColor = isErr ? '#fecaca' : '#bbf7d0';
    sendFeedback.classList.remove('hidden');
  }

  function renderResult(result) {
    currentResult = result;
    resultCard.classList.remove('hidden');
    resBusiness.textContent = result.business_name || 'Google Business';
    resAddress.textContent = result.address || '';
    resCount.textContent = `${result.reviews.length} reviews`;

    resPreview.innerHTML = '';
    result.reviews.slice(0, 4).forEach((rev) => {
      const item = document.createElement('div');
      item.className = 'preview-item';

      const head = document.createElement('div');
      head.className = 'preview-item-head';
      const author = document.createElement('span');
      author.textContent = rev.name;
      const stars = document.createElement('span');
      stars.className = 'preview-item-stars';
      stars.textContent = '★'.repeat(rev.rating || 5);
      head.appendChild(author);
      head.appendChild(stars);

      const txt = document.createElement('div');
      txt.className = 'preview-item-text';
      txt.textContent = rev.text || '(Rating only)';

      item.appendChild(head);
      item.appendChild(txt);
      resPreview.appendChild(item);
    });
  }

  function applyState(state) {
    if (!state) return;

    if (state.running) {
      btnStart.disabled = true;
      btnStop.classList.remove('hidden');
      progressBox.classList.remove('hidden');
      resultCard.classList.add('hidden');
      showError('');
      statusText.textContent = state.statusText || 'Extracting…';
      countBadge.textContent = `${state.count || 0}`;
      const pct = Math.min(100, Math.round(((state.count || 0) / (state.target || 100)) * 100));
      progressFill.style.width = `${Math.max(8, pct)}%`;
    } else {
      btnStart.disabled = !canExtractOnCurrentPage;
      btnStop.classList.add('hidden');
      if (state.done) {
        progressBox.classList.remove('hidden');
        statusText.textContent = state.statusText || 'Completed';
        countBadge.textContent = `${state.count || 0}`;
        progressFill.style.width = '100%';
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        if (state.error) {
          showError(state.error);
        } else if (state.result && Array.isArray(state.result.reviews)) {
          showError('');
          renderResult(state.result);
        }
      }
    }
  }

  async function ensureInjected() {
    await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      files: ['content/extractor.js']
    });
  }

  async function readRemoteState() {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: () => (window.__captsrwGetState ? window.__captsrwGetState() : null)
    });
    return result;
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      try {
        const state = await readRemoteState();
        applyState(state);
      } catch (e) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    }, 450);
  }

  async function checkBusinessPanelPresent() {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: () => Boolean(
        document.querySelector('h1.DUwDvf, button[role="tab"][aria-label^="Reviews"], div.jftiEf[data-review-id]')
      )
    });
    return Boolean(result);
  }

  async function init() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !isMapsUrl(tab.url)) {
      viewNotMaps.classList.remove('hidden');
      return;
    }

    activeTabId = tab.id;
    viewMaps.classList.remove('hidden');

    try {
      await ensureInjected();
      const hasBusinessPanel = await checkBusinessPanelPresent();
      if (isSearchListUrl(tab.url)) {
        showPlaceWarning(
          'You are on a Google Maps search list. Open a specific business page before extracting reviews.'
        );
        canExtractOnCurrentPage = hasBusinessPanel;
        btnStart.disabled = !canExtractOnCurrentPage;
      } else if (!isBusinessPageUrl(tab.url)) {
        showPlaceWarning(
          'Open a specific Google Maps business page (not the home map or search list) to extract reviews.'
        );
        canExtractOnCurrentPage = hasBusinessPanel;
        btnStart.disabled = !canExtractOnCurrentPage;
      } else {
        showPlaceWarning('');
        canExtractOnCurrentPage = true;
        btnStart.disabled = false;
      }

      const state = await readRemoteState();
      if (state && (state.running || state.done)) {
        applyState(state);
        if (state.running) startPolling();
      }
    } catch (err) {
      showError('Please refresh the Google Maps page and try again.');
    }
  }

  btnOpenMaps.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://www.google.com/maps' });
  });

  btnStart.addEventListener('click', async () => {
    if (!activeTabId) return;
    showError('');
    sendFeedback.classList.add('hidden');
    const limit = parseInt(maxSelect.value, 10) || 100;

    try {
      await ensureInjected();
      await chrome.scripting.executeScript({
        target: { tabId: activeTabId },
        func: (max) => {
          if (window.__captsrwStartExtract) {
            window.__captsrwStartExtract(max);
          }
        },
        args: [limit]
      });
      startPolling();
      const st = await readRemoteState();
      applyState(st);
    } catch (err) {
      showError(err.message || 'Could not start extraction on this tab.');
    }
  });

  btnStop.addEventListener('click', async () => {
    if (!activeTabId) return;
    await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: () => {
        if (window.__captsrwStopExtract) window.__captsrwStopExtract();
      }
    });
  });

  btnCopy.addEventListener('click', async () => {
    if (!currentResult) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(currentResult, null, 2));
      const old = btnCopy.textContent;
      btnCopy.textContent = '✓ Copied!';
      showFeedback('Copied! Paste inside WordPress -> Paste review data (JSON) and click Import Reviews.');
      setTimeout(() => { btnCopy.textContent = old; }, 2000);
    } catch (e) {
      showError('Clipboard permission denied. Use Download .json instead.');
    }
  });

  btnDownload.addEventListener('click', () => {
    if (!currentResult) return;
    const slug = (currentResult.business_name || 'google-reviews')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'google-reviews';
    const blob = new Blob([JSON.stringify(currentResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-reviews.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function findWordPressTab(tabs) {
    return (
      tabs.find((t) => t.active && t.url && t.url.includes('page=captain-social-review')) ||
      tabs.find((t) => t.url && t.url.includes('page=captain-social-review'))
    );
  }

  btnSendWp.addEventListener('click', async () => {
    if (!currentResult) return;
    try {
      let tabs = await chrome.tabs.query({});
      let wpTab = findWordPressTab(tabs);

      // Without the broad "tabs" permission, non-Google tab URLs are hidden until
      // optional_host_permissions are granted by the user.
      if (!wpTab && tabs.some((t) => !t.url)) {
        const hasOptionalAccess = await chrome.permissions.contains({
          origins: ['https://*/*', 'http://*/*']
        });
        if (!hasOptionalAccess) {
          const granted = await chrome.permissions.request({
            origins: ['https://*/*', 'http://*/*']
          });
          if (!granted) {
            showFeedback(
              'Permission is needed to access your WordPress tab. You can still use Copy JSON below.',
              true
            );
            return;
          }
          tabs = await chrome.tabs.query({});
          wpTab = findWordPressTab(tabs);
        }
      }

      if (!wpTab) {
        showFeedback('Open your WordPress dashboard first.', true);
        return;
      }

      const [{ result: importStatus }] = await chrome.scripting.executeScript({
        target: { tabId: wpTab.id },
        world: 'MAIN',
        func: (json) => {
          if (!window.captsrw_data || !window.captsrw_data.captsrwpro_active) {
            return { ok: false, reason: 'pro_required' };
          }
          window.dispatchEvent(new CustomEvent('captsrw-import-reviews', { detail: { json } }));
          return { ok: true };
        },
        args: [JSON.stringify(currentResult)]
      });

      if (importStatus && !importStatus.ok && importStatus.reason === 'pro_required') {
        showFeedback('Google Maps import needs Captain Social Review Pro.', true);
        return;
      }

      await chrome.tabs.update(wpTab.id, { active: true });
      if (wpTab.windowId) {
        await chrome.windows.update(wpTab.windowId, { focused: true });
      }
      window.close();
    } catch (err) {
      showFeedback('Could not send reviews to your WordPress tab: ' + err.message, true);
    }
  });

  init();
})();
