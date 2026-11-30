# Migração dos módulos do Exile-UI (só PoE2)

Movida do `STATUS.md`. Referência: Exile-UI (AutoHotkey, MIT) em https://github.com/Lailloken/Exile-UI.

| Módulo do Exile-UI | Situação | Onde está aqui |
| --- | --- | --- |
| Act-Tracker (guia, areaIDs, condições) | ✅ Migrado (guia próprio) | `GuideEngine`, `public/data/guide.json` |
| Leitura do Client.txt | ✅ Migrado | `electron/log-watcher.cjs`, `LogWatcherService` |
| Timer da campanha + CSV | ✅ Migrado e ampliado | `TimerService` |
| Indicador de nível da área | ✅ Migrado (fórmula do PoE2) | `LevelService` |
| Search-strings | ✅ Reescrito sem leitura de tela | Aba **Regex** |
| Item info (item-checker) | 🟡 Parcial: tiers, faixas, rolagem, prefixos/sufixos, links | `item-parser.ts`, `#/item` |
| Omnikey | 🟡 Parcial: só item info | `electron/main.cjs` |
| Map-info | ✅ Migrado e redesenhado (caveiras/estrelas) | aba **Mapas**, `map-info.service.ts` |
| Chat macros | ✅ Migrado e redesenhado | aba **Macros**, `#/macros` |
| (extra) Checagem de preço, modelo Exiled Exchange 2 | ✅ Primeira versão | `electron/trade.cjs`, `core/price/`, `price/` |
| Alarme/timer (contagem regressiva e cronômetro, com som) | ✅ 0.4.12 (falta testar no jogo) | aba **Ferramentas**, `tools.service.ts`; alarmes aparecem no rodapé do HUD |
| Bloco de notas | ✅ 0.4.12 | aba **Ferramentas → Notas** (salva em localStorage). Notas fixas na tela: não feitas |
| Statlas (atlas: mapas, chefes e estatísticas) | ✅ 0.4.13 sem OCR (falta testar no jogo) | aba **Mapas → Atlas**, `map-tracker.service.ts`, `public/data/atlas-maps.json`. Escolhe o mapa na lista ou segue o mapa atual (Client.txt); tempo e mortes por passada. Imagens de layout/chefe são opcionais (`public/atlas/<id>.webp`, `boss-<nome>.webp`) e **não** foram copiadas do Exile-UI (arte do jogo). Sem contagem de kills |
| Vaal Street (exchange e async trade) | ✅ Versão sem tela (0.4.14) | **Ferramentas → Trocas**: calculadora de razão e diário de compras/vendas com saldo, tudo preenchido à mão. Sem log automático nem repreço (dependiam de ler a tela) |
| Rune-Ninja e Stash-Ninja (preços sobre a tela) | ✅ Alternativa sem tela (0.4.14) | **Ferramentas → Preços**: tabela do poe.ninja por categoria (moedas, runas, núcleos de alma, essências...) em Divine/Exalted, com variação de 7 dias. O overlay sobre o inventário/stash não é feito (exigiria ler a tela) |
| Act-decoder, cheat sheets, map tracker, anoints, sanctum, lootfilter, seed-explorer, TLDR | ⬜ Não iniciado | — |
| Geartracker, PoB import, árvore de passivas | ⬜ Fora do escopo atual | — |
