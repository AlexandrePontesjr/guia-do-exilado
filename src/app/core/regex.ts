/** Limite de caracteres da caixa de busca do jogo. */
export const SEARCH_LIMIT = 250;

function escapeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '.');
}

/**
 * Monta buscas por nome de gema e divide em partes de até 250 caracteres.
 * exact=true  → ^(nome.um|nome.dois)$   (casa só a linha do nome)
 * exact=false → nome.um|nome.dois
 */
export function buildGemSearches(names: string[], exact: boolean): string[] {
  const wrap = (body: string) => (exact ? `^(${body})$` : body);
  const overhead = wrap('').length;
  const parts: string[] = [];
  let cur: string[] = [];
  let len = 0;
  for (const raw of [...new Set(names)]) {
    const p = escapeName(raw);
    const add = (cur.length ? 1 : 0) + p.length;
    if (cur.length && overhead + len + add > SEARCH_LIMIT) {
      parts.push(wrap(cur.join('|')));
      cur = [];
      len = 0;
    }
    cur.push(p);
    len += (cur.length > 1 ? 1 : 0) + p.length;
  }
  if (cur.length) parts.push(wrap(cur.join('|')));
  return parts;
}
