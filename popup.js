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

  let activeTabId = null;
  let pollTimer = null;
  let currentResult = null;

  function isMapsUrl(url = '') {
    return /^https:\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps/i.test(url);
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
      btnStart.disabled = false;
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

  btnSendWp.addEventListener('click', async () => {
    if (!currentResult) return;
    try {
      const tabs = await chrome.tabs.query({});
      const wpTab = tabs.find((t) => t.url && t.url.includes('page=captain-social-review'));
      if (!wpTab) {
        showFeedback('No Captain Social Review tab found. Copy JSON and paste it in your WordPress tab.', true);
        return;
      }

      const payloadJson = JSON.stringify(currentResult);
      await chrome.scripting.executeScript({
        target: { tabId: wpTab.id },
        func: (jsonStr) => {
          // Ensure Link Scraper card is selected if visible
          const cards = Array.from(document.querySelectorAll('.captsrw-google-mode-card'));
          const scraperCard = cards.find((c) => c.textContent.includes('Link Scraper'));
          if (scraperCard && !scraperCard.classList.contains('captsrw-google-mode-card--active')) {
            scraperCard.click();
          }

          setTimeout(() => {
            const switchBtn = document.querySelector('.captsrw-scraper-switch-link');
            if (switchBtn && !document.getElementById('captsrw-scraper-paste-input')) {
              switchBtn.click();
            }

            setTimeout(() => {
              const textarea = document.getElementById('captsrw-scraper-paste-input');
              if (!textarea) return;
              const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
              setter.call(textarea, jsonStr);
              textarea.dispatchEvent(new Event('input', { bubbles: true }));
              textarea.dispatchEvent(new Event('change', { bubbles: true }));
              textarea.scrollIntoView({ behavior: 'smooth', block: 'center' });

              setTimeout(() => {
                const importBtn = document.querySelector('.captsrw-scraper-submit-btn');
                if (importBtn && !importBtn.disabled) {
                  importBtn.click();
                }
              }, 180);
            }, 120);
          }, 100);
        },
        args: [payloadJson]
      });

      await chrome.tabs.update(wpTab.id, { active: true });
      if (wpTab.windowId) {
        await chrome.windows.update(wpTab.windowId, { focused: true });
      }
      window.close();
    } catch (err) {
      showFeedback('Could not auto-fill WordPress tab: ' + err.message, true);
    }
  });

  init();
})();
