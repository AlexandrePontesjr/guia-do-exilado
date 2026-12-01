# Simulador de Craft (Ferramentas → Craft)

Estado: **fase 1 (emulador)** feita em 30/11/2026, sem versão. Estudo e decisões do autor: [../ESTUDO_CRAFT.md](../ESTUDO_CRAFT.md).

## O que o jogador faz

1. Escolhe o **tipo de item** (arcos, anéis, amuletos, cintos, armaduras de corpo por atributo, escudos), a **base** e o **iLvl**.
2. Escolhe um **material** na coluna da esquerda (abas Currencies / Essências / Presságios). O **ícone passa a acompanhar o mouse**.
3. **Clica no item** (coluna do meio). Se der, o modificador entra (ou sai) com um brilho no item e o material volta ao normal;
   se não der, aparece um aviso vermelho dizendo o motivo e o cartão treme. **Shift + clique** continua com o mesmo material;
   **Esc** ou **botão direito** cancela; **Ctrl+Z** desfaz (até 200 passos).
4. A coluna da direita mostra a **pool**: cada família de modificador com a **chance** de cair na próxima adição (com o material e o presságio
   escolhidos), tiers (peso, iLvl, chance) ao expandir, busca e filtro prefixo/sufixo.
5. O rodapé soma o **gasto** (Exalted e Divine, preços do poe.ninja) e lista os materiais usados; "Copiar item" põe o item em texto na área de transferência.

Ícones escurecidos = o material não serve para o item agora (o motivo aparece ao passar o mouse/selecionar).

## Regras implementadas (`core/craft/craft-engine.ts`)

| Material | Regra |
| --- | --- |
| Transmutation | normal → mágico (1 mod) |
| Augmentation | mágico com vaga → +1 mod |
| Regal | mágico → raro (+1 mod) |
| Alchemy | normal → raro (4 mods) |
| Chaos | raro: remove 1 (não fraturado) e adiciona 1 |
| Exalted | raro (<6 mods): +1 mod |
| Annulment | mágico/raro: remove 1 (não fraturado) |
| Divine | rerrola os valores de todos os mods, **inclusive o fraturado** (confirmado pelo autor em 30/11/2026) |
| Fracturing | raro com 4+ mods: fratura 1 (não sai mais) |
| Greater / Perfect | Transmutation e Augmentation: nível mínimo do mod 44 / 70; Regal, Exalted, Chaos: 35 / 50 (valores do PoE2DB) |
| Profanar (ossos) | raro com vaga: adiciona **1 modificador profanado não revelado** (ocupa a vaga; 1 por item). Ossos: armadura/escudo = **Rib**, arma = **Jawbone**, anel/amuleto/cinto = **Collarbone**; **Gnawed** só em item de iLvl ≤ 64, **Preserved** sem limite, **Ancient** (nível mínimo 40). Para revelar, **clique no modificador roxo no item**: 3 opções de famílias que o item ainda não tem (sem custo) |
| Alloys (Temple) | raro: tira 1 e garante o modificador do Alloy para a classe (Protective, Prismatic, Sovereign, Celestial, Transcendent, Runic, Swift, Expansive, Cyclonic...); ícone do PoE2DB (o poe.ninja não lista) |
| Essências corrompidas (Hysteria, Delirium, Abyss...) | agem como as Perfect |
| Flux | mágico/raro: troca todas as resistências elementais do tipo indicado pela do flux (Blazing=fogo, Chilling=gelo, Crackling=raio, Void=caos), no mesmo tier. Converte uma resistência de cada vez até aparecer a de destino (o item não pode ter duas do mesmo tipo) e recusa se já tem a de destino; essas regras **não foram conferidas** no jogo. Alchemy com presságio Sinistral/Dextral dá 3 do lado escolhido e 1 do outro (também não conferido) |
| Soquetes (runas, núcleos de alma, ídolos) | o item tem soquetes (armadura de corpo 2, arco 2, escudo 1; campo "Soquetes" no topo); o material ocupa um soquete vazio e o efeito aparece em verde-água; **clicar no soquete** (sem material na mão) tira a runa. Efeitos por classe vêm do PoE2DB (aba Augment) |
| Altered Collarbone | como o Collarbone, mas a revelação também oferece modificadores **Otherworldly** (anel, amuleto, cinto) |
| Essências | mágico → raro com o mod garantido (Lesser/Normal/Greater); **Perfect** (raro) remove 1 e garante o mod; só do que existe para a classe |
| Presságios | Sinistral = só prefixo, Dextral = só sufixo (Alchemy, Chaos, Exalted, Annulment); Whittling (Chaos tira o de menor nível); Greater (Exalted +2, Annulment −2). Valem só para a **próxima** moeda e são consumidos. Também: **Light** (Annulment só tira profanado), **Homogenising** (Exalted com tag que o item já tem), **Necromancy** Sinistral/Dextral (profanar só prefixo/sufixo), **Blackblooded/Liege/Sovereign** (uma opção de Kurgal/Amanamu/Ulaman na revelação; só armas e bijuterias), **Abyssal Echoes** (rerrola as opções da revelação uma vez), **Putrefaction** (troca tudo por até 6 não revelados e **corrompe**: item corrompido recusa moedas, mas ainda revela) |

Sorteio: entre as linhas com **nível ≤ iLvl**, nível ≥ mínimo da moeda, **família ainda fora do item** e **vaga no lado** (mágico 1+1, raro 3+3), com a chance = peso / soma dos pesos
(os totais batem com o PoE2DB e o Craft of Exile: arco, prefixos = 44755). O tier T1 é o de maior nível da família.

## De onde vem cada modificador

Na coluna da direita, as abas **Base · Profanados · Essências** mostram a origem: **Base** = a pool que sai das moedas (com as etiquetas **E** = também sai por essência e **P** = também sai por profanação); **Profanados** = os que só saem por profanação, com o lorde do Abismo (Amanamu, Kurgal, Ulaman); **Essências** = cada essência e o que ela garante nesta classe (Lesser/Normal/Greater/Perfect). No item, modificadores de essência e profanados têm a etiqueta da origem.

## Fontes de modificador (aba Outros)

O PoE2DB separa por onde o modificador entra: **Base** (moedas), **Profanados** (ossos), **Essências**, **Perfect/Alloy**, **Augment** (soquetes), **Bonded** (efeitos extras de runas combinadas; **não implementado**), **Corrupted** (implícitos da Vaal), **Orb of Sacrifice** (implícitos aprimorados), influências da liga (**Medved's Tending** = Soul, **Thrud's Might** = Destruction; outras classes têm Chronomancy, Marksman, Decay, Berserking), **Otherworldly** (Altered Collarbone) e **The Genesis Tree** (Minion/Caster). Elas aparecem na pool como abas e em **Outros** com a explicação; só Base, Profanados, Essências, Alloys, Flux, Soquetes e Altered Collarbone são aplicáveis no simulador. O que cada influência/Árvore faz **na prática** não foi conferido no jogo.

## Dados

- `npm run craft:data` (`scripts/import-poe2db-craft.mjs`) lê as páginas de classe do **PoE2DB** (`/us/` e `/pt/`: o JSON embutido `ModsView` + a lista de bases), guarda o HTML em
  `scripts/.cache-poe2db/` (fora do Git, 1,5 s entre pedidos) e gera `public/data/craft/<Classe>.json` + `index.json` (~1,1 MB no total; cada classe carrega só quando aberta).
- Para **adicionar uma classe**: incluir o slug em `CLASSES` do script (ver a página no PoE2DB), rodar o script, criar `craft.class.<slug>` nos dois dicionários (o `check:i18n` cobra).
- Nomes e textos dos modificadores seguem o **idioma do jogo**; a interface segue o idioma do app.
- Ícones e preços: poe.ninja (Currency, Essences, Ritual = presságios, Abyss = ossos, Expedition = fluxes, Runes, SoulCores, Idols), pelo nome em inglês do item, **pedidos em paralelo** e guardados 6 h no `localStorage` (`gde.craft.prices.v1`) para aparecerem na hora; começam a carregar quando a aba Ferramentas abre. Se um nível (ex.: Lesser) não tem imagem, usa a do tipo (`iconAny`); imagens das bases: baixadas pelo `npm run craft:data` para `public/icons/bases`. **Os ícones moram dentro do app**: `npm run icons` baixa os do poe.ninja para `public/icons/ninja` (~5,7 MB, 576 arquivos) e gera `public/data/icons.json`; o `IconsService` entrega o arquivo local e só usa o endereço da internet como reserva (item novo). O mesmo vale para a Economia e para os guias.

## Ainda não existe (próximos passos)

- **Vaal/corrupção** (fora a do Putrefaction) e **Orbs of Sacrifice** (precisam do implícito de corrupção), **Catalysts** e qualidade (os valores do item não mudam com qualidade), efeitos **Bonded** das runas, aplicar influências da liga (Medved's Tending, Thrud's Might...) e a Árvore Gênese (só aparecem listadas).
- Outros presságios (Catalysing Exaltation, Sanctification, Corruption...). A regra "1 profanado por item" vem da prática do jogo e **não foi conferida**.
- **Importar o item do jogo** (Ctrl+C) e **salvar itens**; as abas "Planejador" (calculadora de chance por requisitos), "Modificadores" e "Meus itens" do desenho do autor; o simulador de fluxo.
- Outras classes: elmos, luvas, botas, armas (exceto arcos), joias, flasks, waystones, tablets, relics.
- Testes no jogo: ver [../TESTES_PENDENTES.md](../TESTES_PENDENTES.md).
