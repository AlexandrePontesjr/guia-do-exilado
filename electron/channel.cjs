'use strict';
/**
 * Status da live do autor (selo no rodapé).
 *
 * Quem consulta a Twitch é um robô do GitHub Actions do próprio repositório
 * (.github/workflows/twitch-status.yml), que grava um JSON pequeno na branch "status".
 * O app só lê esse arquivo (raw.githubusercontent.com): não fala com a Twitch, não envia
 * nenhum dado do usuário e não usa chaves. Pode ser desligado em Configurações.
 */
const { net } = require('electron');

/**
 * Endereço do Cloudflare Worker do autor (cloudflare/twitch-status/): consulta a Twitch na hora e responde em cache
 * por ~45 s. Publicado em 30/11/2026 (ver cloudflare/twitch-status/README.md). Vazio = só o GitHub.
 */
const WORKER_URL = 'https://guia-twitch-status.zahduk.workers.dev/';
/** Reserva: arquivo público gravado pelo robô do GitHub Actions (atualiza de tempos em tempos, pode atrasar horas). */
const GITHUB_URL = 'https://raw.githubusercontent.com/zahduk/guia-do-exilado/status/twitch.json';
const STATUS_URLS = [WORKER_URL, GITHUB_URL].filter(Boolean);
/**
 * Com o Worker, consulta a cada 3 minutos (o plano grátis da Cloudflare tem 100 mil pedidos por dia: 3 min por usuário
 * dá ~480/dia, o que aguenta centenas de pessoas; se acabar, o app cai no arquivo do GitHub). Só com o GitHub: 5 min.
 */
const POLL_MS = WORKER_URL ? 3 * 60 * 1000 : 5 * 60 * 1000;
/** Status mais velho que isso é ignorado (o robô parou ou o GitHub atrasou). */
const MAX_AGE_MS = 40 * 60 * 1000;

function clean(v, max) {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';
}

class ChannelWatcher {
  /**
   * @param {(status: object) => void} emit
   * @param {(msg: string, data?: object) => void} log
   * @param {() => boolean} enabled
   */
  constructor(emit, log, enabled) {
    this.emit = emit;
    this.log = log;
    this.enabled = enabled;
    this.timer = null;
    /** @type {{live: boolean, title: string, game: string, viewers: number} | null} */
    this.status = null;
  }

  start() {
    // Só para testes de visual: GDE_FAKE_LIVE=1 simula uma live no ar.
    if (process.env.GDE_FAKE_LIVE) {
      setTimeout(() => this.set({ live: true, title: 'Campanha do zero', game: 'Path of Exile 2', viewers: 128 }), 1500);
      return;
    }
    void this.check();
    this.timer = setInterval(() => void this.check(), POLL_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async check() {
    if (!this.enabled() || process.env.GDE_FAKE_LIVE) return this.status;
    try {
      let raw = null;
      let lastError = null;
      for (const url of STATUS_URLS) {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 10000);
        try {
          const res = await net.fetch(url, { signal: ctl.signal, headers: { 'Cache-Control': 'no-cache' } });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const parsed = JSON.parse((await res.text()).slice(0, 4000));
          if (typeof parsed.live !== 'boolean') throw new Error('resposta sem "live"');
          raw = parsed;
          break;
        } catch (err) {
          lastError = err;
        } finally {
          clearTimeout(t);
        }
      }
      if (!raw) throw lastError || new Error('sem endereço de status');
      const updated = Date.parse(raw.updated);
      const fresh = Number.isFinite(updated) && Date.now() - updated < MAX_AGE_MS;
      this.set({
        live: fresh && raw.live === true,
        title: clean(raw.title, 140),
        game: clean(raw.game, 80),
        viewers: Math.max(0, Math.min(10_000_000, Number(raw.viewers) || 0)),
      });
    } catch (err) {
      // Sem rede ou arquivo ainda inexistente: segue como "offline" (mostra o YouTube).
      this.log?.('channel-status', { error: String(err?.message || err).slice(0, 120) });
      this.set({ live: false, title: '', game: '', viewers: 0 });
    }
    return this.status;
  }

  set(next) {
    const same = this.status && JSON.stringify(this.status) === JSON.stringify(next);
    this.status = next;
    if (!same) this.emit(next);
  }
}

module.exports = { ChannelWatcher };
