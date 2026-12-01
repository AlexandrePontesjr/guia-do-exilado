'use strict';
/**
 * Ponte isolada entre o hook na página do Trade 2 e o Service Worker da extensão.
 */
(() => {
  const SOURCE = 'gde-trade2-page';
  window.addEventListener('message', (ev) => {
    if (ev.source !== window || ev.origin !== window.location.origin) return;
    const data = ev.data;
    if (!data || data.source !== SOURCE) return;
    if (data.type !== 'live-fetch' && data.type !== 'live-tab-state') return;
    try {
      chrome.runtime.sendMessage(data, () => void chrome.runtime.lastError);
    } catch {
      /* extensão recarregada */
    }
  });
})();
