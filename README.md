# Guia do Exilado

Companheiro de campanha para **Path of Exile 2**, em **português do Brasil**.
Ele lê o log do jogo, mostra a próxima etapa num overlay discreto, cronometra a run
por ato e gera buscas (regex) para colar no jogo.

Projeto open source (MIT), inspirado no [Exile-UI](https://github.com/Lailloken/Exile-UI)
e reescrito em **Angular + Electron**. Créditos completos em [NOTICE.md](NOTICE.md).

## Funções

- **Campanha (Act Tracker)**: uma aba só, com três visões: **Progressão** (rota do ato à esquerda, objetivo atual à direita com recompensa, vendedor e próximo destino, e uma faixa de progresso por ato com o cronômetro), **Recompensas** (os 32 bônus permanentes da campanha: 24 pontos passivos, 100 Spirit, resistências, vida/mana, escolhas e utilidades, com onde e como pegar cada um) e **Desempenho** (cronômetro, tempos por ato e comparação com o melhor registro)
  - Guia dos Atos 1–4 e dos Interlúdios 1–3, com abas por ato e linha do tempo das etapas.
  - Avança sozinho quando você entra na área de destino (lida do `Client.txt`).
  - Se você pular etapas, sincroniza ao entrar numa área mais à frente.
  - Mostra a recompensa oficial de cada missão (dados do poe2db), com ícones, e o conteúdo opcional (chefes extras, baús) embaixo do passo principal, sem desviar a rota.
  - Morrer não avança o guia.
  - Liga e desliga os opcionais e os passos de início de liga.
  - Nível do personagem (pelo log) e indicador de nível da área: acima/abaixo, faixa recomendada.
- **Cronômetro**
  - Total e por ato.
  - Pausa automática quando o jogo perde o foco, no AFK (> 10 s, configurável), no hideout (opcional) e na tela de login.
  - Export CSV por ato em `Documentos\Guia do Exilado\campanhas-poe2.csv`.
- **Overlay (HUD)**
  - Ao entrar na área de um opcional (ex.: Mud Burrow), o HUD troca para a missão opcional e volta à principal ao sair. Na cidade, mostra a dica do vendedor com as buscas favoritas e a tecla do menu rápido. Recompensas permanentes de chefes (ex.: Beira: +10% Cold Resistance).
  - Janela transparente, sempre no topo, com clique atravessando; começa encostada embaixo, no centro.
  - Mostra ato, objetivo, missões "(opcional)", recompensas importantes, destino, timers, nível e um botão "Ver rota".
  - Escala com a resolução (base 1080p) e tem ajuste de tamanho em Configurações.
  - Só os botões capturam o mouse.
- **Item info**
  - Passe o mouse sobre um item no jogo e aperte **Ctrl+Alt+C**: um painel aparece ao lado do cursor.
  - Mostra prefixos/sufixos livres, tier de cada modificador, faixa (min–max) e quanto a rolagem está perto do máximo.
  - Some quando você afasta o mouse. Nenhuma tecla é enviada ao jogo.
  - **Omnikey** (padrão: **CapsLock**, pode ser trocada ou desligada): com o PoE2 em primeiro plano, a tecla vira um Ctrl+Alt+C, como no Exile-UI. Fora do jogo o CapsLock funciona normalmente.
- **Map-info**
  - Copie um waystone (omnikey ou Ctrl+Alt+C): o painel mostra os números do mapa, o **perigo** (baixo → evitar) e o **interesse** (desejável/prioritário), com os pontos de atenção e os mods desejados primeiro.
  - Na página **Mapas** (3 abas): **Classificação** (até 3 caveiras de perigo e 3 estrelas de interesse por modificador, valores mínimos de raridade/quantidade/pack size, filtros e busca), **Busca de waystones** e **Perfis e overlay** (perfis de build e de farm com modelos Currency, Gold, Experience, Essence e Strongbox; exportar/importar).
  - **Busca de waystones** para o stash: evitar, encontrar ou combinar — filtre dezenas de mapas de uma vez com Ctrl+F.
- **Regex rápida (F6)**
  - Perto de um vendedor, aperte **F6** (configurável): um menu mostra suas buscas favoritas; escolha com o mouse, setas + Enter ou os números 1–9, sem abrir o app. A busca é copiada e aplicada no campo de busca do vendedor (Ctrl+F, Ctrl+V; dá para desligar).
  - Um menu compacto sempre junto ao mouse. Em **Regex → Ajustes**: a tecla, só favoritas, fechar depois de escolher, lembrar a última opção e colar no campo de busca. Uma busca com mais de uma variação abre um submenu.
  - A ordem das favoritas (use ▲▼ em **Meus RegEx**) define os números.
- **Chat macros**
  - Uma tecla para `/hideout` e outra que abre um menu com até 9 comandos (escolha com o mouse ou 1–9).
  - Na aba **Macros**: lista com ícone, nome, descrição e comando, edição por linha, prévia do menu do jogo e as teclas (F3 e F5). O menu do jogo e o de regex favoritas têm o mesmo visual.
- **Regex**
  - Criar: tudo visível de uma vez, em três painéis com ícones (Tipo de equipamento, Propriedades e Modificadores) e um resumo fixo à direita com a regex gerada. Cobre armaduras, mão secundária, armas de uma e duas mãos (incluindo espadas, machados e armadilhas) e acessórios; o equipamento escolhido destaca os modificadores mais úteis (ex.: botas destacam velocidade de movimento).
  - **Vendedor**: escolha o tipo de item (botas, peitoral, arco...), a defesa da base (armadura, evasão, escudo de energia), raridade e modificadores (velocidade de movimento, resistências, vida, dano adicional, +nível de habilidades, atributos), nível do item e nível exigido. A busca sai pronta para colar no vendedor (até 250 caracteres).
  - O painel "O que esta busca encontra?" explica a busca em português.
  - **Biblioteca**: buscas prontas (botas com movimento, resistências, vida, mana, spirit, +nível) e por classe de arma (arco, besta, maça, bastão, lança, varinha, cajado, cetro, foco).
  - **Meus RegEx**: suas buscas com favoritos, variações, categorias e exportar/importar coleções. As favoritas aparecem na Campanha quando você chega na cidade.
  - Tudo é copiado para a área de transferência: no jogo, **Ctrl+F → Ctrl+V**.

## Transmissão (OBS)

Para mostrar na live o que o Guia mostra por cima do jogo (HUD, popups de item e waystone, menu de macros e o app aberto ao **segurar ESC**) **sem transmitir a tela inteira**: em **Configurações → Transmissão (OBS)**, ligue o link e copie o endereço. No OBS: Fontes → + → **Navegador**, cole o link e use a mesma proporção da sua tela (ex.: 2560 × 1440). O fundo é transparente e cada janela aparece no mesmo lugar e só enquanto estiver visível. É um espelho das janelas do próprio Guia (nunca do jogo); o servidor é local (127.0.0.1) e protegido por uma chave. Não mostre o link na live.

## Checagem de preço

Passe o mouse sobre um item no jogo e aperte **Ctrl+D** (a janela fecha sozinha ao afastar o mouse; segure Ctrl para manter) ou **Ctrl+Alt+D** (fica aberta até Esc, × ou clique fora). As teclas se trocam em **Configurações → Preço**. O app copia o item, monta os filtros (pseudo-mods de resistência e vida marcados, os demais mods desmarcados, como no Exiled Exchange 2) e consulta o site de trade da GGG; moedas e fragmentos usam o mercado de câmbio e o poe.ninja. A janela abre ao lado do painel do jogo, sem tirar o foco. Modelo: [Exiled Exchange 2](https://github.com/kvan7/Exiled-Exchange-2) (MIT). Detalhes: [docs/ESTUDO_PRICE_CHECK.md](docs/ESTUDO_PRICE_CHECK.md) e [docs/PRIVACIDADE.md](docs/PRIVACIDADE.md).

## Configurações

Cada aba tem os próprios ajustes: **Campanha → Ajustes** (guia, cronômetro, HUD e atalhos de navegação), **Regex → Ajustes** (menu rápido F6), **Macros** (teclas F3 e F5) e **Mapas → Perfis e overlay** (Item info e omnikey). A aba **Configurações** (menu lateral) reúne o geral: Aparência e idioma, Integração com o jogo, Atalhos (todos), Overlays (tamanho e liga/desliga), Preço, Transmissão (OBS), Comportamento (ESC, bandeja, atualizações) e Sobre e créditos. O tamanho dos overlays 100% é o padrão atual (antes era 80%).

## Idioma e tamanho do texto

Em **Configurações → Idioma**, o **Tamanho do texto do app** (padrão 110%) aumenta ou diminui a interface da janela principal.

Em **Configurações → Idioma**:
- idioma do app: português (Brasil) ou English;
- idioma do jogo: **inglês** (padrão, como a maioria joga) ou português. Vale para **tudo o que é do jogo**: itens, currencies, gemas, modificadores, áreas, chefes, raridades. Em inglês mostra o texto oficial do jogo; em português usa os nomes oficiais em pt-BR do PoE2DB (e o texto do guia também).

Os nomes em português vêm do poe2db. Para atualizar: `node scripts/import-poe2db-names.mjs` e depois `node scripts/merge-names-extra.mjs`.

A janela principal é responsiva: o layout e o texto acompanham o tamanho da janela (maximizar ou redimensionar). Todos os textos usam uma escala única de tamanhos.

## Janela por cima do jogo

O app roda em segundo plano, com um ícone na bandeja (ao lado do relógio).
Com o PoE2 em primeiro plano, **segure ESC** e o Guia aparece por cima do jogo, sem pausar o jogo; um toque rápido no ESC continua funcionando normalmente no jogo.
Ao clicar de volta no jogo (ou tocar ESC no Guia), ele some. O X da janela também só esconde: para fechar, use **Sair** no ícone da bandeja.

## Atualizações

O app confere sozinho se há versão nova no GitHub (ao abrir e a cada 6 horas) e mostra um aviso com o botão **Atualizar agora**:
- versão instalada: baixa o instalador novo, instala e reabre;
- versão portátil: baixa o EXE novo na mesma pasta e abre (o antigo pode ser apagado).

## Selo do canal (Twitch / YouTube)

No rodapé, um selo mostra **Ao vivo na Twitch** (com o jogo da live) quando o autor está no ar e, fora da live, o canal do **YouTube**. O app só lê um arquivo público do GitHub atualizado por um robô do próprio repositório; ele não fala com a Twitch e não envia nada seu. O selo é fixo. Detalhes em [docs/TWITCH_STATUS.md](docs/TWITCH_STATUS.md).

## Aviso do Windows ao baixar (SmartScreen)

No primeiro download, o navegador ou o Windows pode mostrar "aplicativo não reconhecido".
Isso acontece com programas novos, com poucos downloads, e não quer dizer que o arquivo tem vírus.
Para abrir: **Mais informações → Executar assim mesmo**. Quem já tem o app instalado recebe as
atualizações por dentro dele, sem esse aviso.

O SHA-256 de cada EXE aparece na página da Release, e o código-fonte completo está neste repositório.
Os EXEs ainda não têm assinatura de código; enviamos cada versão à Microsoft para análise, o que reduz o aviso com o tempo. Política de privacidade: [docs/PRIVACIDADE.md](docs/PRIVACIDADE.md).

## Segurança (anti-cheat)

O app só **lê o Client.txt**, **a área de transferência** e **qual janela está em primeiro plano**.
Ele não lê memória, não injeta código e não captura a tela. As únicas teclas que ele envia, sempre
uma por tecla sua e só com o jogo em primeiro plano: a omnikey (um Ctrl+Alt+C), os chat macros (uma mensagem),
o menu rápido de regex (Ctrl+F e Ctrl+V na busca, desligável) e o ESC devolvido ao jogo num toque rápido.
Detalhes em [docs/SEGURANCA.md](docs/SEGURANCA.md).

> Use o jogo em **janela** ou **tela cheia sem bordas** para o HUD aparecer por cima.

## Desenvolvimento

Requisitos: Node.js 22+.

```bash
npm install
npm run dev        # Angular (porta 4300) + Electron com recarga
npm run app        # build de produção + Electron
npm run dist       # gera o instalador e a versão portátil em release/
```

Para contribuir, veja [docs/ARQUITETURA.md](docs/ARQUITETURA.md) (visão geral do código), [docs/REGRAS.md](docs/REGRAS.md) e [docs/STATUS.md](docs/STATUS.md) (estado e próximos passos).

Estrutura:

```
electron/            processo principal (janelas, IPC, leitura do log, foco)
  log-watcher.cjs    tail do Client.txt (área, nível, login)
  win32.cjs          janela em primeiro plano (somente leitura)
  poe-paths.cjs      localiza o Client.txt (Steam/GGG/Epic)
src/app/core/        serviços: LogWatcher, GuideEngine, Timer, Level, HudSync, i18n
src/app/pages/       Campanha (progressão, recompensas, desempenho), Regex, Mapas, Macros, Configurações
src/app/hud/         overlay
public/data/         areas.json, gems.json (derivados) e guide.json (autoral)
```

### Editando o guia

O arquivo [`public/data/guide.json`](public/data/guide.json) tem um passo por objetivo:

```json
{ "id": "a1-05", "area": "g1_2", "kind": "boss", "title": "Derrote Beira of the Rotten Pack",
  "target": "g1_4", "notes": ["…"], "optionals": ["The Devourer (Mud Burrow): gema não lapidada"] }
```

- `area`: onde o passo acontece.
- `target`: área cuja entrada avança o guia.
- `kind`: `boss | quest | travel | optional | town`.
- `optionals`: conteúdo opcional, mostrado **embaixo** do objetivo principal (não vira um passo à parte). Escreva curto, no formato "alvo (lugar): recompensa", para caber no HUD.
- `tags`: `leaguestart` ou `twink`.
- Os IDs de área estão em `public/data/areas.json`.

O guia cobre os Atos 1–4 e os Interlúdios 1–3. Os Atos 5 e 6 do poe2db ainda não existem no jogo e ficam de fora. Correções da comunidade são bem-vindas.

### Atualizando dados de áreas e gemas

```bash
node scripts/import-exileui-data.mjs "<pasta do Exile-UI clonado>"
```

## Licença

MIT. Veja [LICENSE](LICENSE) e [NOTICE.md](NOTICE.md).
Path of Exile é marca da Grinding Gear Games; este projeto não é afiliado à GGG.
