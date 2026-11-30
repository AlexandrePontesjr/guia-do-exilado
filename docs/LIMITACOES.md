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
- **Regex (vendedor e gemas) só funciona com o cliente em inglês:** os padrões são trechos do texto em inglês. O `Client.txt` em
  português (`is now level`, morte) também não foi verificado; a área (`Generating level`) não depende do idioma.
- O guia da campanha e as recompensas permanentes só existem em português.
- Os nomes das classes de item da Regex vêm da lista que o Exile-UI usa para o texto copiado do jogo; se algum padrão não casar no
  vendedor, ajustar em `src/app/core/vendor-regex.ts`.
- O EXE não é assinado (aviso do SmartScreen); o autor envia cada versão à Microsoft.
- `poe.ninja` aparece nos créditos como fonte do futuro Profit Calculator; ainda não é usado.
