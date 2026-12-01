'use strict';
/**
 * Servidor WebSocket local (127.0.0.1) para conectar a extensão Chrome/Edge do Guia do Exilado.
 * Implementa RFC 6455 diretamente sobre `node:http` + `node:crypto` sem dependências externas.
 */
const http = require('node:http');
const crypto = require('node:crypto');

const PORTS = [47632, 47633, 47634, 47635, 47636];
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeFrame(opcode, dataBuf) {
  const len = dataBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, dataBuf]);
}

class LiveBridgeServer {
  constructor({ onState = () => {}, onEvent = () => {}, log = () => {} } = {}) {
    this.onState = onState;
    this.onEvent = onEvent;
    this.log = log;
    this.server = null;
    this.port = 0;
    this.socket = null;
    this.loggedIn = false;
    this.liveTabs = [];
    this.pending = new Map();
    this.nextReq = 1;
  }

  status() {
    return { connected: !!this.socket && !this.socket.destroyed, loggedIn: this.loggedIn, port: this.port };
  }

  isReady() {
    return !!this.socket && !this.socket.destroyed && this.loggedIn;
  }

  async start() {
    if (this.server) return;
    for (const port of PORTS) {
      const ok = await this._listen(port);
      if (ok) {
        this.port = port;
        this.log('live-bridge: ouvindo', { port });
        return;
      }
    }
    this.log('live-bridge: nenhuma porta livre');
  }

  _listen(port) {
    return new Promise((resolve) => {
      const srv = http.createServer((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(this.status()));
      });
      srv.on('upgrade', (req, socket) => this._handleUpgrade(req, socket));
      srv.once('error', () => resolve(false));
      srv.listen(port, '127.0.0.1', () => {
        this.server = srv;
        resolve(true);
      });
    });
  }

  stop() {
    this._dropSocket();
    if (this.server) {
      try {
        this.server.close();
      } catch {
        /* ignora */
      }
      this.server = null;
    }
  }

  _handleUpgrade(req, socket) {
    const remote = req.socket.remoteAddress || '';
    const origin = String(req.headers.origin || '');
    const host = String(req.headers.host || '');
    const allowedOrigin = !origin || origin.startsWith('chrome-extension://') || origin.startsWith('extension://') || origin.startsWith('moz-extension://');
    const localHost = /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
    if (!/^(127\.0\.0\.1|::ffff:127\.0\.0\.1|::1)$/.test(remote) || !localHost || !allowedOrigin || req.url !== '/ws') {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto.createHash('sha1').update(String(key) + WS_GUID).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n',
    );
    socket.setNoDelay(true);

    this._dropSocket();
    this.socket = socket;
    this.loggedIn = false;

    let buf = Buffer.alloc(0);
    let fragParts = [];
    let fragOpcode = 0;

    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 2) {
        const b0 = buf[0];
        const b1 = buf[1];
        const fin = (b0 & 0x80) !== 0;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let len = b1 & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (buf.length < offset + maskLen + len) return;

        let payload = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + len));
        if (masked) {
          const mask = buf.subarray(offset, offset + 4);
          for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
        }
        buf = buf.subarray(offset + maskLen + len);

        if (opcode === 0x8) {
          socket.end(encodeFrame(0x8, Buffer.alloc(0)));
          this._dropSocket();
          return;
        }
        if (opcode === 0x9) {
          if (!socket.destroyed) socket.write(encodeFrame(0xA, payload));
          continue;
        }
        if (opcode === 0xA) continue;

        if (opcode !== 0x0) {
          fragOpcode = opcode;
          fragParts = [payload];
        } else {
          fragParts.push(payload);
        }
        if (fin && fragOpcode === 0x1) {
          const text = Buffer.concat(fragParts).toString('utf8');
          fragParts = [];
          fragOpcode = 0;
          this._onMessage(text);
        }
      }
    });

    socket.on('close', () => {
      if (this.socket === socket) this._dropSocket();
    });
    socket.on('error', () => {
      if (this.socket === socket) this._dropSocket();
    });
  }

  _dropSocket() {
    if (this.socket) {
      try {
        this.socket.destroy();
      } catch {
        /* ignora */
      }
      this.socket = null;
    }
    this.loggedIn = false;
    if (this.liveTabs.length) {
      this.liveTabs = [];
      this.onEvent({ type: 'live-tabs', tabs: [] });
    }
    for (const [reqId, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new Error('Extensão desconectada.'));
      this.pending.delete(reqId);
    }
    this.onState(this.status());
  }

  _onMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.type === 'hello') {
      this.loggedIn = !!msg.loggedIn;
      this.onState(this.status());
      return;
    }
    if (msg.type === 'ping') return;
    if (msg.type === 'live-tabs') {
      this.liveTabs = Array.isArray(msg.tabs) ? msg.tabs : [];
      this.onEvent({ type: 'live-tabs', tabs: this.liveTabs });
      return;
    }
    if (msg.type === 'live-items') {
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'rpc-res' && msg.reqId != null) {
      const p = this.pending.get(msg.reqId);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(msg.reqId);
      p.resolve(msg);
    }
  }

  send(payload) {
    if (!this.socket || this.socket.destroyed) return false;
    this.socket.write(encodeFrame(0x1, Buffer.from(JSON.stringify(payload), 'utf8')));
    return true;
  }

  call(type, payload = {}, timeoutMs = 15000) {
    if (!this.socket || this.socket.destroyed) {
      return Promise.resolve({ ok: false, error: 'Extensão não conectada.' });
    }
    const reqId = this.nextReq++;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(reqId);
        resolve({ ok: false, error: 'Tempo esgotado na resposta da extensão.' });
      }, timeoutMs);
      this.pending.set(reqId, {
        timer,
        resolve: (res) => resolve(res),
        reject: (err) => resolve({ ok: false, error: String(err?.message || err) }),
      });
      this.send({ reqId, type, ...payload });
    });
  }
}

module.exports = { LiveBridgeServer };
