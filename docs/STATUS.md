# Estado do projeto

Última atualização: 28/11/2026 · versão **0.4.3** (publicada no GitHub, com Release e EXEs)

Este arquivo é o ponto de partida para retomar o trabalho (inclusive num chat novo). Atualize-o a cada entrega.
Outros documentos: [README](../README.md) (o que o app faz) · [ARQUITETURA](ARQUITETURA.md) (como o código é organizado) ·
[REGRAS](REGRAS.md) (privacidade, git, anti-cheat, como trabalhar) · [SEGURANCA](SEGURANCA.md) · [PRIVACIDADE](PRIVACIDADE.md) ·
[TWITCH_STATUS](TWITCH_STATUS.md) · `docs/releases/` (notas de cada versão).

## Para retomar rápido

1. **A 0.4.3 está publicada** (inclui tudo de 0.3.9 a 0.4.3). Notas em [releases/v0.4.3.md](releases/v0.4.3.md). Qualquer
   trabalho novo começa de uma working tree limpa; use a próxima versão (0.4.4 ou 0.5.0) ao gerar EXEs de teste.
2. **Subir só quando o autor mandar.** Fluxo: varredura de privacidade → commit (identidade `zahduk`, termina com a linha
   `Co-Authored-By` pedida pelo ambiente) → `git push origin main` → `scripts/publish-release.ps1 -Tag vX.Y.Z -NotesFile docs/releases/vX.Y.Z.md`
   (envia o portátil e o instalador; o script envia uma cópia, então funciona mesmo com o EXE aberto). Detalhes em [REGRAS](REGRAS.md).
3. **EXE de teste**: `npm run dist` gera em `release/`. Se o EXE portátil da versão atual estiver aberto (o autor testa com ele),
   o build falha ou trava: suba o número da versão em `package.json` antes (foi assim de 0.3.9 a 0.4.3).
4. **Testar sem tocar na config real**: `GDE_USER_DATA=<pasta> GDE_SNAPSHOT_DIR=<pasta> GDE_SNAPSHOT_ROUTES=campanha,regex npx electron .`
   captura as janelas em PNG (ver [ARQUITETURA](ARQUITETURA.md)). Há também uma simulação do `GuideEngine` (serviços falsos) usada
   para validar respawn, troca de personagem e sincronização; os cenários estão descritos em "Guia" abaixo.
5. **Nada foi testado dentro do jogo** desde a 0.3.8. Lista do que o autor precisa conferir logo abaixo (e que pode revelar bugs na 0.4.3).

## Falta o autor testar no jogo

- Engasgo do HUD ao passar o mouse/arrastar (a causa provável, o `forward` do mouse, foi trocada por teste de posição).
- "Respawn at checkpoint" não avançar a missão; trocar de personagem (inclusive logo depois de morrer) atualizar o passo.
- Opcional com área própria (Mud Burrow, Venom Crypts, Azak Bog, Molten Vault) virando o objetivo do HUD e voltando ao sair.
- Menu rápido de regex (F6) perto do vendedor: lista compacta, submenu de buscas com mais de uma variação, Ctrl+F e Ctrl+V no campo de busca.
- Menu de macros (F3) no novo visual; hideout rápido (F5).
- Popup do waystone com caveiras e estrelas; busca de waystones no stash.
- Link do OBS (espelho das janelas do Guia) — o autor já testou a versão 0.3.5 e funcionou; falta conferir lag com o HUD novo.
- Campanha nova (progressão, recompensas, desempenho) com um personagem de verdade; recompensas marcadas pelo progresso.

## Migração dos módulos do Exile-UI (só PoE2)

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
| Minor QoL tools | ⏳ Próximo | — |
| Act-decoder, cheat sheets, map tracker, stash/rune-ninja, anoints, sanctum, exchange, lootfilter, statlas, seed-explorer, TLDR | ⬜ Não iniciado | — |
| Geartracker, PoB import, árvore de passivas | ⬜ Fora do escopo atual | — |

## O que existe hoje (visão por aba)

- **Campanha** (uma aba, quatro visões): *Progressão* (rota do ato + objetivo atual com a paisagem ao fundo, faixa de
  progresso por ato e cronômetro), *Recompensas* (32 bônus permanentes: 24 pontos passivos, 100 Spirit, resistências, vida/mana,
  escolhas e utilidades; dados em `public/data/campaign-bonuses.json`), *Desempenho* (cronômetro, tempos por ato, comparação com o
  melhor registro, CSV) e *Ajustes* (guia, cronômetro, HUD e atalhos de navegação).
- **Regex**: *Criar* (tudo visível em três painéis com ícones + resumo fixo à direita, "Marcar todas/Limpar" por grupo, classes de
  item incluindo espadas, machados e armadilhas), *Biblioteca* (linhas compactas), *Meus RegEx* (Acesso rápido na ordem do F6 e
  demais buscas), *Ajustes* (tecla F6, só favoritas, fechar depois de escolher, lembrar a última, colar no campo de busca).
- **Mapas**: *Classificação* (3 caveiras de perigo, 3 estrelas de interesse, mínimos), *Busca de waystones*, *Perfis e overlay*
  (perfis de build e de farm, opções do overlay e **Item info/omnikey**).
- **Macros**: atalhos F3/F5, lista com ícone/descrição/comando e edição por linha, prévia do menu do jogo.
- **Configurações** (só o geral): idioma, tamanho do texto do app (padrão 110%), log do jogo, janela (ESC, iniciar escondido), selo do
  canal, link do OBS, atualizações, segurança e sobre.
- **Overlays**: HUD (com dica do vendedor, opcional por área, recompensas de chefes), popup de item/waystone, menu de macros e menu
  rápido de regex (mesmo visual, sempre junto ao mouse), espelho do OBS.
- **Janela por cima do jogo**: segurar ESC abre o Guia sem pausar; app na bandeja; atualizador pelo GitHub; selo da live (Twitch/YouTube).

## Guia (regras do `GuideEngine`)

- Avança só ao entrar na área de destino do passo. Entrar de novo na **mesma área** (respawn, recarga) nunca avança.
- Depois da morte, a primeira área é o renascimento e não conta; a seleção de personagem (login) zera isso e libera voltar de ato.
- Outro personagem: pula para o ato/passo dele depois de um login ou ao abrir o app. Sincroniza poucas etapas à frente, ignorando
  cidades e a área do próprio passo.
- Dados: Atos 1–4 e Interlúdios 1–3 sem selo de rascunho (rota conferida com o poe2db, sem teste em jogo). Os Interlúdios ganharam
  os chefes de cada área; o poe2db não lista as missões deles. O "Act 5" (Oriath) do poe2db não tem lista de áreas/IDs e fica de fora.

## Limitações conhecidas

- Atalhos globais não aceitam botões do mouse (limitação do Electron).
- Item info ainda não mostra nível de item necessário por tier nem preço.
- Map-info: modificadores novos do jogo aparecem como "não reconhecidos" até o `map-mods.json` ser atualizado.
- O texto do item é lido no formato em inglês (cliente do jogo em inglês).
- Tradução PT dos textos dos modificadores não existe (o poe2db os carrega por JavaScript).
- O guia da campanha e as recompensas permanentes só existem em português.
- Os nomes das classes de item da Regex vêm da lista que o Exile-UI usa para o texto copiado do jogo; se algum padrão não casar no
  vendedor, ajustar em `src/app/core/vendor-regex.ts`.
- O EXE não é assinado (aviso do SmartScreen); o autor envia cada versão à Microsoft.
- `poe.ninja` aparece nos créditos como fonte do futuro Profit Calculator; ainda não é usado.

## Próximos passos (ordem sugerida)

1. Corrigir o que aparecer nos testes da 0.4.3 no jogo.
2. **Coleções de regex por build**: trocar a coleção muda as favoritas do F6 e da Campanha (ideia do wireframe; fora das versões atuais).
3. **Profit Calculator** e **Craft**: hoje só abas "em breve" (o autor ainda não definiu o que cada uma faz).
4. **Atos 5 e 6** do poe2db, quando o jogo trouxer áreas e IDs.
5. **Minor QoL tools** do `qol tools.ahk` (alarme/timer, notas...).
6. Aplicar o visual novo (linhas compactas, ícones) a outras páginas, se o autor aprovar.

## Histórico de entregas

- **0.4.3** (publicada; inclui 0.3.9 a 0.4.3)
  - Campanha e Atos unificadas; Progressão em duas colunas com a paisagem do ato e faixa de progresso; Recompensas com os 32 bônus; Desempenho com fontes maiores.
  - Títulos repetidos removidos das páginas.
  - Regex "Criar" refeita (tudo visível, ícones, espadas/machados/armadilhas, "Marcar todas"); "Meus RegEx".
  - Menu rápido de regex só no estilo compacto, maior e sempre no mouse; menu de macros no mesmo padrão; aba Macros refeita.
  - Ajustes de cada função nas próprias abas; Configurações só com o geral; Segurança e Sobre reescritos.
- **0.3.8** (publicada): Map-info com caveiras/estrelas e abas; Regex minimalista; menu rápido F6; respawn e troca de personagem; opcional por área; dica do vendedor e recompensas de chefes no HUD; HUD sem `forward`; tamanho do texto do app; `publish-release.ps1` envia cópia do EXE.
- **0.3.5**: link do OBS que espelha as janelas do Guia (servidor local em 127.0.0.1 com chave).
- **0.3.4**: guia sem rascunho (Ato 4 e Interlúdios com chefes).
- **0.3.3**: abas Profit Calculator e Craft ("em breve"); selo Twitch/YouTube no rodapé; sem SignPath (o autor envia os EXEs à Microsoft); `release.yml` é só build manual de conferência.
- **0.3.2**: layout com navegação no topo; HUD e popups escalam com a resolução; segurar ESC abre o Guia; ícone na bandeja; atalhos padrão F5/F3.
- **0.3.0**: regex de vendedor; recompensas oficiais das missões (poe2db); morte não avança o guia.
- **0.2.0**: atualizador automático; chat macros; idioma do app e nomes do jogo (EN/PT).
- **0.1.0**: Act Tracker, HUD, cronômetro e CSV; Regex; Item info com omnikey; Map-info.
