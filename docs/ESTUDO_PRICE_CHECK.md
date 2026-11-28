# Estudo: checagem de preço (Exiled Exchange 2)

Resumo do que o [Exiled Exchange 2](https://github.com/kvan7/Exiled-Exchange-2) (EE2, licença MIT, fork do Awakened PoE Trade) faz e
de como fazer a nossa versão. Código lido em `_referencia/Exiled-Exchange-2` (pasta fora do projeto) (commit `cca3066`, fora do
projeto). Nada do EE2 foi copiado para cá.

## 1. Como o EE2 funciona (resumo em um parágrafo)

O jogador aperta uma tecla; o app manda **um Ctrl+C** ao jogo e lê o texto do item na área de transferência. Esse texto vira um
objeto (`ParsedItem`); a partir dele o app monta **filtros editáveis** (tipo, ilvl, qualidade, mods com faixa mín–máx, pseudo-mods
somados). O jogador marca/desmarca e o app faz a busca na **API de trade do site da GGG** (`/api/trade2/...`), mostra os anúncios mais
baratos e, para itens comuns (moedas, cartas, waystones), usa o **poe.ninja** para um preço de referência. Tudo roda num overlay.

## 2. Peças e como cada uma funciona

### 2.1 Captura do item (já temos)
- EE2: `uiohook-napi` simula Ctrl+C (com o "Ctrl+Alt" quando quer mods avançados), espera o texto aparecer na área de transferência
  (poll a cada 48 ms, limite de 500 ms), restaura o que havia antes (opcional, até 120 ms depois).
- Nós: já temos omnikey (`keybd_event`, um Ctrl+Alt+C), `startClipboardWatch` e `item-parser.ts`. **Não precisa de nada novo aqui**,
  só decidir se o preço usa a mesma tecla do item info ou uma tecla própria.

### 2.2 Parser do item (`renderer/src/parser/Parser.ts`, ~2.300 linhas)
- Divide o texto em seções por `--------`; uma lista de parsers (`parseGem`, `parseArmour`, `parseWeapon`, `parseMap`/waystone,
  `parseModifiers`, `parseSockets`…) consome cada seção no máximo uma vez.
- Acha o item no banco (`items.ndjson`: nome, base, categoria, ícone, tags de trade) e, quando não acha, tenta pela tradução ou pelos
  dados da própria API de trade.
- Os mods são ligados ao **id de stat do trade** (`explicit.stat_2582079000`) por *matchers* de texto com `#` no lugar dos números
  (`stats.ndjson`). Se o texto vem do cliente em português, isso é resolvido pelo `stats.ndjson` da língua (ver 2.4).
- Detecta o idioma do cliente pelas linhas `Item Class:` / `Rarity:` (em PT: `Classe do Item:` / `Raridade:`).
- Nosso `item-parser.ts` (255 linhas) já divide seções e entende mods avançados/tiers, mas **não liga mods a ids de trade**. Essa é a
  maior peça que falta.

### 2.3 Filtros (`price-check/filters/`)
- `create-item-filters.ts` (tipo/ilvl/qualidade/sockets/corrupted/etc.) e `create-stat-filters.ts` (um filtro por mod).
- Regras de padrão: mods explícitos só vêm **marcados se forem tier ≤ 2**; implícitos/enchant sempre marcados; a faixa vem do roll
  com uma **pequena folga** (`searchStatRange`, % configurável) para achar itens parecidos, em vez do valor exato.
- **Pseudo-mods** (`filters/pseudo/`): somam resistências elementais, vida, atributos, etc. num filtro único (`pseudo.pseudo_…`).
- O jogador ajusta tudo na janela; o botão pesquisa de novo.

### 2.3.1 Corpo da busca (`createTradeRequest`, ~700 linhas)
```json
{ "query": { "status": {"option": "securable"}, "name": "...", "type": "...",
             "stats": [{"type":"and","filters":[{"id":"explicit.stat_123","value":{"min":10},"disabled":false}]}],
             "filters": { "type_filters": {...}, "equipment_filters": {...}, "misc_filters": {...},
                          "trade_filters": {"filters": {"price": {"option": "exalted"}}} } },
  "sort": { "price": "asc" } }
```
`listingType`: `securable` (padrão: instant buyout + online), `available`, `online`, `any`. Há `collapse` (agrupa vendedores) e `indexed`
(listado há quanto tempo).

### 2.4 Dados do jogo (`dataParser/`, Python)
- Baixa do próprio site (`/api/trade2/data/filters|stats|items|static`, com `cloudscraper` por causa do Cloudflare) **em cada idioma**
  (inclusive `br.pathofexile.com` para português), cruza com as tabelas do jogo (tiers, tags) e gera `items.ndjson` (~1,7 MB) e
  `stats.ndjson` (~0,9 MB) por língua. O repositório já traz o resultado pronto em `renderer/public/data/pt/` (MIT).
- Para nós: dá para **gerar nosso próprio pacote** a partir desses 4 endpoints (sem a parte das tabelas do jogo, que só dá tiers —
  o tier já vem do Ctrl+Alt+C que lemos). Menos dado, bem menos trabalho.

### 2.5 Chamadas ao site da GGG (`trade/pathofexile-trade.ts`, `common.ts`, `proxy.ts`)
| Chamada | Uso |
| --- | --- |
| `GET /api/trade2/data/leagues` | ligas disponíveis |
| `POST /api/trade2/search/{liga}` | cria a busca → `{id, result:[ids], total}` |
| `GET /api/trade2/fetch/{id1,id2…(até 10)}?query={id}` | detalhes dos anúncios (preço, vendedor, data, status) |
| `POST /api/trade2/exchange/{liga}` | mercado de moedas/itens "bulk" (`have`/`want`) |

- Tudo passa por um **proxy no processo principal** (`net.request` do Electron, com cookies da sessão, só para hosts da lista
  branca: sites da GGG, `poe.ninja`, `poeprices.info`, o servidor do autor). O renderer não fala direto com a internet.
- **Rate limit** (parte mais importante): `RateLimiter` de janela deslizante; a cada resposta lê `x-rate-limit-rules`,
  `x-rate-limit-<regra>` e `-state` e **ajusta os limites do cliente** ao que o servidor informa (somando uma folga
  `apiLatencySeconds`). Se a espera estimada passa de **1,5 s**, **não enfileira**: mostra "Tente de novo em N segundos".
  Valor inicial: 1 requisição a cada 5 s por tipo (search/fetch/exchange).
- **Cache** de 300 s por busca (hash da consulta) e por lote de ids; invalida quando muda a moeda base.
- Busca e fetch: 1ª busca → primeiros 20 resultados (2 fetchs em paralelo) → depois sob demanda, em lotes de 10, até 100.
  Agrupa anúncios repetidos do mesmo vendedor.
- **Atraso artificial de 900 ms** antes de mostrar a lista (`artificialSlowdown`): evita rajada de buscas ao passar o mouse.
- Preço normalizado: converte a moeda do anúncio para a "moeda núcleo" (Exalted/Chaos) e Divine usando o poe.ninja.

### 2.6 Preços de referência (`background/Prices.ts`, poe.ninja)
- Moedas, fragmentos, cartas, gemas, únicos: preço vem do **poe.ninja**, taxas de câmbio (`rates`), histórico (sparkline).
- **Atenção:** o EE2 **não chama o poe.ninja direto**: lê `api.exiledexchange2.dev/proxy/<liga>/overviewData.json`, um servidor do
  autor que agrega o poe.ninja e serve JSON compacto (+ `namespaceMap.json`, `item-drop.json`). Dependemos de algo assim ou
  falamos direto com o poe.ninja (ver riscos).
- Atualiza a cada 31 min e só se o jogador pediu preço nos últimos 20 min.

### 2.7 Previsão de raros (`price-prediction/poeprices.ts`)
- Envia o **texto do item em base64** ao `poeprices.info` (modelo de ML) e mostra faixa de preço + confiança. Opcional. (Obs.: um comentário no código do EE2 indica
  que o poeprices.info ainda não suporta PoE 2.) **Descartar:** manda o texto do item a um terceiro.

### 2.8 Janela e atalhos
- Overlay único em tela cheia (Electron), com widgets; atalhos: `Ctrl+D` (fecha ao tirar o mouse), `Ctrl+Alt+D` (fixa), `Alt+W` (wiki).
- Janela de preço: seção de filtros à esquerda/centro, resultados embaixo; busca "exata" e "relaxada" (só base/categoria).
- Item editor (adicionar runas/augments e ver o efeito no preço), liga de itens relacionados, links "abrir no site de trade".

## 3. Licença e política

- **EE2 é MIT** (© 2020 Alexander Drozdov, fork de Awakened PoE Trade): podemos usar ideias e até trechos desde que mantenhamos o
  aviso de copyright e os créditos, igual fazemos com o Exile-UI. O `NOTICE.md`/Sobre precisa ganhar EE2 e Awakened PoE Trade.
- O **AI_POLICY.md do EE2 só vale para contribuições ao repositório deles** (proíbe colar código gerado por IA lá). Não nos
  impede de estudar nem de escrever o nosso, mas **evitamos copiar blocos**: a implementação será nossa, no nosso estilo (Angular,
  serviços), usando o EE2 como referência de comportamento.
- GGG: o FAQ do EE2 resume a regra usada pela comunidade: **uma ação no servidor por tecla**, sem mexer no cliente do jogo. A busca de
  preço é uma requisição ao **site** (não ao servidor do jogo), uma por aperto de tecla, respeitando os rate limits informados
  nos cabeçalhos. Não há aprovação oficial de nenhum app; deve entrar na `SEGURANCA.md`.

## 4. O que muda para o Guia

| Hoje | Com preço |
| --- | --- |
| "O programa não envia dados a lugar nenhum" | Passa a enviar **a consulta de busca** (filtros/mods do item) ao site da GGG e a consultar o poe.ninja. Precisa de **tecla própria**, **aviso** e **opção de desligar**; `PRIVACIDADE.md` muda (e já está desatualizada em "selo pode ser desligado") |
| Overlay HUD/popups só leem | Primeiro overlay que faz requisições; vão pelo processo principal (lista branca de hosts, como o EE2) |
| Nome dos itens/mods em inglês (cliente EN) | Preço exige ligar texto → id de trade; o `stats` da língua do cliente resolve PT também |

## 5. Proposta de arquitetura (nossa)

**Processo principal (`electron/`)**
- `trade-client.cjs`: `net.request` só para uma lista de hosts (GGG e poe.ninja), `User-Agent` claro do app, cookies de sessão, leitura de
  `x-rate-limit-*`, fila com limite e "tente em N s", cache de 5 min.
- Cache em disco do pacote de dados (stats/items/static da língua), atualizado quando a versão do jogo/liga muda.

**Angular (`src/app/`)**
- `core/trade-data.service.ts`: carrega `stats`/`items`/`static`; índice de matchers (`# to maximum Life` → ids).
- `core/price-check/`: `item-to-query.ts` (item → filtros padrão), `pseudo.ts`, `trade.service.ts` (search → fetch, agrupamento),
  `ninja.service.ts` (preço de referência), `currency.ts` (conversão Exalted/Divine/Chaos).
- Overlay `#/price`: janela do item (mesmo visual do popup de item) + filtros + lista. Aba **Preço** (ajustes, liga, moeda núcleo,
  histórico de buscas).

**Atalhos:** tecla própria (sugestão `Ctrl+D`, a mesma do EE2), opção "fixar janela".

## 6. Plano em fases

1. **Base:** liga + pacote de dados (stats/items) + `trade-client` com rate limit + preço **de moeda/fragmentos/cartas** pelo mercado de
   moedas (`/exchange`, não precisa de filtros) e pelo poe.ninja. Resolve "quanto vale isso?" para o que mais se usa.
2. **Itens únicos e gemas:** busca por nome/base + ilvl/qualidade/nível; lista de anúncios.
3. **Raros e mágicos:** filtros por mod (ligação texto→id), faixas com folga, pseudo-mods (resistências, vida, atributos), tier.
4. **Waystones:** juntar o preço ao Map-info que já temos.
5. **Extras:** item editor (runas), histórico de preço (sparkline), links para o site de trade.

## 7. Riscos e decisões em aberto

1. **Cloudflare/403:** o EE2 usa os cookies da sessão do Electron e a `User-Agent` do Chromium; sem isso o site recusa. Precisamos testar
   com um EXE real (não dá para validar só em simulação).
2. **poe.ninja:** sem API oficial para PoE 2; o EE2 usa um servidor próprio. Opções: (a) chamar o poe.ninja direto (frágil), (b) usar o
   mercado de moedas da própria GGG (`/exchange`) para moedas, (c) manter um JSON público no nosso repositório, como o selo da live.
3. **Dados por língua:** o app lê texto do item **só em inglês** hoje; o EE2 já cobre PT (Classe do Item/Raridade). Vale suportar
   cliente em PT já na ligação com os ids.
4. **Liga:** ligas e privadas (precisa login no navegador interno no EE2). Primeira versão: ligas públicas.
5. **Responsabilidade com a GGG:** manter exatamente uma consulta por tecla, atraso de 900 ms antes de mostrar resultados, sem busca
   automática ao passar o mouse.
6. **Esforço:** o EE2 tem ~19 mil linhas só no price check. Faseado (acima) a fase 1 é pequena; a fase 3 é a grande.

## 8. Créditos a acrescentar

Exiled Exchange 2 (kvan7, MIT), Awakened PoE Trade (SnosMe, MIT), poe.ninja, RePoE; texto do aviso de copyright do EE2 no `NOTICE.md`.
