# Estado do projeto

Última atualização: 01/12/2026 · versão **0.6.5** (notas em [releases/v0.6.5.md](releases/v0.6.5.md)); última Release publicada: **v0.6.5**

Em desenvolvimento: nada além da 0.6.5 (o que ainda não saiu fica em [releases/EM_DESENVOLVIMENTO.md](releases/EM_DESENVOLVIMENTO.md), hoje vazio). O que testar no jogo: [TESTES_PENDENTES.md](TESTES_PENDENTES.md).

Este arquivo é o ponto de partida para retomar o trabalho (inclusive num chat novo). **Mantenha-o curto (até ~70 linhas)**: o que
não for "estado atual" tem lugar próprio, listado em "Onde está cada coisa".

> Em desenvolvimento (branch `feat/trade-market`, pós-0.5.3): **Ferramentas → Mercado** (busca padrão detalhada no Trade 2 com construtor de filtros, buscas salvas em `trade-searches.json`, extensão opcional Chrome/Edge em `extension/` via `127.0.0.1` para teleporte em 1 clique ao hideout) e **modal no jogo (`F7` padrão, editável em Configurações → Atalhos)** em `#/trade-quick` (arrastável pela barra superior com posição salva em `widgets.json`, lista de buscas salvas, atalhos para pesquisar de novo, editar inline, abrir no site, abrir `/live` no navegador, remover e comprar/teleportar). O WebSocket em Service Worker foi descartado após bloqueio `403`; no lugar dele, a extensão espelha passivamente pela aba `/live` aberta no navegador (`page-hook.js` + `content.js`) os itens novos para a aba **Ao vivo** do Mercado e da modal `F7`, com som opcional e teleporte sem Alt-Tab.

## Para retomar rápido

1. **A última Release é a v0.6.5** (portátil + instalador; tag `v0.6.5` no commit da versão). Código e docs estão em `main`. Próxima versão:
   só quando o autor pedir. Este chat ficou para **caçar bugs** (relatos de jogadores); as melhorias são tratadas em outro chat.
2. **Subir só quando o autor mandar.** Fluxo: varredura de privacidade → commit (identidade `zahduk`, termina com a linha
   `Co-Authored-By` pedida pelo ambiente) → `git push origin main` → `scripts/publish-release.ps1 -Tag vX.Y.Z -NotesFile docs/releases/vX.Y.Z.md`
   (envia o portátil e o instalador; o script envia uma cópia, então funciona mesmo com o EXE aberto). Detalhes em [REGRAS](REGRAS.md).
3. **EXE de teste**: `npm run dist:teste` gera em `release-teste/` sem mexer na versão. **Não suba o número da versão a cada teste**:
   só quando o autor pedir uma versão. Confira o log do build (não só o fim) e a data dos arquivos gerados: já houve build com erro que deixou o portátil antigo.
4. **Testar sem tocar na config real**: `GDE_USER_DATA=<pasta> GDE_SNAPSHOT_DIR=<pasta> GDE_SNAPSHOT_ROUTES=campanha,regex npx electron .`
   captura as janelas em PNG (ver [ARQUITETURA](ARQUITETURA.md)). Há também uma simulação do `GuideEngine` (serviços falsos) usada
   para validar respawn, troca de personagem e sincronização; os cenários estão em [funcionalidades/guide-engine.md](funcionalidades/guide-engine.md).
5. **Nada foi testado dentro do jogo** desde a 0.3.8 (a checagem de preço foi validada só com buscas reais fora do jogo e capturas).
   O que o autor precisa conferir está em [TESTES_PENDENTES.md](TESTES_PENDENTES.md).

## Em desenvolvimento (sem número)

- **Mercado e modal `F7` (`feat/trade-market`):** atalho `F7` (e edição em Configurações → Atalhos), arrasto/duplo clique da modal, buscas salvas, editor rápido inline, edição avançada, busca padrão com e sem extensão no Chrome/Edge, espelhamento da aba `/live` aberta no navegador (aba **Ao vivo**, som e abertura automática no `F7` ao pingar) e teleporte 1-clique ao hideout.
- A 0.6.5 está publicada; o que vier depois entra em [releases/EM_DESENVOLVIMENTO.md](releases/EM_DESENVOLVIMENTO.md). Regras de trabalho:
pedir ao autor **textos reais copiados do jogo** antes de mexer em price check, leitura de item, regex ou idioma; "PoE Overlay" é o app de **PoE 2 instalado no PC do autor**
(`%LOCALAPPDATA%\Programs\PoE Overlay II Standalone`, referência de comportamento; não copiar código). A issue #3 (cliente em português) está atendida (tradutor de item desde a 0.5.4,
runas e pedras-guia confirmadas com textos reais em 01/12/2026); falta o autor confirmar no jogo e responder na issue.
Capturas da janela de preço sem o jogo: `GDE_SNAPSHOT_PRICE=<arquivo do item> GDE_SNAPSHOT_PRICE_WAIT=15000` (ver ARQUITETURA).

## Bugs em investigação

- **Selo da live (corrigido, falta confirmar numa live de verdade):** o robô do GitHub Actions rodava a cada 4–9 h e o app mostrava
  offline. Agora o app lê o **Cloudflare Worker** do autor (`https://guia-twitch-status.zahduk.workers.dev/`, código em
  [cloudflare/twitch-status/](../cloudflare/twitch-status/)) a cada 3 min, com o arquivo do GitHub como reserva (`WORKER_URL` em `electron/channel.cjs`).
  `docs/PRIVACIDADE.md` já foi atualizada. Se o selo não acender numa live, abrir o endereço do Worker e ver se há erro (README do Worker).
- **Atalhos / price check "não acontece nada" para 2 jogadores** (um no Discord, outro em mensagem), enquanto funciona para o autor e outros.
  Hipóteses: tecla já usada por outro programa (overlay da placa de vídeo, Discord, AHK), janela do jogo não reconhecida (título/classe),
  jogo rodando como administrador (o Guia precisaria de admin; o EE2 e o Awakened mostram um aviso, o Guia ainda **não detecta** isso),
  jogo em tela cheia exclusiva (overlays não aparecem; precisa ser janela sem bordas). A 0.5.4 já registra o motivo no `debug.log`
  (`%APPDATA%\guia-do-exilado\debug.log`: "atalho NÃO registrado", "jogo reconhecido por estratégia alternativa") e avisa em
  Configurações → Atalhos. **Próximo passo:** pedir o `debug.log` a quem continuar com o problema e perguntar se o jogo roda como
  administrador, em que modo de tela e se usa Steam/Epic/GeForce NOW.
  **Análise de um `debug.log` real (30/11/2026, versões 0.5.3→0.5.5):** o jogo foi reconhecido (`POEWindowClass`), a omnikey foi registrada
  (`ok:true`) centenas de vezes e não houve "atalho NÃO registrado", mas **nenhum** evento `omnikey` ou `item copiado` em horas (os
  cliques no HUD aparecem), ou seja, a tecla não chegou ao app. Hipótese mais forte: jogo como administrador (o Windows não entrega
  atalhos globais a um app comum quando a janela em foco é elevada). Também achou um bug, **corrigido sem versão**: o título de uma aba do
  Edge ("Path of Exile 2 1.0: ... - YouTube") era reconhecido como o jogo ("só título"); agora títulos com marca de navegador ou longos são ignorados.
  **Confirmado (30/11/2026):** o jogador rodou o jogo sem administrador e os atalhos funcionaram. Causa = jogo elevado; o app agora avisa (botão vermelho ! no topo e Configurações → Atalhos).
- **Cliente em português:** o formato real do Ctrl+Alt+C (cabeçalho `{ Modificador de Prefixo "X" (Nível: N) }`, "(aumentado)",
  "Requisitos") é suposição baseada nos textos do EE2; pedir cópias reais (item raro e waystone) e ajustar `item-lang.ts`. O `Client.txt`
  em português (linhas de nível e morte) também não foi verificado.

## Próximos passos

- **Simulador de Craft (Ferramentas → Craft, BETA, saiu na 0.6.0):** próximos passos no [funcionalidades/craft.md](funcionalidades/craft.md). Fase 1 (emulador): bancada com ícone da moeda no mouse, moedas (+Greater/Perfect), essências, presságios (Sinistral/Dextral, Whittling, Greater), pool com chances e gasto em poe.ninja. Como funciona e o que falta (Profanar/Revelar, Vaal, importar item, calculadora, simulador): [funcionalidades/craft.md](funcionalidades/craft.md); estudo do Craft of Exile 2: [ESTUDO_CRAFT.md](ESTUDO_CRAFT.md).
- **Testes no jogo adiados pelo autor** (30/11/2026): tudo o que está em [TESTES_PENDENTES.md](TESTES_PENDENTES.md) (idioma do jogo automático, app em inglês, jogo não encontrado, administrador, pré-aquecimento das janelas, RAM no jogo) será feito depois.

- **Checagem de preço, próximas fases:** marcar enchants/anoints ("Allocates ..." com preço dos óleos, como o EE2), histórico de preço, ligas privadas (login), atalho extra de wiki. (Editor de runas e texto do item em português já existem.) A primeira versão saiu na 0.5.3; estudo do Exiled Exchange 2 em [ESTUDO_PRICE_CHECK.md](ESTUDO_PRICE_CHECK.md) (referência clonada em `_referencia\Exiled-Exchange-2`, fora do projeto).
- ~~Detectar jogo como administrador~~ (feito, sem versão: aviso em Configurações → Atalhos e `jogo como administrador` no `debug.log`); regex de vendedor/gemas em português (os padrões são do texto em inglês).
- **Coleções de regex por build**: trocar a coleção muda as favoritas do F6 e da Campanha (ideia do wireframe; fora das versões atuais).
- **Profit Calculator** e **Craft**: hoje só "em breve" dentro de Ferramentas (o autor ainda não definiu o que cada uma faz).
- **Atos 5 e 6** do poe2db, quando o jogo trouxer áreas e IDs.
- **Minor QoL tools** do `qol tools.ahk` que ainda faltam (alarme/timer e notas já foram feitos na 0.4.12; ver [migracao-exile-ui.md](migracao-exile-ui.md)).
- Aplicar o visual novo (linhas compactas, ícones) a outras páginas, se o autor aprovar.
- Os 2 guias pedidos estão prontos (Equipamentos na campanha; Defesas e resistências), e o Worker da live está publicado; as capas dos 3 guias novos já são as do autor.
- **Builds:** faltam, se o autor quiser, o `status` de atualização de cada build, um vídeo do Peuget2 para a Oil Barrage (hoje o vídeo é do J_Macc) e cadastrar a **Ice Shot Pathfinder**; ver [funcionalidades/builds.md](funcionalidades/builds.md).
- Novos guias para a aba Guias (Campanha, Endgame, Farm, Crafting, Economia).

## Onde está cada coisa

| Assunto | Arquivo |
| --- | --- |
| O que o app faz (visão do usuário) | [README](../README.md) |
| Como o código é organizado | [ARQUITETURA.md](ARQUITETURA.md) |
| Regras do projeto e como trabalhar | [REGRAS.md](REGRAS.md) |
| Segurança, privacidade, regras da GGG | [SEGURANCA.md](SEGURANCA.md) · [PRIVACIDADE.md](PRIVACIDADE.md) · [POLITICAS_GGG.md](POLITICAS_GGG.md) |
| O que existe em cada aba | [funcionalidades/visao-por-aba.md](funcionalidades/visao-por-aba.md) |
| Checagem de preço · GuideEngine · Guias · Builds | [checagem-preco](funcionalidades/checagem-preco.md) · [guide-engine](funcionalidades/guide-engine.md) · [guias](funcionalidades/guias.md) · [builds](funcionalidades/builds.md) |
| Simulador de Craft: como funciona · estudo do Craft of Exile 2 | [funcionalidades/craft.md](funcionalidades/craft.md) · [ESTUDO_CRAFT.md](ESTUDO_CRAFT.md) |
| Limitações conhecidas · otimização (RAM/CPU, regras para não pesar) | [LIMITACOES.md](LIMITACOES.md) · [OTIMIZACAO.md](OTIMIZACAO.md) |
| O que o autor ainda precisa testar no jogo | [TESTES_PENDENTES.md](TESTES_PENDENTES.md) |
| Migração dos módulos do Exile-UI | [migracao-exile-ui.md](migracao-exile-ui.md) |
| Histórico de versões e notas | [CHANGELOG.md](CHANGELOG.md) · `releases/` (inclui `EM_DESENVOLVIMENTO.md` e `NOTAS_TECNICAS_0.4-0.5.md`) |
| Outros | [TWITCH_STATUS.md](TWITCH_STATUS.md) · [ESTUDO_PRICE_CHECK.md](ESTUDO_PRICE_CHECK.md) · [ARTE_PROMPTS.md](ARTE_PROMPTS.md) |

Depois de cada entrega: atualizar este arquivo, `releases/EM_DESENVOLVIMENTO.md`, [TESTES_PENDENTES.md](TESTES_PENDENTES.md) e, se mudar a
estrutura do código, a ARQUITETURA.
