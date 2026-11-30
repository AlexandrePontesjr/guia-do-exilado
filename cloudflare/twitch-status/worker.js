/**
 * Cloudflare Worker: status da live do canal para o selo do rodapé do Guia do Exilado.
 *
 * Consulta a API oficial da Twitch (Helix) e devolve um JSON pequeno com só campos públicos:
 *   { "live": true|false, "title": "...", "game": "...", "viewers": 0, "updated": "2026-11-30T03:00:00.000Z" }
 * É o mesmo formato que o app já lê. A resposta fica em cache por ~45 s, então a Twitch é consultada
 * no máximo algumas vezes por minuto, não importa quantas pessoas usem o app.
 *
 * Segredos (configurados no painel da Cloudflare, NUNCA no código):
 *   TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET
 * Variável opcional: TWITCH_CHANNEL (padrão: zahduk).
 *
 * O app não envia nada ao Worker além do pedido GET comum (sem dados do usuário).
 */

const CACHE_SECONDS = 45;
const DEFAULT_CHANNEL = 'zahduk';

/** Token da Twitch guardado na memória do Worker enquanto ele estiver ativo. */
let token = { value: '', expires: 0 };

async function getToken(env) {
  if (token.value && Date.now() < token.expires) return token.value;
  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.TWITCH_CLIENT_ID,
      client_secret: env.TWITCH_CLIENT_SECRET,
      grant_type: 'client_credentials',
    }),
  });
  if (!res.ok) throw new Error('token HTTP ' + res.status);
  const data = await res.json();
  if (!data.access_token) throw new Error('token sem access_token');
  // Renova 5 min antes de vencer.
  token = { value: data.access_token, expires: Date.now() + Math.max(60, (data.expires_in || 3600) - 300) * 1000 };
  return token.value;
}

async function queryStatus(env) {
  const channel = (env.TWITCH_CHANNEL || DEFAULT_CHANNEL).toLowerCase().replace(/[^a-z0-9_]/g, '');
  const url = 'https://api.twitch.tv/helix/streams?user_login=' + encodeURIComponent(channel) + '&first=1';
  let res = await fetch(url, { headers: { 'Client-Id': env.TWITCH_CLIENT_ID, Authorization: 'Bearer ' + (await getToken(env)) } });
  if (res.status === 401) {
    // Token invalidado: pede outro uma vez.
    token = { value: '', expires: 0 };
    res = await fetch(url, { headers: { 'Client-Id': env.TWITCH_CLIENT_ID, Authorization: 'Bearer ' + (await getToken(env)) } });
  }
  if (!res.ok) throw new Error('streams HTTP ' + res.status);
  const data = await res.json();
  const s = (data.data || []).find((x) => x && x.type === 'live');
  return {
    live: !!s,
    title: s ? String(s.title || '').slice(0, 140) : '',
    game: s ? String(s.game_name || '').slice(0, 80) : '',
    viewers: s ? Number(s.viewer_count) || 0 : 0,
    updated: new Date().toISOString(),
  };
}

const json = (body, status, cache) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache ? 'public, max-age=' + CACHE_SECONDS : 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
    if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) return json({ error: 'segredos nao configurados' }, 500, false);

    // Uma única chave de cache, qualquer que seja o caminho/parâmetros do pedido.
    const cache = caches.default;
    const key = new Request('https://twitch-status.invalid/status.json');
    const hit = await cache.match(key);
    if (hit) return hit;

    try {
      const res = json(await queryStatus(env), 200, true);
      ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch (err) {
      // Não guarda erros em cache; o app trata como "offline" e tenta de novo no próximo ciclo.
      return json({ error: String((err && err.message) || err).slice(0, 120) }, 502, false);
    }
  },
};

// Permite testar a lógica fora da Cloudflare (node --test).
export { queryStatus };
