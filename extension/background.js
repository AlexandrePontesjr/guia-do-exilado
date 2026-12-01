'use strict';

let poeOrigin = 'https://www.pathofexile.com';
const PORTS = [47632, 47633, 47634, 47635, 47636];

let appWs = null;
let connectedPort = null;
let portIndex = 0;
let reconnectTimer = null;
let reconnectAttempt = 0;
let pingTimer = null;
let loggedIn = false;
const liveTabs = new Map();
const pendingLive = [];

async function checkPoeSession() {
  try {
    const found = [];
    const stores = await chrome.cookies.getAllCookieStores();
    for (const st of stores) {
      const list = await chrome.cookies.getAll({ storeId: st.id, name: 'POESESSID' });
      found.push(...list);
    }
    if (!found.length) {
      for (const u of ['https://www.pathofexile.com', 'https://pathofexile.com', 'https://br.pathofexile.com']) {
        const c = await chrome.cookies.get({ url: u, name: 'POESESSID' }).catch(() => null);
        if (c) found.push(c);
      }
    }
    const valid = found.find((c) => /pathofexile\.com$/i.test(c.domain || '') && typeof c.value === 'string' && c.value.length > 5);
    if (valid) {
      if (valid.hostOnly && valid.domain && !valid.domain.startsWith('.')) {
        poeOrigin = `https://${valid.domain}`;
      } else {
        poeOrigin = 'https://www.pathofexile.com';
      }
      loggedIn = true;
      return true;
    }
  } catch {
    /* tenta fallback HTTP abaixo */
  }
  for (const origin of ['https://www.pathofexile.com', 'https://pathofexile.com']) {
    try {
      const res = await fetch(`${origin}/my-account`, { credentials: 'include', redirect: 'manual' });
      if (res.status === 200) {
        poeOrigin = origin;
        loggedIn = true;
        return true;
      }
    } catch {
      /* ignora */
    }
  }
  loggedIn = false;
  return false;
}

function sendApp(payload) {
  if (appWs && appWs.readyState === WebSocket.OPEN) {
    appWs.send(JSON.stringify(payload));
    return true;
  }
  return false;
}

function liveTabsList() {
  return [...liveTabs.values()];
}

function sendLiveTabs() {
  sendApp({ type: 'live-tabs', tabs: liveTabsList() });
}

function sendOrQueueLive(payload) {
  if (sendApp(payload)) return;
  pendingLive.push(payload);
  if (pendingLive.length > 10) pendingLive.shift();
  connectToApp();
}

async function poeFetchJson(url, opts = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
    method: opts.method || 'GET',
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

  if (res.status === 429) {
    const retry = Number(res.headers.get('retry-after')) || 10;
    return { ok: false, error: `Limite de pesquisas atingido. Aguarde ${retry} s.`, retry };
  }

  const text = await res.text();
  if (res.ok && !text.trim()) return { ok: true, data: {} };

  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* resposta não JSON */
  }

  if (!res.ok || json === null) {
    const msg =
      json?.error?.message ||
      (res.status === 401 || res.status === 403
        ? 'Sessão expirada ou acesso recusado pelo site oficial. Confira seu login em pathofexile.com.'
        : `Resposta inesperada do site (${res.status}).`);
    return { ok: false, error: msg, status: res.status };
  }
  if (json.error) {
    return { ok: false, error: json.error.message || 'Erro do site oficial.' };
  }
  return { ok: true, data: json };
}

async function handleRpc(msg) {
  const { reqId, type } = msg;
  try {
    if (type === 'search') {
      const r = await poeFetchJson(`${poeOrigin}/api/trade2/search/poe2/${encodeURIComponent(msg.league)}`, {
        method: 'POST',
        body: msg.query,
      });
      if (!r.ok) return sendApp({ type: 'rpc-res', reqId, ...r });
      return sendApp({
        type: 'rpc-res',
        reqId,
        ok: true,
        data: { id: r.data.id, result: r.data.result || [], total: r.data.total || 0, inexact: !!r.data.inexact },
      });
    }

    if (type === 'fetch') {
      const ids = Array.isArray(msg.ids) ? msg.ids.slice(0, 10) : [];
      if (!ids.length) return sendApp({ type: 'rpc-res', reqId, ok: true, data: [] });
      const r = await poeFetchJson(`${poeOrigin}/api/trade2/fetch/${ids.join(',')}?query=${encodeURIComponent(msg.queryId)}&realm=poe2`);
      if (!r.ok) return sendApp({ type: 'rpc-res', reqId, ...r });
      return sendApp({ type: 'rpc-res', reqId, ok: true, data: (r.data.result || []).filter(Boolean) });
    }

    if (type === 'whisper') {
      const r = await poeFetchJson(`${poeOrigin}/api/trade2/whisper`, {
        method: 'POST',
        body: { token: String(msg.token || '') },
      });
      return sendApp({ type: 'rpc-res', reqId, ...r });
    }
  } catch (err) {
    return sendApp({ type: 'rpc-res', reqId, ok: false, error: String(err?.message || err) });
  }
}

function connectToApp() {
  if (appWs && (appWs.readyState === WebSocket.OPEN || appWs.readyState === WebSocket.CONNECTING)) return;
  const port = PORTS[portIndex % PORTS.length];
  let ws;
  try {
    ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  } catch {
    scheduleAppReconnect();
    return;
  }
  appWs = ws;

  ws.onopen = () => {
    if (appWs !== ws) return;
    connectedPort = port;
    reconnectAttempt = 0;
    checkPoeSession().then((isAuthed) => {
      sendApp({ type: 'hello', loggedIn: isAuthed });
      sendLiveTabs();
      while (pendingLive.length) sendApp(pendingLive.shift());
    });
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => sendApp({ type: 'ping' }), 20000);
  };

  ws.onerror = () => {
    /* tratado no onclose */
  };

  ws.onmessage = (ev) => {
    let msg;
    try {
      msg = JSON.parse(String(ev.data || ''));
    } catch {
      return;
    }
    if (msg.type === 'search' || msg.type === 'fetch' || msg.type === 'whisper') void handleRpc(msg);
    else if (msg.type === 'status-req') {
      void checkPoeSession().then((ok) => {
        sendApp({ type: 'hello', loggedIn: ok });
        sendLiveTabs();
      });
    }
  };

  ws.onclose = () => {
    if (appWs !== ws) return;
    appWs = null;
    connectedPort = null;
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    portIndex++;
    scheduleAppReconnect();
  };
}

function scheduleAppReconnect() {
  if (reconnectTimer) return;
  const delay = Math.min(30000, 3000 * Math.pow(1.5, reconnectAttempt));
  reconnectAttempt++;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectToApp();
  }, delay);
}

chrome.cookies.onChanged.addListener((info) => {
  if (info.cookie?.name === 'POESESSID' && /pathofexile\.com$/i.test(info.cookie.domain || '')) {
    void checkPoeSession().then((ok) => sendApp({ type: 'hello', loggedIn: ok }));
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (liveTabs.delete(tabId)) sendLiveTabs();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'live-tab-state' && sender.tab?.id != null) {
    const tabId = sender.tab.id;
    if (msg.active && msg.queryId) {
      liveTabs.set(tabId, {
        tabId,
        league: String(msg.league || ''),
        queryId: String(msg.queryId || ''),
        url: String(msg.url || ''),
        title: String(msg.title || msg.queryId || 'Live Search'),
      });
    } else {
      liveTabs.delete(tabId);
    }
    sendLiveTabs();
    return;
  }
  if (msg?.type === 'live-fetch' && Array.isArray(msg.items) && msg.items.length) {
    if (sender.tab?.id != null && msg.queryId) {
      liveTabs.set(sender.tab.id, {
        tabId: sender.tab.id,
        league: String(msg.league || ''),
        queryId: String(msg.queryId || ''),
        url: String(msg.url || ''),
        title: String(msg.title || msg.queryId || 'Live Search'),
      });
      sendLiveTabs();
    }
    sendOrQueueLive({
      type: 'live-items',
      league: String(msg.league || ''),
      queryId: String(msg.queryId || ''),
      url: String(msg.url || ''),
      title: String(msg.title || msg.queryId || 'Live Search'),
      items: msg.items,
    });
    return;
  }
  if (msg?.type === 'popup-status') {
    void checkPoeSession().then((ok) => {
      sendApp({ type: 'hello', loggedIn: ok });
      sendResponse({
        appConnected: !!appWs && appWs.readyState === WebSocket.OPEN,
        port: connectedPort,
        loggedIn: ok,
        liveTabCount: liveTabs.size,
      });
    });
    return true;
  }
  if (msg?.type === 'popup-reconnect') {
    if (appWs) {
      try {
        appWs.close();
      } catch {}
      appWs = null;
    }
    connectToApp();
    void checkPoeSession().then((ok) => sendApp({ type: 'hello', loggedIn: ok }));
    sendResponse({ ok: true });
  }
});

chrome.alarms.create('keepalive', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(() => {
  if (!appWs || appWs.readyState !== WebSocket.OPEN) connectToApp();
  else void checkPoeSession().then((ok) => sendApp({ type: 'hello', loggedIn: ok }));
});

connectToApp();
