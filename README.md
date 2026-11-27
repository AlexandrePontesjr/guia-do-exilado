# Guia do Exilado

Companheiro de campanha para **Path of Exile 2**, em **português do Brasil**.
Ele lê o log do jogo, mostra a próxima etapa num overlay discreto, cronometra a run
por ato e gera buscas (regex) para colar no jogo.

Projeto open source (MIT), inspirado no [Exile-UI](https://github.com/Lailloken/Exile-UI)
e reescrito em **Angular + Electron**. Créditos completos em [NOTICE.md](NOTICE.md).

## Funções

- **Campanha (Act Tracker)**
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
  - Janela transparente, sempre no topo, com clique atravessando.
  - Mostra ato, objetivo, destino, timers, nível e um botão "Ver rota".
  - Só os botões capturam o mouse.
- **Item info**
  - Passe o mouse sobre um item no jogo e aperte **Ctrl+Alt+C**: um painel aparece ao lado do cursor.
  - Mostra prefixos/sufixos livres, tier de cada modificador, faixa (min–max) e quanto a rolagem está perto do máximo.
  - Some quando você afasta o mouse. Nenhuma tecla é enviada ao jogo.
  - **Omnikey** (padrão: **CapsLock**, pode ser trocada ou desligada): com o PoE2 em primeiro plano, a tecla vira um Ctrl+Alt+C, como no Exile-UI. Fora do jogo o CapsLock funciona normalmente.
- **Map-info**
  - Copie um waystone (omnikey ou Ctrl+Alt+C): o painel mostra o resumo do mapa e os modificadores agrupados (jogador, monstros, área).
  - Cada modificador tem uma nota de 0 a 4 (neutro → evitar) que define a cor; clique para mudar ou ajuste tudo na página **Mapas**.
- **Chat macros**
  - Uma tecla para `/hideout` e outra que abre um menu com até 9 comandos (escolha com o mouse ou 1–9).
  - Os comandos são editáveis na página **Macros**; as teclas ficam em Configurações → Atalhos.
- **Regex**
  - **Vendedor**: escolha o tipo de item (botas, peitoral, arco...), a defesa da base (armadura, evasão, escudo de energia), raridade e modificadores (velocidade de movimento, resistências, vida, dano adicional, +nível de habilidades, atributos), nível do item e nível exigido. A busca sai pronta para colar no vendedor (até 250 caracteres).
  - **Strings salvas**: biblioteca de buscas suas, com variações e categorias.
  - Tudo é copiado para a área de transferência: no jogo, **Ctrl+F → Ctrl+V**.

## Idioma

Em **Configurações → Idioma**:
- idioma do app: português (Brasil) ou English;
- nomes do jogo (áreas, itens, classes): inglês + português (padrão), só inglês ou só português.

Os nomes em português vêm do poe2db. Para atualizar: `node scripts/import-poe2db-names.mjs`.

## Atualizações

O app confere sozinho se há versão nova no GitHub (ao abrir e a cada 6 horas) e mostra um aviso com o botão **Atualizar agora**:
- versão instalada: baixa o instalador novo, instala e reabre;
- versão portátil: baixa o EXE novo na mesma pasta e abre (o antigo pode ser apagado).

## Segurança (anti-cheat)

O app só **lê o Client.txt**, **a área de transferência** e **qual janela está em primeiro plano**.
Ele não lê memória, não injeta código e não captura a tela. A única função que simula
teclas é a omnikey (CapsLock por padrão, pode ser desligada): uma tecla sua = um Ctrl+Alt+C, só com o jogo em primeiro plano.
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

Estrutura:

```
electron/            processo principal (janelas, IPC, leitura do log, foco)
  log-watcher.cjs    tail do Client.txt (área, nível, login)
  win32.cjs          janela em primeiro plano (somente leitura)
  poe-paths.cjs      localiza o Client.txt (Steam/GGG/Epic)
src/app/core/        serviços: LogWatcher, GuideEngine, Timer, Level, HudSync, i18n
src/app/pages/       Campanha, Regex, Configurações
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

O Ato 4 e os Interlúdios estão marcados como **rascunho** e precisam de revisão.

### Atualizando dados de áreas e gemas

```bash
node scripts/import-exileui-data.mjs "<pasta do Exile-UI clonado>"
```

## Licença

MIT. Veja [LICENSE](LICENSE) e [NOTICE.md](NOTICE.md).
Path of Exile é marca da Grinding Gear Games; este projeto não é afiliado à GGG.
