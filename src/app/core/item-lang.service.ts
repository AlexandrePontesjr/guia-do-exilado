import { Injectable, signal } from '@angular/core';
import { bridge } from './bridge';
import { buildDicts, buildNameMap, buildStatMap, isPtItemText, translateItemText, type PtDicts } from './item-lang';

/**
 * Itens copiados num cliente em português viram texto em inglês antes de serem lidos (item info, mapas, preço).
 * Os dicionários (modificadores do site em português e em inglês, nomes do poe2db) carregam só na primeira vez
 * que um item em português aparece.
 */
@Injectable({ providedIn: 'root' })
export class ItemLangService {
  /** Muda quando os dicionários ficam prontos (faz o item já aberto ser lido de novo). */
  readonly ready = signal(false);
  private dicts: PtDicts | null = null;
  private loading: Promise<string | null> | null = null;

  /** Carrega uma vez; devolve a mensagem de erro (ou null). */
  load(): Promise<string | null> {
    if (this.dicts) return Promise.resolve(null);
    this.loading ??= this.doLoad().finally(() => (this.loading = null));
    return this.loading;
  }

  private async doLoad(): Promise<string | null> {
    const [en, pt, names] = await Promise.all([
      bridge.price.data(),
      bridge.price.statsPt(),
      fetch('data/names-pt.json')
        .then((r) => r.json())
        .catch(() => ({})),
    ]);
    if (!en.ok) return en.error;
    if (!pt.ok) return pt.error;
    const tradeNames = buildNameMap(en.data.items as never, pt.data.items as never, en.data.static as never, pt.data.static as never);
    this.dicts = buildDicts(names, buildStatMap(pt.data.stats as never, en.data.stats as never), tradeNames);
    this.ready.set(true);
    return null;
  }

  isPt(raw: string): boolean {
    return isPtItemText(raw);
  }

  /** Texto em inglês; se o texto não é português, ou os dicionários ainda não carregaram, devolve como veio. */
  translate(raw: string): string {
    this.ready(); // quem lê dentro de um computed relê quando os dicionários chegam
    return this.dicts && isPtItemText(raw) ? translateItemText(raw, this.dicts) : raw;
  }
}
