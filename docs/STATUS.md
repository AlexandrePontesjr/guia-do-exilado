# Estado do projeto

Última atualização: 27/11/2026 · versão 0.1.0

Este arquivo registra o que já foi migrado do Exile-UI (AutoHotkey) para o Guia do Exilado
(Angular + Electron), o que falta e as limitações conhecidas. Atualize-o a cada entrega.

## Migração dos módulos do Exile-UI (só PoE2)

| Módulo do Exile-UI | Arquivo de referência | Situação | Onde está aqui |
| --- | --- | --- | --- |
| Act-Tracker (guia, areaIDs, condições) | `leveling tracker.ahk` | ✅ Migrado (guia próprio) | `GuideEngine`, `public/data/guide.json` |
| Leitura do Client.txt | `client log.ahk` | ✅ Migrado | `electron/log-watcher.cjs`, `LogWatcherService` |
| Timer da campanha + CSV | `leveling tracker.ahk` (Timer) | ✅ Migrado e ampliado (pausa no hideout funciona) | `TimerService` |
| Indicador de nível da área | `leveling tracker.ahk` (Experience) | ✅ Migrado (fórmula do PoE2) | `LevelService` |
| Search-strings | `search-strings.ahk` | ✅ Reescrito sem leitura de tela | Página **Regex** (gemas + strings salvas) |
| Item info (item-checker) | `item-checker.ahk` | 🟡 Parcial: tiers, faixas, rolagem, prefixos/sufixos, links | `item-parser.ts`, janela `#/item` |
| Omnikey | `omni-key.ahk` | 🟡 Parcial: só item info | `electron/main.cjs` (omnikey) |
| Map-info | `map-info.ahk`, `map-info 2.txt` | ✅ Migrado: waystones, notas 0–4 por modificador, resumo do mapa | `map-parser.ts`, `map-info.service.ts`, página **Mapas** |
| Chat macros | `macros.ahk` | ⏳ Próximo | — |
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
  - Opcionais e league start configuráveis.
- **Item info**:
  - Ctrl+Alt+C ou omnikey (CapsLock) mostra o painel ao lado do cursor.
  - Links para poe2wiki, poe2db e Craft of Exile.
- **Map-info**:
  - Ao copiar um waystone, o painel mostra o resumo (revives, pack size, raridade, waystones) e os modificadores por grupo, coloridos pela nota.
  - Clicar num modificador muda a nota; a página **Mapas** ajusta todas.
- **Atalhos**: omnikey, etapa anterior/próxima, pausar cronômetro, mostrar/ocultar HUD (só ativos com o jogo em foco).
- **Diagnóstico**: `%APPDATA%\guia-do-exilado\debug.log`.

## Limitações conhecidas

- Guia: Ato 4 e Interlúdios são rascunho; Atos 1–3 escritos de memória, precisam de revisão em jogo.
- Atalhos globais não aceitam botões do mouse (limitação do Electron/RegisterHotKey).
- Item info ainda não mostra nível de item necessário por tier nem preço.
- Map-info: notas padrão são um ponto de partida; modificadores novos do jogo aparecem como "não reconhecidos" até o `map-mods.json` ser atualizado.
- O texto do item é lido no formato em inglês (cliente do jogo em inglês).
- O EXE não é assinado (aviso do SmartScreen na primeira execução).

## Próximos passos (ordem combinada)

1. **Chat macros**: comandos rápidos (`/hideout`, `/kingsmarch`, etc.), sempre colados pelo jogador ou enviados com uma tecla = uma mensagem.
2. **Minor QoL tools**: avaliar item por item do `qol tools.ahk` (alarme/timer, notas, etc.).

## Histórico de entregas

- **0.1.0**:
  - Act Tracker, HUD, cronômetro e CSV.
  - Regex (gemas + strings salvas).
  - Item info com omnikey e links.
  - Map-info (waystones) com notas por modificador.
  - Instalador e versão portátil.
