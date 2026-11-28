'use strict';
/**
 * Espelho para o OBS (Fonte de Navegador): mostra, numa página transparente, as mesmas janelas
 * do Guia que o jogador vê por cima do jogo (HUD, popups de item/waystone, menu de macros e o
 * app aberto com ESC), cada uma na posição certa da tela e só enquanto estiver visível.
 *
 * O que é espelhado são as janelas DO PRÓPRIO APP (imagens delas), nunca a tela nem o jogo.
 *
 * Segurança:
 *  - escuta só em 127.0.0.1 (nunca na rede) e confere o cabeçalho Host (anti DNS rebinding);
 *  - as imagens só saem com a chave certa; só leitura (o OBS não manda comando ao app);
 *  - nada é enviado para a internet.
 */
const http = require('http');
const crypto = require('crypto');

const PAGE = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Guia do Exilado - OBS</title>
<style>
  html, body { margin: 0; background: transparent; overflow: hidden; }
  #screen { position: fixed; left: 0; top: 0; }
  #screen img { position: absolute; display: block; image-rendering: auto; }
</style></head>
<body><div id="screen"></div>
<script>
(function () {
  var key = new URLSearchParams(location.search).get('key') || '';
  var screenEl = document.getElementById('screen');
  var layers = {};
  var size = { w: 16, h: 9 };
  function fit() {
    var w = Math.min(innerWidth, innerHeight * size.w / size.h);
    screenEl.style.width = w + 'px';
    screenEl.style.height = (w * size.h / size.w) + 'px';
  }
  addEventListener('resize', fit);
  function pct(v, t) { return (v / t * 100) + '%'; }
  var es = new EventSource('obs-api/events?key=' + encodeURIComponent(key));
  es.addEventListener('screen', function (e) { size = JSON.parse(e.data); fit(); });
  es.addEventListener('layer', function (e) {
    var l = JSON.parse(e.data);
    var img = layers[l.name];
    if (!img) { img = layers[l.name] = new Image(); img.style.zIndex = l.z; screenEl.appendChild(img); }
    img.style.left = pct(l.x, size.w); img.style.top = pct(l.y, size.h);
    img.style.width = pct(l.w, size.w); img.style.height = pct(l.h, size.h);
    if (l.v !== img.dataset.v) {
      img.dataset.v = l.v;
      var next = new Image();
      next.onload = function () { img.src = next.src; img.style.display = 'block'; };
      next.src = 'obs-api/layer/' + l.name + '.png?key=' + encodeURIComponent(key) + '&v=' + l.v;
    } else img.style.display = 'block';
  });
  es.addEventListener('hide', function (e) {
    var img = layers[JSON.parse(e.data).name];
    if (img) img.style.display = 'none';
  });
  fit();
})();
</script></body></html>`;

class ObsServer {
  /**
   * @param {() => object} getConfig configuração atual do app
   * @param {(msg: string, data?: object) => void} log
   */
  constructor(getConfig, log) {
    this.getConfig = getConfig;
    this.log = log;
    this.server = null;
    this.port = 0;
    this.error = '';
    /** @type {Set<import('http').ServerResponse>} */
    this.clients = new Set();
    this.screen = null;
    /** @type {Map<string, {png: Buffer, v: number, x: number, y: number, w: number, h: number, z: number}>} */
    this.layers = new Map();
    this.hidden = new Set();
    this.keepAlive = null;
  }

  get running() {
    return !!this.server;
  }

  get hasClients() {
    return this.clients.size > 0;
  }

  keyOk(url) {
    const want = String(this.getConfig()?.obs?.key || '');
    const got = String(url.searchParams.get('key') || '');
    if (!want || want.length !== got.length) return false;
    return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got));
  }

  start(port) {
    this.stop();
    this.error = '';
    this.port = port;
    const server = http.createServer((req, res) => this.handle(req, res));
    server.on('error', (err) => {
      this.error = err.code === 'EADDRINUSE' ? 'porta em uso' : String(err.message || err).slice(0, 120);
      this.log?.('obs-server', { error: this.error });
      if (this.server === server) this.server = null;
    });
    server.listen(port, '127.0.0.1', () => this.log?.('obs-server', { listening: port }));
    this.server = server;
    this.keepAlive = setInterval(() => this.broadcast(': ping\n\n'), 15000);
  }

  stop() {
    if (this.keepAlive) clearInterval(this.keepAlive);
    this.keepAlive = null;
    for (const c of this.clients) c.end();
    this.clients.clear();
    if (this.server) this.server.close();
    this.server = null;
  }

  broadcast(text) {
    for (const c of this.clients) c.write(text);
  }

  setScreen(w, h) {
    if (this.screen && this.screen.w === w && this.screen.h === h) return;
    this.screen = { w, h };
    this.broadcast(`event: screen\ndata: ${JSON.stringify(this.screen)}\n\n`);
  }

  /** Nova imagem (ou nova posição) de uma janela. */
  setLayer(name, png, rect, z) {
    const prev = this.layers.get(name);
    const v = png ? (prev?.v || 0) + 1 : prev?.v || 0;
    const layer = { png: png || prev?.png, v, ...rect, z };
    this.layers.set(name, layer);
    this.hidden.delete(name);
    this.broadcast(`event: layer\ndata: ${JSON.stringify(this.meta(name, layer))}\n\n`);
  }

  hideLayer(name) {
    if (this.hidden.has(name) || !this.layers.has(name)) return;
    this.hidden.add(name);
    this.broadcast(`event: hide\ndata: ${JSON.stringify({ name })}\n\n`);
  }

  meta(name, l) {
    return { name, v: l.v, x: l.x, y: l.y, w: l.w, h: l.h, z: l.z };
  }

  handle(req, res) {
    const host = String(req.headers.host || '');
    const okHost = host === `127.0.0.1:${this.port}` || host === `localhost:${this.port}`;
    if (!okHost || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url || '/', `http://${host}`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGE);
      return;
    }
    if (!this.keyOk(url)) return void res.writeHead(401).end();

    if (url.pathname === '/obs-api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
      if (this.screen) res.write(`event: screen\ndata: ${JSON.stringify(this.screen)}\n\n`);
      for (const [name, l] of this.layers) {
        res.write(`event: layer\ndata: ${JSON.stringify(this.meta(name, l))}\n\n`);
        if (this.hidden.has(name)) res.write(`event: hide\ndata: ${JSON.stringify({ name })}\n\n`);
      }
      this.clients.add(res);
      req.on('close', () => this.clients.delete(res));
      return;
    }
    const m = /^\/obs-api\/layer\/([a-z]+)\.png$/.exec(url.pathname);
    const layer = m && this.layers.get(m[1]);
    if (layer?.png) {
      res.writeHead(200, { 'Content-Type': 'image/png' }).end(layer.png);
      return;
    }
    res.writeHead(404).end();
  }
}

module.exports = { ObsServer };
