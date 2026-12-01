'use strict';
/**
 * Gerenciador de Buscas Padrão do Path of Exile 2 (`/api/trade2`).
 *
 * Opera em modo híbrido:
 * - Com a extensão Chrome/Edge conectada (`bridge.isReady()`): buscas autenticadas com
 *   `hideout_token`/`whisper_token` e teleporte em 1 clique (`whisper`).
 * - Sem extensão: usa a API pública (`TradeClient`) para busca padrão e carregamento de lotes.
 */

class LiveTradeManager {
  constructor(trade, bridge, { log = () => {} } = {}) {
    this.trade = trade;
    this.bridge = bridge;
    this.log = log;
  }

  /** Busca padrão, trazendo até 20 itens iniciais + todos os IDs. */
  async standardSearch(league, query) {
    const lg = String(league || '').trim();
    if (!lg || !query || typeof query !== 'object') throw new Error('Consulta inválida.');

    if (this.bridge?.isReady()) {
      const s = await this.bridge.call('search', { league: lg, query });
      if (!s.ok) throw new Error(s.error || 'Falha na busca pela extensão.');
      const ids = Array.isArray(s.data.result) ? s.data.result : [];
      const pages = [ids.slice(0, 10), ids.slice(10, 20)].filter((p) => p.length);
      const chunks = await Promise.all(pages.map((batch) => this.bridge.call('fetch', { ids: batch, queryId: s.data.id })));
      const items = [];
      for (const c of chunks) {
        if (c.ok && Array.isArray(c.data)) items.push(...c.data);
      }
      return { id: s.data.id, total: s.data.total || 0, result: ids, items, viaExtension: true };
    }

    const s = await this.trade.search(lg, query, { noCache: true });
    const ids = Array.isArray(s.result) ? s.result : [];
    const pages = [ids.slice(0, 10), ids.slice(10, 20)].filter((p) => p.length);
    const chunks = await Promise.all(pages.map((batch) => this.trade.fetchListings(batch, s.id)));
    const items = chunks.flat().filter(Boolean);
    return { id: s.id, total: s.total || 0, result: ids, items, viaExtension: false };
  }

  /** Carrega mais resultados de uma busca padrão (próximos lotes de 10). */
  async fetchMore(ids, queryId) {
    const batch = Array.isArray(ids) ? ids.slice(0, 10) : [];
    const qid = String(queryId || '').trim();
    if (!batch.length || !qid) return [];
    if (this.bridge?.isReady()) {
      const r = await this.bridge.call('fetch', { ids: batch, queryId: qid });
      if (!r.ok) throw new Error(r.error || 'Falha ao buscar itens.');
      return Array.isArray(r.data) ? r.data : [];
    }
    return this.trade.fetchListings(batch, qid);
  }

  /** Executa teleporte ao hideout / direct whisper pelo token oficial via extensão. */
  async whisper(token) {
    const t = String(token || '').trim();
    if (!t) throw new Error('Token inválido.');
    if (!this.bridge?.isReady()) {
      throw new Error('Conecte a extensão do navegador (Chrome/Edge) logada em pathofexile.com para teleportar direto.');
    }
    const r = await this.bridge.call('whisper', { token: t });
    if (!r.ok) throw new Error(r.error || 'Falha ao enviar teleporte/whisper.');
    return r.data || { success: true };
  }
}

module.exports = { LiveTradeManager };
