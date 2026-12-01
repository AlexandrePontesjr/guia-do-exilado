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

## Price check: varredura de itens corrompidos, fraturados e únicos (01/12/2026)

Estudado o PoE Overlay II (PoE 2) instalado no PC do autor e comparado com o Exiled Exchange 2; casos de teste reais: Mageblood, Alpha's Howl, The Brass Dome e Breach Ring.
- **Melhoria de corrupção:** o cabeçalho `{ Corruption Enhancement }` (e `{ Enhancement }`, `{ Melhoria de Corrupção }` em português) agora é lido como *enchant*. Antes caía em "formato desconhecido" e a linha virava explícita (era a linha errada do Mageblood/Alpha's Howl). Fica ligada por padrão e com a etiqueta CORROMPIDO.
- **Corrompido duas vezes:** "Twice Corrupted" / "Corrompido Duas Vezes" é reconhecido; a busca manda `corrupted` e `twice_corrupted`, e os modificadores começam desligados (aviso na tela), como no EE2.
- **Fraturado, craftado e profanado:** etiqueta de origem em cada modificador e, para esses, um botão "só este tipo / ou normal". "Ou normal" manda um grupo `count` (o modificador especial OU o normal, mínimo 1). Padrão: só o tipo especial, como antes. O site aceitou a consulta (testado).
- **Únicos:** ligamos os modificadores de valor variável e as variantes; os de valor fixo e as runas ficam desligados. Mageblood: "Legacy of Silver/Gold/Sulphur" (variantes), "Has 2 Charm Slots" e o efeito dos Legados são reconhecidos (antes: 5 linhas não reconhecidas). O intervalo `(Amethyst-Topaz)` é ignorado e plurais ("Charm Slots") casam com o singular do site.
- Falta: moedas no câmbio (valor errado), conferir tudo dentro do jogo.

## Price check de moedas mais claro e troca de liga (01/12/2026)

- **Moedas (câmbio):** os números já batiam com o EE2 (conferido com a API real), mas a tela confundia. Agora: cabeçalho "1 Fracturing Orb ⇄ 6,83 Divine Orb" (poe.ninja), "Sua pilha: 15 ⇄ 36,6" quando há pilha, escolha da moeda de pagamento (Divine / Exalted / Chaos, com a quantidade de anúncios em cada) e a lista só dessa moeda, com preço por unidade, **lote** (pago / itens, ex.: 10 / 60) e estoque. Antes tudo vinha misturado numa lista só e um lote de 60 aparecia como preço de 1 unidade.
- **Liga:** existem duas ligas ativas (Forbidden Rites e Runes of Aldur) e a "automática" pega a que o poe.ninja indexa (Runes of Aldur). O nome da liga no topo da janela agora é um seletor (mostra "auto" quando foi escolhida sozinha); escolher grava em Configurações e refaz a checagem.

## Janela do price check redesenhada (01/12/2026)

Wireframe aprovado: [wireframes/price-check-proposta-3.html](../wireframes/price-check-proposta-3.html).
- **Tamanho:** ~13% mais estreita (500 px no zoom antigo) e letra ~7% maior (`PRICE_FONT_BOOST` em `electron/main.cjs`).
- **Cabeçalho:** quadro com o ícone da categoria, nome do item e selo de estado grande: **CORROMPIDO** em vermelho com o Orb Vaal (dois Orbs Vaal em "Twice Corrupted"), **Limpo** em verde; clicar alterna a busca (corrompido, limpo, qualquer).
- **Filtros:** viraram chips numa faixa só (categoria, raridade, nível do item, qualidade, soquetes, sem espelhados/santificados); data e moeda do preço ficam em "Mais". O campo "máx" só aparece com "mostrar máx".
- **Modificadores:** linha com botão redondo, ícone do jogo por tipo (Vaal = melhoria de corrupção, Fracturing Orb = fraturado, osso = profanado, essência = craftado, runa), faixa colorida, números em negrito, selo de tier (T1 dourado), barra de rolagem na faixa do tier e campo ≥ mínimo. "só este tipo / ou normal" fica junto do mod fraturado/craftado/profanado.
- **Barra de ações** fixa no pé da janela (Encontrados, tipo de listagem, Trade, Pesquisar) e resultados com preço em destaque, o mais barato marcado e até 10 linhas ("Ver os N anúncios no site").
- Corrigido: nomes de únicos de cliente em português perdiam o apóstrofo ("Alphas Howl") e davam "Unknown item name" no site; agora o nome exato do site é usado.

## Price check alinhado ao EE2 e ao PoE Overlay II (01/12/2026)
- Botão **Base do item**, novos pseudo-mods (mana, ES, atributos, velocidade de movimento; vida soma Força), DPS total e Espírito, defesa/dano físico em qualidade 20, limiares do EE2 para gemas e qualidade, mods ligados em charms/relíquias/tablets e gemas não lapidadas pelo câmbio. Detalhes em [funcionalidades/checagem-preco.md](../funcionalidades/checagem-preco.md).

## Price check: ajustes de uso (01/12/2026)
- Corrompido, espelhado e santificado começam em "qualquer" e alternam entre qualquer, sim e não, todos numa linha; o filtro "2×" saiu.
- Campos de mínimo e máximo sempre à vista; nível do item, soquetes e qualidade só com mínimo.
- Janela 5% mais larga, ícone do item no título e janela arrastável pela barra de cima.
- Linha de unção ("Allocates X") com os 3 óleos na ordem certa e o custo.
- Itens com qualidade que aumenta modificadores agora mostram o mesmo valor do jogo.
- "Amplo (-10%)" passou a descontar 10% do valor em todos os mods.

## Craft, Regex, cronômetro e rodapé (01/12/2026)

- **Craft:** vários presságios ao mesmo tempo (os que não servem à mesma moeda saem; Sinistral e Dextral se substituem), opção "manter selecionados depois de usar", repetir uma moeda N vezes por clique (para quando não der mais), chips de nível (N/G/P) direto na grade (acaba o problema de acertar Greater/Perfect) e o ícone que segue o mouse some sobre a coluna de materiais.
- **Craft:** Serle's Triumph (runa, PoE2DB: "+1 Suffix Modifier allowed", Limited to 1, não sai do soquete) agora soma +1 sufixo ao item raro e não pode ser retirada. Até 3 soquetes em corpo/arco, 2 em escudo (o jogo não foi consultado: ver TESTES_PENDENTES). Fraturado usa a cor do jogo (#a29162) com a etiqueta "Fraturado"; a fratura nunca cai no profanado não revelado (testado 300 vezes no motor).
- **Craft:** layout compacto (configuração do item na coluna do meio, histórico clicável e gasto na coluna da esquerda, botões Desfazer/Copiar/Reiniciar).
- **Regex:** ao escolher classes, só aparecem modificadores que elas podem ter (Spirit não aparece em bota etc.); a lista está em `vendor-regex.ts` (`ALLOWED`).
- **Campanha:** o cronômetro reinicia quando entra um personagem novo (nível ≤ 2 com nome diferente do dono da run); a run guarda o personagem.
- **Rodapé:** botão Apoiar (xícara; só o ícone com a live no ar) abre a tela de doação (livepix.gg/zahduk); o Discord é só ícone.
- **Craft, revelação de profanado:** as 3 opções agora saem com peso entre os modificadores normais do item e os de Abismo (PoE2DB: "Reveal desecrated modifiers may include base modifiers"). Os de Abismo têm peso 1 nos dados contra milhares dos normais, então sem presságio quase nunca aparecem (4000 revelações de teste: 0); com Blackblooded/Liege/Sovereign uma opção é do lorde. Osso Ancient respeita o nível mínimo 40. O peso real de Abismo não é publicado (o PoE2DB diz que o peso não vem dos arquivos do jogo): o 1 é o valor que o site lista.
- **Craft, materiais (01/12):** sem abas: todas as seções (Currencies, Essences, Desecrate, Alloys, Fluxes, Augments, Omens) aparecem juntas, com busca e ícones pequenos; o histórico foi para baixo do item e a lista de gasto só fica no rodapé. Removidos os presságios que o autor confirmou que saíram do jogo (Sinistral/Dextral Alchemy, Homogenising Exaltation, Greater Annulment; o PoE2DB ainda os lista, o poe.ninja da liga atual não). Ícones que faltavam (runas, Legacy of..., ídolos, essências Lesser, alloys): `npm run icons:extra` baixa do PoE2DB para `public/icons/misc` e gera `public/data/icons-extra.json`.
- **Craft, dica dos materiais:** a caixa de detalhes que empurrava o layout foi trocada por uma dica flutuante junto do mouse (nome, efeito, preço, motivo de não servir); vale também para presságios.
- **Craft, seções recolhíveis:** clicar no título de cada seção de material (Currencies, Augments...) recolhe/expande; o estado fica salvo; com busca ativa tudo abre.
- **Craft/Select (01/12):** seta das seções vira chevron SVG alinhado; o texto dos combos (select compartilhado) passa a usar --fs-md em todo o app; configuração do item mais enxuta; "Manter ativo" no lugar do texto longo dos presságios.
- **Geral (01/12):** combo (app-select) com mesmo tamanho de texto na lista e pesquisa em listas com mais de 7 opções; diretiva `appClickOutside` (shared/click-outside.directive.ts): menus flutuantes fecham ao clicar fora (gasto do Craft, filtros do Regex, unção/augments do preço); dicas do rodapé mais curtas; botões do Craft sem estourar a coluna. Regra para telas novas: todo painel que abre por cima usa a diretiva.
- **Paleta mais clara (01/12):** fundo #181613, campos #1C1916, painéis #24201C/#2B2621, bordas #36302A/#40372D, texto #E4DED3, dourado #D0A36C (tokens em styles.scss; cores escuras fixas nos componentes viraram var(--bg-2) e var(--panel-2)). Só testado no navegador; sem EXE novo.
- **Fonte (01/12):** corpo do texto em Source Sans 3 (`--font-body` em styles.scss), títulos continuam em Cinzel. Inter e Noto Sans foram comparadas e removidas. Sem EXE novo.
