# Estado do projeto

Última atualização: 27/11/2026 · versão 0.3.0

Este arquivo registra o que já foi migrado do Exile-UI (AutoHotkey) para o Guia do Exilado
(Angular + Electron), o que falta e as limitações conhecidas. Atualize-o a cada entrega.

## Migração dos módulos do Exile-UI (só PoE2)

| Módulo do Exile-UI | Arquivo de referência | Situação | Onde está aqui |
| --- | --- | --- | --- |
| Act-Tracker (guia, areaIDs, condições) | `leveling tracker.ahk` | ✅ Migrado (guia próprio) | `GuideEngine`, `public/data/guide.json` |
| Leitura do Client.txt | `client log.ahk` | ✅ Migrado | `electron/log-watcher.cjs`, `LogWatcherService` |
| Timer da campanha + CSV | `leveling tracker.ahk` (Timer) | ✅ Migrado e ampliado (pausa no hideout funciona) | `TimerService` |
| Indicador de nível da área | `leveling tracker.ahk` (Experience) | ✅ Migrado (fórmula do PoE2) | `LevelService` |
| Search-strings | `search-strings.ahk` | ✅ Reescrito sem leitura de tela | Página **Regex**: vendedor (bases e mods, como o poe2.re) + strings salvas |
| Item info (item-checker) | `item-checker.ahk` | 🟡 Parcial: tiers, faixas, rolagem, prefixos/sufixos, links | `item-parser.ts`, janela `#/item` |
| Omnikey | `omni-key.ahk` | 🟡 Parcial: só item info | `electron/main.cjs` (omnikey) |
| Map-info | `map-info.ahk`, `map-info 2.txt` | ✅ Migrado: waystones, notas 0–4 por modificador, resumo do mapa | `map-parser.ts`, `map-info.service.ts`, página **Mapas** |
| Chat macros | `macros.ahk` | ✅ Migrado: tecla do hideout + menu de até 9 comandos (mouse ou 1–9) | `electron/main.cjs` (chat macros), página **Macros** |
| Minor QoL tools | `qol tools.ahk` | ⏳ Próximo | — |
| Act-decoder (layouts de zona) | `act-decoder.ahk` | ⬜ Não iniciado | — |
| Cheat sheets | `cheat sheets.ahk` | ⬜ Não iniciado (usa leitura de tela no original) | — |
| Map tracker | `map tracker.ahk` | ⬜ Não iniciado | — |
| Stash-ninja / rune-ninja | `stash-ninja.ahk`, `rune-ninja.ahk` | ⬜ Não iniciado | — |
| Anoints, sanctum, exchange, lootfilter, statlas, seed-explorer, TLDR tooltips | vários | ⬜ Não iniciado | — |
| Geartracker, PoB import, árvore de passivas | `leveling tracker.ahk` | ⬜ Fora do escopo atual | — |

## O que existe hoje

- **Janela principal**: Campanha (abas de ato, cartão da etapa, linha do tempo, cronômetro), Regex, Configurações.
- **HUD** (overlay):
  - Compacto e legível, com arraste pela alça ⋮⋮.
  - Só aparece com o PoE2 em foco e em área de campanha; some no login, no atlas e no hideout.
- **Guia**:
  - Avança ao entrar na área de destino.
  - Sincroniza pelo ato ao abrir o app ou trocar de personagem.
  - Opcionais aparecem embaixo do passo principal (na Campanha e no HUD), sem virar passo à parte; league start configurável.
- **Item info**:
  - Ctrl+Alt+C ou omnikey (CapsLock) mostra o painel ao lado do cursor.
  - Links para poe2wiki, poe2db e Craft of Exile.
- **Map-info**:
  - Ao copiar um waystone, o painel mostra o resumo (revives, pack size, raridade, waystones) e os modificadores por grupo, coloridos pela nota.
  - Clicar num modificador muda a nota; a página **Mapas** ajusta todas.
- **Chat macros**: tecla do hideout (`/hideout`) e menu ao lado do cursor com até 9 comandos editáveis na página **Macros**; teclas sem padrão, definidas pelo jogador.
- **Atalhos**: omnikey, etapa anterior/próxima, pausar cronômetro, mostrar/ocultar HUD (só ativos com o jogo em foco).
- **Atualizador**: confere a última Release do GitHub ao abrir e a cada 6 h; a versão instalada se atualiza e reabre, a portátil baixa o novo EXE na mesma pasta e o abre. Confere tamanho e SHA-256.
- **Idioma**: app em português ou inglês; nomes do jogo (áreas, classes, bases, únicos) em inglês, português ou os dois, com tradução do poe2db.
- **Guia com recompensas**: cada passo mostra a recompensa oficial da missão (poe2db), com ícone e nome EN/PT; opcionais mostram a recompensa em ícones no HUD. Ícones próprios (gemas, ouro, livro, patuá, runa, anel, waypoint, portal, checkpoint...).
- **Idioma dos nomes**: inglês (como no cliente) ou português; no modo português o texto do guia também troca áreas, chefes e itens pelos nomes oficiais em pt-BR.
- **Janela por cima do jogo**: segurar ESC com o PoE2 em foco abre o Guia por cima do jogo; ao clicar no jogo ele volta para a barra de tarefas. Começa minimizado.
- **Morte não avança o guia**: o renascimento depois de "has been slain" é ignorado.
- **Diagnóstico**: `%APPDATA%\guia-do-exilado\debug.log`.

## Limitações conhecidas

- Guia: o selo "rascunho" saiu do Ato 4 e dos Interlúdios (rota conferida com o poe2db, sem teste em jogo). Interlúdios (= "Act 6" do poe2db: Refuge, Khari Bazaar, Glade) ganharam os chefes de cada área (poe2db), mas o poe2db não lista as missões deles. O "Act 5" (Oriath) do poe2db não tem lista de áreas/IDs: fica de fora até o jogo trazer os dados.
- Atalhos globais não aceitam botões do mouse (limitação do Electron/RegisterHotKey).
- Item info ainda não mostra nível de item necessário por tier nem preço.
- Map-info: notas padrão são um ponto de partida; modificadores novos do jogo aparecem como "não reconhecidos" até o `map-mods.json` ser atualizado.
- O texto do item é lido no formato em inglês (cliente do jogo em inglês).
- Tradução PT dos **textos dos modificadores** ainda não existe: o poe2db carrega esses textos por JavaScript; precisa de outra fonte de dados. Nomes de áreas, classes, bases e únicos já são bilíngues.
- O guia da campanha só existe em português; no modo English a interface muda, os passos não.
- O EXE não é assinado (aviso do SmartScreen na primeira execução); o autor envia cada versão à Microsoft.

## Próximos passos (ordem combinada)

0. **Atualizar a campanha para a versão atual do jogo**: o poe2db já lista Ato 5 (Oriath) e Ato 6; o guia ainda usa os Interlúdios antigos.

1. **Minor QoL tools**: avaliar item por item do `qol tools.ahk` (alarme/timer, notas, etc.).

## Histórico de entregas

- **Próxima (local, 0.3.6 a 0.3.8)**: aba Regex minimalista (grupos expansíveis, busca de modificadores, sugestões por equipamento, resumo fixo à direita com a regex escondida; biblioteca em linhas compactas; Minhas Regex com Acesso rápido na ordem do F6 e demais buscas); tamanho do texto do app em Configurações (padrão 110%). Map-info refeito: 3 caveiras (perigo) e 3 estrelas (interesse), em 3 abas (Classificação, Busca de waystones, Perfis e overlay); config v7 migra as estrelas antigas (2 → 3 estrelas). HUD: sem encaminhamento de mouse na janela transparente (acerto por posição) e arrasto mais leve, para tirar o engasgo ao passar o mouse. respawn/recarga da mesma área não avança o guia; troca de personagem (também logo após morrer) atualiza o passo; opcional com área própria vira o objetivo do HUD; dica do vendedor no HUD; recompensas de chefes; menu rápido de regex (F6, lista/compacto/radial, submenu, ordem por arrastar, Ctrl+F+Ctrl+V); espelho do OBS mais leve. Verificado com o motor do guia simulado e snapshots no Electron; falta testar no jogo.
- **Antes (local)**: link para o OBS (Fonte de Navegador) que espelha as janelas do Guia (HUD, popups de item/waystone, macros e o app aberto com ESC), cada uma na posição certa e só enquanto visível; servidor local em 127.0.0.1 com chave. Testado no Electron (HUD espelhado com transparência); falta testar no OBS de verdade e com item/macros/app.

- **0.3.3**:
  - Abas "Profit Calculator" e "Craft" reservadas ("em breve").
  - Rodapé: o "por Zahduk" saiu e entrou o selo do canal (ao vivo na Twitch ↔ YouTube). Robô `.github/workflows/twitch-status.yml` grava o status na branch `status` (segredos da Twitch já cadastrados; ver docs/TWITCH_STATUS.md).
  - Popups de item/waystone 30% menores; propriedades do waystone com estrela e mínimo.
  - Sem SignPath: o autor envia os EXEs à Microsoft; `release.yml` virou build manual de conferência.

- **0.3.2**:
  - Layout novo: navegação no topo, aba Campanha no estilo do mockup (quests à esquerda, área em destaque, barra de progresso do ato) e página **Atos** com o cronômetro.
  - Overlays escalam com a resolução (base 1080p) + ajuste de tamanho do HUD nas Configurações.
  - HUD começa encostado embaixo, no centro (como o Exile-UI).
  - Segurar ESC abre o Guia sem pausar o jogo; toque curto continua sendo ESC normal.
  - Nomes do jogo só em inglês ou só em português; ícones do Exile-UI; só recompensas importantes.
  - HUD mais estreito com texto bem maior; item info com texto maior.
  - Atalhos padrão: F5 = hideout, F3 = menu de macros.
  - Links do item info: wiki pela busca, poe2db da base e página de modificadores certa (ex.: Body_Armours_dex).
  - App roda escondido com ícone na bandeja; segurar ESC (250 ms, como o Exile-UI) abre o Guia sobre o jogo; o X só esconde.
  - Overlays em outra origem (gde://overlay): o zoom deles não mexe mais na janela principal (era por isso que o HUD ficava pequeno no jogo).
  - Map-info novo: resumo do perigo no overlay (resto em "Ver outros"), página com contadores, abas, perfis por build, exportar/importar e regex de waystones.
  - Frascos fora das recompensas importantes; página Atos ocupa a tela toda.
  - HUD: "(opcional)" antes das missões opcionais. Página Mapas dividida ~70/30, cada coluna com rolagem própria.
  - Regex: abas Criar / Biblioteca (buscas prontas por classe) / Minhas Regex (favoritos, coleções); "O que esta busca encontra?"; favoritas sugeridas na Campanha ao chegar na cidade.
  - Map-info com interesse de farm (estrelas: desejável/prioritário), perfis de farm separados dos de build (modelos Currency, Gold, Experience, Essence, Strongbox), valores mínimos (raridade, quantidade, pack size, monstros raros, waystones) e busca em 3 modos: evitar, encontrar e combinar. Tokens evitam as linhas extras dos mods atuais ("more Waystones found", "more Pack size"...), conferidas no poe2db.

- **0.3.0**:
  - Regex de vendedor (bases, defesa, raridade e modificadores) no lugar das gemas.
  - Recompensas oficiais das missões (poe2db) e ícones próprios no guia e no HUD.
  - Morte não avança mais o guia.
- **0.2.0**:
  - Atualizador automático (quem está na 0.1.0 precisa baixar a 0.2.0 manualmente uma vez).
  - Chat macros.
  - Opcionais do guia embaixo do passo principal, em vez de passos extras.
  - Item info compacto no visual do app; mods craftados, profanados e fraturados reconhecidos.
  - Idioma do app (pt-BR/English) e nomes do jogo em inglês + português (poe2db).
- **0.1.0**:
  - Act Tracker, HUD, cronômetro e CSV.
  - Regex (gemas + strings salvas).
  - Item info com omnikey e links.
  - Map-info (waystones) com notas por modificador.
  - Instalador e versão portátil.
