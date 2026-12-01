# Em desenvolvimento (sem número de versão)

Notas do que já está no código mas ainda não saiu numa versão. Quando o autor pedir a próxima versão, estas notas viram o `vX.Y.Z.md` e este arquivo é esvaziado.

## Idioma do jogo em todo o app (30/11/2026)

- Tudo que é do jogo (Waystone/Pedra-guia, Currency/Moeda, Essences/Essências, Omens/Presságios, Desecrate/Profanar, raridades, Corrupted/Corrompido, soquetes, runas, gemas, nomes de moedas e itens...) agora segue **Configurações → Idioma do jogo**, não o idioma do app. Antes, o app em português com o jogo em inglês mostrava "Currencies" ao lado de "Essências".
- Frases da interface usam marcadores (`{g:...}`, `{n:...}`) com artigo e plural certos em português; as abas e os selos do Craft, categorias da Economia, filtros de preço e dos mapas, mensagens do Craft e do simulador seguem o idioma do jogo.
- Guias, campanha e builds: os termos do jogo no texto são trocados para o idioma do jogo (`core/game-text.ts`); classes e ascendências da aba Builds passam pelo idioma do jogo (sem nome oficial em português para as classes, ficam em inglês).
- Para o desenvolvedor: ver REGRAS 4.

## Regex em português (01/12/2026)

- O gerador do vendedor (Regex → Criar), a Biblioteca e os exemplos do guia "Regex: o que é e como usar" agora geram a busca no idioma do jogo: com o cliente em português saem padrões como `"ia a dano de fogo"`, `"vida m.xima"`, `"m: bo"` (classe Botas), em vez dos trechos em inglês, que não casam com o texto em português.
- Os padrões em português vêm do texto do site de trade em pt-BR (mesmos ids dos modificadores em inglês) e foram testados contra itens copiados num cliente em português. Classes de item, raridade, defesas, encaixes, qualidade, resistências, vida/mana/espírito, dano, velocidades, crítico, +nível de habilidades, atributos, velocidade de movimento, nível do item e nível requerido.
- A busca de waystones (Mapas) também sai em português: o texto em português de cada modificador vem do trade pt-BR (`scripts/import-map-mods-pt.mjs`, campo `ptPatterns`), os trechos usam `.` no lugar de letras acentuadas e as propriedades com mínimo (raridade de itens, tamanho de grupos, raridade de monstros...) usam os rótulos do cliente em português. Dos 35 modificadores atuais, 34 têm trecho em português (o de chance de golpe crítico/bônus crítico dos monstros não tem trecho único, igual ao inglês).
- Ainda só em inglês: um exemplo do guia de Regex (avisa na tela).

## Itens em português (issue #3, 01/12/2026)

- O tradutor de itens do cliente em português (desde a 0.5.4) agora também traduz as linhas de runa que o jogo escreve com `(rune)` (antes ficavam em português e o app não as lia) e o rótulo "Salvaguarda Rúnica" (Runic Ward). Testado por script com a cópia da issue e com 5 itens copiados no cliente em português (rotulos, bases, únicos, cabeçalhos Rompido/Profanado/Criou, faixas, runas).

