# Aba Guias: como funciona e como criar um guia

Código da tela em `src/app/pages/guides/`; conteúdo em `src/app/core/guides/`. Imagens em `public/guides/`.

## Como a aba funciona

- **Biblioteca:** busca por nome e conteúdo (sem acentos, todas as palavras precisam aparecer), 5 categorias + Todos (Campanha, Endgame,
  Farm, Crafting, Economia), filtro de dificuldade (Iniciante, Intermediário, Avançado), grade de 2 colunas (janela pequena), 3
  (a partir de 1000 px) e 4 (a partir de 1500 px).
- **Meus guias:** favoritos (estrela), ler mais tarde (marcador) e histórico, com selos "Continuar" e "Lido" no cartão. Tudo fica no
  `localStorage` (`gde.guides.v2`; o capítulo em que você parou fica em `gde.guides.v1`). Não vai para a nuvem.
- **Leitor:** barra "Voltar aos guias" fixa no topo ao rolar, capa, trilha "Categoria / Guia", índice "Neste guia" à esquerda, capítulos com botões Anterior/Próximo.

## Como criar um guia

1. Escrever um `Guide` em `src/app/core/guides/<nome>.ts` (modelo em `guide-types.ts`; exemplos: `craft-basico.ts`, `regex-guia.ts`).
   - `category`: `campanha | endgame | farm | crafting | economia`. `level`: `iniciante | intermediario | avancado`.
   - `cover`: caminho em `public/` (ex.: `guides/<nome>-capa.webp`). Sem capa, o cartão mostra um ícone.
   - `readMin`: minutos de leitura (conte ~200 palavras por minuto).
   - Capítulos com `id`, `title`, `intro` e `blocks`.
2. Escrever a **versão em inglês** em `<nome>.en.ts` (mesmo `id`, mesmos capítulos e blocos, mesmas buscas `code` e links; só o texto muda) e registrar as duas em `src/app/core/guides/guides-index.ts` (`GUIDES` e `GUIDES_EN`, na mesma ordem; o primeiro da lista aparece primeiro). Citar os nomes das abas e botões **como estão no inglês do app** (`en.ts`). Rode `npm run check:i18n`.
3. Blocos disponíveis: `p` (texto; `**negrito**`), `callout` (`good | bad | info | warn`), `table`, `image` (com `caption`),
   `code` (texto copiável com botão Copiar; aceita várias linhas, ex.: bloco de filtro), `rarity`, `cur`, `flow`, `tree`, `workshop`, `links`.
4. Conferir no navegador (`npx ng serve --port 4300`, rota `#/guias`): cartão, busca por uma palavra do conteúdo, cada capítulo, botão Copiar.
5. Gerar o EXE de teste (`npm run dist:teste`) e registrar o guia em `releases/EM_DESENVOLVIMENTO.md`.

## Como escrever (pedido do autor)

- Tom **amigável e natural**, curto e direto ao ponto. Abrir com uma situação do jogador, mostrar o benefício, dar exemplos
  e mostrar como fazer **dentro do Guia do Exilado**.
- **Não ensinar teoria nem sintaxe** (no guia de Regex, ninguém monta regex no dedo: só o que é, exemplos prontos e como o app faz).
- Evitar jargão ("padrão de texto", "itens que casam", "sintaxe própria"). Nomes do jogo seguem o idioma do jogo (REGRAS, seção 4).
- **Toda frase sobre o app tem de ser verdadeira**: conferir no código. Ex.: o F6 abre a barra de pesquisa e cola sozinho (Ctrl+F, Ctrl+V),
  e o vendedor já filtra sem Enter.
- Pesquisar em fontes públicas, citar as fontes no fim do guia (bloco `links`) e dizer a data da consulta. Texto e ilustrações próprios
  (sem copiar guias de terceiros). Regras de conteúdo que mudam a cada patch devem pedir conferência no jogo.
- Imagens: capa enviada pelo autor ou ilustração própria (SVG). Ícones de currencies vêm do poe.ninja (sem rede, o guia funciona sem eles).

## Guias existentes

| Guia | Categoria | Dificuldade | Arquivo |
| --- | --- | --- | --- |
| Defesas e resistências: como sobreviver melhor | Campanha | Iniciante | `defesas-resistencias.ts` (3 camadas: resistências, vida/escudo, armadura/esquiva/bloqueio; teto de 75% e dicas por ato da Maxroll de 18/09/2026, tabelas de defesa do PoE2DB; a **wiki do PoE2 bloqueou a leitura**, então a tabela exata de penalidades por ato não foi conferida; **buscas falta testar no jogo**; capa do autor) |
| Equipamentos na campanha: quando trocar de arma | Campanha | Iniciante | `equipamentos-campanha.ts` (degraus de dano do arco, onde gastar currency e buscas por nome de base e um capítulo de **filtros de loot** (blocos de exemplo copiáveis: formato das ações conferido na página oficial da GGG; pasta `Documentos\My Games\Path of Exile 2` e escolha do filtro segundo Boostmatch/NeverSink, a página da GGG não traz a pasta); números do PoE2DB em 30/11/2026; dano/seg é estimativa nossa; **buscas e blocos de filtro faltam testar no jogo**; capa do autor e gráfico em SVG próprio) |
| Regex: o que é e como usar | Campanha | Iniciante | `regex-guia.ts` (5 capítulos de ~3 min; busca de exemplo conferida contra o gerador do app, **falta testar no jogo**) |
| Craft básico | Crafting | Iniciante | `craft-basico.ts` (a partir das páginas do PoE2DB em 28/11/2026; rever a cada patch) |

Observação: tabelas com mais de 2 colunas funcionam (a primeira coluna fica estreita) e as de 2 colunas ajustam a largura ao tamanho do texto; ver `cols()` em `guides.component.ts`.
