'use strict';
/**
 * Hook passivo no contexto da página oficial (`world: "MAIN"`).
 * Observa apenas mensagens do Live Search (/api/trade2/live/ + /api/trade2/fetch/)
 * já recebidas pela própria aba aberta pelo jogador e envia ao Content Script.
 */
(() => {
  if (window.__gdeTradeHooked) return;
  window.__gdeTradeHooked = true;

  const SOURCE = 'gde-trade2-page';
  let liveWsCount = 0;

  function parseSearchPath() {
    const m = location.pathname.match(/\/trade2\/search\/[^/]+\/([^/]+)\/([^/]+)(\/live)?\/?$/i);
    if (!m) return null;
    return {
      league: decodeURIComponent(m[1]),
      queryId: decodeURIComponent(m[2]),
      isLiveUrl: !!m[3],
    };
  }

  function cleanTitle() {
    return String(document.title || '')
      .replace(/\s*-\s*Path of Exile\s*2?\s*Trade\s*$/i, '')
      .trim();
  }

  function post(type, extra = {}) {
    try {
      window.postMessage({ source: SOURCE, type, ...extra }, window.location.origin);
    } catch {
      /* ignora */
    }
  }

  function emitTabState() {
    const info = parseSearchPath();
    const active = !!(info && (info.isLiveUrl || liveWsCount > 0));
    post('live-tab-state', {
      active,
      league: info?.league || '',
      queryId: info?.queryId || '',
      url: location.href,
      title: cleanTitle() || info?.queryId || 'Live Search',
    });
  }

  function handleFetchPayload(fetchUrl, json) {
    try {
      if (!json || !Array.isArray(json.result) || !json.result.length) return;
      const info = parseSearchPath();
      if (!info || (!info.isLiveUrl && liveWsCount <= 0)) return;
      const u = new URL(fetchUrl, location.origin);
      const queryId = u.searchParams.get('query') || info.queryId;
      if (!queryId) return;
      post('live-fetch', {
        league: info.league,
        queryId,
        url: location.href,
        title: cleanTitle() || queryId,
        items: json.result.filter(Boolean),
      });
    } catch {
      /* ignora */
    }
  }

  // Observa WebSockets oficiais de Live Search para saber quando a aba está ao vivo.
  const OrigWS = window.WebSocket;
  if (typeof OrigWS === 'function') {
    const WrappedWS = function (url, protocols) {
      const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
      try {
        if (/\/api\/trade2\/live\//i.test(String(url))) {
          liveWsCount++;
          emitTabState();
          const drop = () => {
            if (liveWsCount > 0) liveWsCount--;
            emitTabState();
          };
          ws.addEventListener('close', drop, { once: true });
          ws.addEventListener('error', drop, { once: true });
        }
      } catch {
        /* ignora */
      }
      return ws;
    };
    WrappedWS.prototype = OrigWS.prototype;
    Object.setPrototypeOf(WrappedWS, OrigWS);
    window.WebSocket = WrappedWS;
  }

  // Observa fetch() para /api/trade2/fetch/
  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : input?.url || '';
      const p = origFetch.apply(this, arguments);
      if (/\/api\/trade2\/fetch\//i.test(url)) {
        p.then((res) => {
          if (!res || !res.ok) return;
          return res
            .clone()
            .json()
            .then((json) => handleFetchPayload(url, json))
            .catch(() => null);
        }).catch(() => null);
      }
      return p;
    };
  }

  // Observa XMLHttpRequest para /api/trade2/fetch/
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (_method, url) {
    this.__gdeUrl = typeof url === 'string' ? url : String(url || '');
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (this.__gdeUrl && /\/api\/trade2\/fetch\//i.test(this.__gdeUrl)) {
      this.addEventListener('load', () => {
        try {
          if (this.status >= 200 && this.status < 300 && typeof this.responseText === 'string') {
            handleFetchPayload(this.__gdeUrl, JSON.parse(this.responseText));
          }
        } catch {
          /* ignora */
        }
      });
    }
    return origSend.apply(this, arguments);
  };

  // Detecta navegação SPA do site de trade (/search -> /live e vice-versa).
  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn];
    if (typeof orig === 'function') {
      history[fn] = function () {
        const res = orig.apply(this, arguments);
        setTimeout(emitTabState, 60);
        return res;
      };
    }
  }
  window.addEventListener('popstate', () => setTimeout(emitTabState, 60));
  window.addEventListener('DOMContentLoaded', () => setTimeout(emitTabState, 150));
  window.addEventListener('beforeunload', () => {
    liveWsCount = 0;
    post('live-tab-state', { active: false, league: '', queryId: '', url: location.href, title: '' });
  });
  setTimeout(emitTabState, 50);
})();
