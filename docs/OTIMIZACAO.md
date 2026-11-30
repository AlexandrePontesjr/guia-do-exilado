# Otimização (RAM, CPU, GPU e tamanho)

Última revisão: 30/11/2026 (sobre a 0.5.5). Objetivo: o app ser leve em PC fraco, sem perder função nem fluidez.
Regra daqui para frente: **antes de criar uma janela, um temporizador ou uma animação contínua, ler a seção "Regras para não voltar a pesar"**.

## Como medir

Abrir o app com um perfil de teste (não mexe na config real) e somar a memória dos processos do Electron:

```powershell
$env:GDE_USER_DATA = "$env:TEMP\gde-perf"; npx electron .
# em outro terminal, depois de ~25 s:
Get-Process electron | Select Id, @{n='MB';e={[math]::Round($_.WS/1MB)}}
(Get-Process electron | Measure WS -Sum).Sum/1MB      # total
```

Ociosidade (CPU): somar `Get-Process electron | Measure CPU -Sum` duas vezes com 20 s de intervalo.

## Resultado (medido em 30/11/2026, app aberto, jogo fechado)

| | Antes | Depois |
| --- | --- | --- |
| Processos do Electron | 12 | 4 |
| RAM (soma dos processos, ~25 s após abrir, **sem o jogo aberto**) | ~1056 MB | ~425 MB (**−60%**; 4 processos; ao focar o jogo sobe ~320 MB, que é o preço de ter tudo pronto) |
| CPU ocioso (20 s) | 0,06 s (≈0,3%) | igual |

O gasto de CPU já era desprezível parado. O ganho foi de memória, vindo de **janelas criadas só quando precisam aparecer**.
Com o jogo aberto (HUD visível, checagem de preço) o consumo sobe um pouco; isso **não foi medido dentro do jogo**.

## O que mudou

Cada janela do Electron é um processo do Chromium (~80 MB). Antes, 9 janelas nasciam na abertura. Agora:

| Janela | Quando nasce | Observação |
| --- | --- | --- |
| Principal, HUD | Na abertura | A principal roda cronômetro e log; o HUD é o painel do jogo |
| **Item**, **Preço**, **Macros**, **Regex** | Quando o **jogo ganha o foco** (pré-aquecidas, ~1 s antes de qualquer atalho) | Fechadas depois de **3 min** sem o jogo em foco (`trackGameForOverlays`). Sem o jogo aberto, o app não gasta RAM com elas |
| Prévia do anúncio (preço) | Na 1ª checagem de preço | Fica criada; fecha junto com a de Preço |
| Widget **Alarme** / **Nota** | Quando há alarme/nota para mostrar | Sem alarmes/notas, a janela é fechada de novo (`evalWidgets`) |

**Sem atraso para o jogador:** como as janelas sobem quando o jogo ganha o foco, na hora do atalho já estão prontas. Só se o
atalho for apertado no primeiro segundo depois de focar o jogo há uma espera curta (a janela termina de carregar e aparece
sozinha; nada se perde). Isso **não foi testado dentro do jogo**.

Detalhes técnicos (`electron/main.cjs`):

- `whenOverlayReady(win, seletor)` espera a página montar (o componente já registrou os ouvintes) antes do primeiro evento;
  `openMacroMenu`/`openRegexMenu` ficaram assíncronos e têm trava (`macroBooting`/`regexBooting`) contra aperto repetido.
- **Serviço de rede no processo principal** (`NetworkServiceInProcess2`, `main.cjs`): um processo a menos, −55 MB. Conferido que preço, versão e live
  continuam respondendo (200). Testados e **descartados**: `--js-flags=--optimize-for-size` (−11 MB, mas deixa o JavaScript mais lento) e rodar a GPU
  no processo principal (risco: um travamento da placa de vídeo derrubaria o app inteiro).
- **Brilho do alarme tocando** (widget): era animação de `box-shadow` (repinta a cada quadro, enquanto o alarme não for dispensado); agora é a
  opacidade de um pseudo-elemento (só o compositor, sem repintar).
- O OBS continua recebendo o estado dos widgets mesmo sem a janela criada (`widgets:state` é publicado direto).
- Os snapshots de teste (`GDE_SNAPSHOT_MACROS`/`GDE_SNAPSHOT_REGEX`) criam a janela sob demanda; foram conferidos (menus renderizam).
- Limpeza: variável e import sem uso em `core/map-info.service.ts`.

## O que foi verificado e **não** precisou mexer

- **Temporizadores:** todos já eram econômicos. Os rápidos só existem enquanto necessários: 60 ms (preço visível), 40 ms (esperando
  o item copiado, até 1,5 s), 16 ms (arrasto de widget e cursor do OBS ligado), 20 ms (ESC segurado). Permanentes: 1 s (ambiente), 250 ms
  (foco do jogo), 100 ms (HUD longe do cursor; 25 ms só perto), 1 s e 250 ms (cronômetro/alarmes, este só roda se há alarme ou cronômetro ativo).
- **Animações contínuas (GPU):** só o ponto vermelho "ao vivo" (some com `prefers-reduced-motion`), o alarme tocando e o spinner da Economia
 . Nada animando parado. `backdrop-filter` só em 3 diálogos (Guias, Builds, Ajuda), que existem só quando abertos.
- **Assets (`public/`, 3,7 MB):** todos têm uso (artes de ato, capas de guias/builds, ícones). Imagens já em WebP. Nada para apagar.
- **Pacote do app:** `dist` tem ~6,6 MB; as páginas são carregadas sob demanda (chunks). `koffi` (única dependência de produção) pesa 1,9 MB.
  O instalador (~116 MB) é quase todo o próprio Electron/Chromium, já com idiomas reduzidos a pt-BR e en-US e compressão máxima.
- **Aceleração por hardware** já pode ser desligada em Configurações → Comportamento (PCs com GPU no limite).

## Testes de regressão feitos (30/11/2026)

- Todas as rotas da janela principal renderizam (campanha, atos, mapas, guias, builds, economia, profit, craft, ferramentas, regex, configurações).
- Janelas de overlay criadas sob demanda (item, preço + prévia, macros, regex) renderizam, uma por vez (juntas, a captura de tela falha por
  limitação do teste, não do app).
- Rede (preço, atualização, live) respondendo com o serviço de rede dentro do processo principal.
- **Não testado:** o aquecimento ao focar o jogo, o resultado com o jogo aberto, o brilho do alarme e o OBS (precisam do jogo/OBS).

## Descartar as abas da janela principal ao esconder (medido, **não feito**)

Ideia: construir cada aba só quando aberta e descartar ao esconder (ESC/minimizar). Já é assim no código: as abas são rotas
carregadas sob demanda e só existem enquanto a rota está aberta. O que cresce é o cache do Chromium, não o JavaScript (heap fica em
~10 MB): a janela principal vai de ~100 MB (Campanha) para ~190 MB depois de visitar Builds/Guias/Economia (imagens decodificadas).
Medido com o app aberto por CDP:

- Pedir liberação manual (`Memory.simulatePressureNotification`) depois de esconder: ~118 MB (−65 MB) no teste isolado, **mas** o Chromium já faz
  isso sozinho: ~30–40 s depois de a janela ficar escondida/minimizada o uso cai de ~170 para ~124 MB sem nenhum código nosso. Com o nosso gatilho
  de 15 s o ganho extra ficou em 0–25 MB e a reabertura de Builds decodificou as imagens um pouco mais devagar (119 ms contra 60 ms).
  Por isso **não foi mantido** (código a mais por pouco ganho, e a reabertura ficou mais lenta).
- Descartar a rota (navegar para uma página vazia ao esconder) custaria um redesenho completo ao reabrir (ESC segurado no jogo precisa abrir na hora).
- O GuideEngine, o cronômetro e a leitura do log têm de continuar vivos na janela principal (campanha/HUD); por isso ela nunca é destruída.

## Sobras e ideias que **não** foram feitas (e por quê)

- **Descarregar a janela principal escondida:** ela é a maior (~100 MB), mas roda o GuideEngine, o cronômetro e a leitura do log;
  destruí-la perderia o acompanhamento da campanha. Exigiria mover essa lógica para o processo principal (refatoração grande).
- **Portátil com compressão `maximum`:** o portátil descompacta o app a cada abertura; compressão menor abriria mais rápido, ao custo de
  um EXE maior. Não alterado.
- **Pasta `release-teste/`** (fora do Git) acumula builds antigos: ~10 GB em disco. Não afeta o app; pode apagar tudo, menos a versão mais nova.
- `shell.component.ts` injeta `tools`, `widgetSync` e `mapTracker` sem usar a variável **de propósito** (força a criação dos serviços); o
  `tsc --noUnusedLocals` aponta esses 3 e é esperado.

## Regras para não voltar a pesar

1. **Janela nova de overlay = criar sob demanda** (`whenOverlayReady`); se for de uso no jogo, aquecer em `trackGameForOverlays`.
2. **Temporizador novo**: só enquanto o recurso está ativo (como `priceWatch`), com `clearInterval` ao terminar. Nada abaixo de 250 ms permanente.
3. **Sem animação infinita** em tela que fica aberta; usar `prefers-reduced-motion`.
4. **Sem `backdrop-filter`/blur grande** em janelas transparentes do jogo.
5. **Imagem nova**: WebP e já no tamanho de uso. **Dependência nova de produção**: evitar; a janela principal não deve passar do orçamento de 1 MB inicial (`angular.json`).
6. Medir RAM e CPU ocioso com o roteiro acima antes e depois de mudanças grandes.
