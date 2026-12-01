# Em desenvolvimento (sem número de versão)

Notas do que já está no código mas ainda não saiu numa versão. Quando o autor pedir a próxima versão, estas notas viram o `vX.Y.Z.md` e este arquivo é esvaziado.

## Idioma do jogo em todo o app (30/11/2026)

- Tudo que é do jogo (Waystone/Pedra-guia, Currency/Moeda, Essences/Essências, Omens/Presságios, Desecrate/Profanar, raridades, Corrupted/Corrompido, soquetes, runas, gemas, nomes de moedas e itens...) agora segue **Configurações → Idioma do jogo**, não o idioma do app. Antes, o app em português com o jogo em inglês mostrava "Currencies" ao lado de "Essências".
- Frases da interface usam marcadores (`{g:...}`, `{n:...}`) com artigo e plural certos em português; as abas e os selos do Craft, categorias da Economia, filtros de preço e dos mapas, mensagens do Craft e do simulador seguem o idioma do jogo.
- Guias, campanha e builds: os termos do jogo no texto são trocados para o idioma do jogo (`core/game-text.ts`); classes e ascendências da aba Builds passam pelo idioma do jogo (sem nome oficial em português para as classes, ficam em inglês).
- Para o desenvolvedor: ver REGRAS 4.

