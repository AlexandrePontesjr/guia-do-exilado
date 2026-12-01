# Limitações conhecidas

Movidas do `STATUS.md`.

- Atalhos globais não aceitam botões do mouse (limitação do Electron).
- Item info ainda não mostra nível de item necessário por tier nem preço.
- Map-info: modificadores novos do jogo aparecem como "não reconhecidos" até o `map-mods.json` ser atualizado.
- **Cliente do jogo em português (novo, não publicado):** o texto do item copiado é traduzido para inglês antes de ser lido
  (`src/app/core/item-lang.ts` + `item-lang.service.ts`). Rótulos vêm dos textos do cliente (EE2, MIT); modificadores, pelo id do site
  (`br.pathofexile.com` ↔ `www`); nomes de itens/gemas/moedas pelas listas do trade alinhadas (99,7% de acerto contra o poe2db).
  Testado só com itens montados a partir dos dados reais; **falta validar com cópias reais (Ctrl+Alt+C) de um cliente em português**
  (cabeçalho `{ Modificador de Prefixo ... (Nível: N) }`, "(aumentado)", "Requisitos" são suposições). ~98% dos modificadores
  traduzem exatos; textos iguais em português para dois ids diferentes (ex.: "Mapa contém" / "Área contém") podem cair no id errado.
  Craft of Exile recebe o texto já em inglês.
- **Regex:** a busca do jogo compara com o texto do cliente, então cada idioma precisa do seu padrão. O gerador do vendedor, a biblioteca
  e os exemplos do guia de Regex têm padrão em **inglês e em português** (decidido pelo Idioma do jogo; textos do trade/PoE2DB pt-BR,
  conferidos contra itens copiados num cliente em português). A busca de waystones (aba Mapas) também: os textos em português dos
  modificadores vêm do trade pt-BR (`node scripts/import-map-mods-pt.mjs`, campo `ptPatterns` em `map-mods.json`; rode de
  novo a cada liga/patch). Os mods antigos (que não rolam mais) não têm versão em português. **Ainda só em inglês:** o exemplo
  "Waystones sem os modificadores perigosos" do guia (os mods de reflexão e sem regeneração não estão nos dados). Buscas já
  salvas em Meus RegEx ficam no idioma em que foram salvas.
  O `Client.txt` em português (`is now level`, morte) também não foi verificado; a área (`Generating level`) não depende do idioma.
- O guia da campanha e as recompensas permanentes só existem em português.
- Os nomes das classes de item da Regex vêm da lista que o Exile-UI usa para o texto copiado do jogo; se algum padrão não casar no
  vendedor, ajustar em `src/app/core/vendor-regex.ts`.
- O EXE não é assinado (aviso do SmartScreen); o autor envia cada versão à Microsoft.
- `poe.ninja` aparece nos créditos como fonte do futuro Profit Calculator; ainda não é usado.
- **Price check:** a liga automática é a indexada pelo poe.ninja (pode não ser a liga em que o jogador está); use o seletor no topo da janela. Twice Corrupted vem com os mods desligados. O app não lê o item pelo jogo,
  só pelo texto copiado: itens sem texto reconhecido pelo site aparecem como "linhas não reconhecidas".
