'use strict';
/**
 * Atualizador: verifica a última Release do GitHub (zahduk/guia-do-exilado),
 * baixa o EXE certo (instalador ou portátil) e o executa.
 *
 * - Versão instalada (NSIS): baixa o instalador, roda em modo silencioso (/S) e reabre o app.
 * - Versão portátil: baixa o novo portátil para a mesma pasta e o abre.
 * Só baixa arquivos de releases deste repositório (github.com), confere o tamanho e o SHA-256
 * informado pelo GitHub (sem SHA-256 a atualização é recusada).
 */
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { tr } = require('./lang.cjs');

const REPO = 'zahduk/guia-do-exilado';
const HEADERS = { 'User-Agent': 'guia-do-exilado-updater', Accept: 'application/vnd.github+json' };

function parseVersion(v) {
  return String(v || '')
    .replace(/^v/i, '')
    .split(/[.-]/)
    .slice(0, 3)
    .map((n) => parseInt(n, 10) || 0);
}

function isNewer(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

class Updater {
  /** @param {(status: object) => void} emit */
  constructor(emit, log) {
    this.emit = emit;
    this.log = log || (() => {});
    this.current = process.env.GDE_FAKE_VERSION || app.getVersion();
    this.portableFile = process.env.PORTABLE_EXECUTABLE_FILE || null;
    this.kind = !app.isPackaged ? 'dev' : this.portableFile ? 'portable' : 'installed';
    this.status = { state: 'idle', current: this.current, kind: this.kind };
    this.release = null;
    this.busy = false;
  }

  set(patch) {
    this.status = { ...this.status, ...patch };
    this.emit(this.status);
  }

  async check() {
    if (this.busy) return this.status;
    this.set({ state: 'checking', error: undefined });
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: HEADERS });
      if (res.status === 404) {
        this.set({ state: 'none', checkedAt: Date.now() });
        return this.status;
      }
      if (!res.ok) throw new Error(tr('GitHub respondeu ', 'GitHub replied ') + res.status);
      const rel = await res.json();
      this.release = rel;
      const latest = String(rel.tag_name || '').replace(/^v/i, '');
      const available = isNewer(latest, this.current);
      this.set({
        state: available ? 'available' : 'none',
        latest,
        url: rel.html_url,
        notes: String(rel.body || '').slice(0, 4000),
        checkedAt: Date.now(),
      });
      this.log('update check', { current: this.current, latest, available });
    } catch (err) {
      this.set({ state: 'error', error: String(err.message || err) });
      this.log('update erro', String(err.message || err));
    }
    return this.status;
  }

  pickAsset() {
    const assets = this.release?.assets || [];
    const want = this.kind === 'portable' ? /portatil\.exe$/i : /instalador\.exe$/i;
    return assets.find((a) => want.test(a.name));
  }

  async download(asset, dest) {
    const url = new URL(asset.browser_download_url);
    if (url.hostname !== 'github.com') throw new Error(tr('Endereço de download inesperado', 'Unexpected download address'));
    const res = await fetch(url, { headers: { 'User-Agent': HEADERS['User-Agent'] }, redirect: 'follow' });
    if (!res.ok || !res.body) throw new Error(tr('Falha no download (', 'Download failed (') + res.status + ')');
    const total = Number(res.headers.get('content-length')) || asset.size || 0;
    const tmp = dest + '.part';
    const out = fs.createWriteStream(tmp);
    const hash = crypto.createHash('sha256');
    let done = 0;
    let lastEmit = 0;
    const reader = res.body.getReader();
    try {
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) break;
        const chunk = Buffer.from(value);
        hash.update(chunk);
        if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
        done += chunk.length;
        if (Date.now() - lastEmit > 250) {
          lastEmit = Date.now();
          this.set({ state: 'downloading', progress: total ? done / total : 0 });
        }
      }
    } finally {
      await new Promise((r) => out.end(r));
    }
    if (asset.size && done !== asset.size) throw new Error(tr('Download incompleto', 'Incomplete download'));
    // O SHA-256 informado pelo GitHub é obrigatório: sem ele não há como saber se o EXE baixado é o que foi publicado.
    const digest = String(asset.digest || '');
    if (!digest.startsWith('sha256:')) {
      fs.rmSync(tmp, { force: true });
      throw new Error(tr('A Release não informa o SHA-256 do arquivo; atualização recusada por segurança.', 'The release does not provide the file SHA-256; update refused for safety.'));
    }
    if (digest.slice(7).toLowerCase() !== hash.digest('hex')) {
      fs.rmSync(tmp, { force: true });
      throw new Error(tr('Arquivo corrompido (SHA-256 diferente)', 'Corrupted file (SHA-256 mismatch)'));
    }
    fs.renameSync(tmp, dest);
  }

  async install() {
    if (this.busy) return;
    if (this.kind === 'dev') {
      this.set({ state: 'error', error: tr('Atualização automática só funciona no EXE.', 'Automatic update only works in the packaged app.') });
      return;
    }
    if (!this.release) await this.check();
    const asset = this.pickAsset();
    if (!asset) {
      this.set({ state: 'error', error: tr('A release não tem o EXE esperado.', 'The release does not have the expected EXE.') });
      return;
    }
    this.busy = true;
    try {
      this.set({ state: 'downloading', progress: 0, error: undefined });
      const dir = this.kind === 'portable' ? path.dirname(this.portableFile) : app.getPath('temp');
      const dest = path.join(dir, asset.name);
      await this.download(asset, dest);
      this.set({ state: 'installing' });
      this.log('update instalando', { kind: this.kind, file: asset.name });
      const args = this.kind === 'installed' ? ['/S', '--force-run'] : [];
      spawn(dest, args, { detached: true, stdio: 'ignore' }).unref();
      setTimeout(() => app.quit(), 600);
    } catch (err) {
      this.set({ state: 'error', error: String(err.message || err) });
      this.log('update erro', String(err.message || err));
    } finally {
      this.busy = false;
    }
  }
}

module.exports = { Updater, isNewer };
