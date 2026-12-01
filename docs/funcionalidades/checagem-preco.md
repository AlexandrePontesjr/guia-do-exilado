# Checagem de preço

Movida do `STATUS.md` (o título antigo dizia "novo, não publicado"; ela saiu na 0.5.3). O texto abaixo descreve a primeira fase; as melhorias seguintes estão em [../releases/NOTAS_TECNICAS_0.4-0.5.md](../releases/NOTAS_TECNICAS_0.4-0.5.md) (bloco 0.5.3). Estudo do Exiled Exchange 2 em [../ESTUDO_PRICE_CHECK.md](../ESTUDO_PRICE_CHECK.md).

Modelo do Exiled Exchange 2 (estudo em [ESTUDO_PRICE_CHECK.md](../ESTUDO_PRICE_CHECK.md)).
- **Atalhos (editáveis em Configurações → Preço e Atalhos):** *fecha sozinho* (padrão Ctrl+D: fecha ao afastar o mouse; segurar o modificador mantém aberta) e *sem fechar sozinho* (padrão Ctrl+Alt+D: fecha com Esc, × ou clique fora).
- **Janela:** abre ao lado do painel do jogo, do lado oposto ao cursor (fórmula do EE2: painel = 986/1600 da altura), 460 px a 1080p, sem roubar o foco do jogo (só pega o teclado ao clicar num campo de número e devolve o foco ao jogo no Enter).
- **Entrada da tecla (igual ao EE2):** solta as teclas do atalho, aperta só os modificadores que faltam (Ctrl+Alt) e toca C, soltando 10 ms depois; atalhos registrados a cada 150 ms conforme o foco do jogo; a leitura da área de transferência roda a cada 40 ms enquanto espera o item.
- **Faixa de cima (EE2):** vem por categoria ("Categoria: Amulet"); clicar troca para a base ("Gold Amulet") e de volta. Corrompido à direita (clique alterna). Até 20 anúncios, sem "mostrar mais" (o EE2 também não tem). Waystone: só "Waystone (Tier N)", sem nome nem iLvl. Tiers: T1 amarelo cheio, T2 verde, T3 dourado simples.
- **Mods padrão (EE2):** nenhum mod vem marcado; só os pseudo-mods (resistência elemental, resistência a caos, vida), defesa pura/DPS elemental alto e, em waystones, raridade do item e dos monstros. Mods somados ficam em "Ocultos". Únicos com até 3 mods: todos marcados.
- **Velocidade:** dados do site, liga e câmbio são aquecidos 4 s depois de abrir o app; busca + 2 páginas de anúncios em paralelo (~0,6 s com tudo quente); limites iniciais de taxa iguais aos que o site informa.
- **Limites de taxa:** cada regra do servidor tem a própria lista de pedidos (como o RateLimiter do EE2). Antes, uma lista única fazia os pedidos que o servidor já contava na janela de 6 h parecerem "de agora" e bloqueava por minutos ("Aguarde 171 s").
- **Foco:** a janela nunca rouba o foco do jogo: sem `<select>` nativo (lista própria), números ajustados com a roda do mouse (Shift = 10) e duplo clique para digitar (aí o foco volta ao jogo no Enter); rede de segurança devolve o foco ao jogo se ele for perdido logo depois de abrir a janela.
- **Tamanho dos overlays:** o 100% agora é o que antes era 80% (`BASE_SCALE` em `main.cjs`; config versão 8 converte a escala antiga ÷ 0,8).
- **Processo principal:** `electron/trade.cjs` (hosts `www.pathofexile.com` e `poe.ninja`; limites `X-Rate-Limit-*`; cache de 5 min; dados em disco por 12 h). **Angular:** `core/price/` e `price/price-check.component`.
- **Testado** (EXE de teste, sem o jogo): buscas reais de anel, amuleto, waystone, único, gema e moeda, com capturas. **Falta testar no jogo:** os dois atalhos, abertura da janela, fechar sozinho/segurar Ctrl, digitar nos campos e voltar ao jogo.
- **Limitações:** itens do cliente em português são traduzidos para inglês antes de ler (`core/item-lang.ts`); sem login/ligas privadas; sem anoint (Allocates), editor de runas nem previsão de raros. Prévia do anúncio, soquetes e demais filtros: ver o primeiro bloco "Em desenvolvimento (após a 0.5.2)".

## Atualizações de 01/12/2026 (ainda sem versão)

- **Janela redesenhada** (wireframe em [../wireframes/price-check-proposta-3.html](../wireframes/price-check-proposta-3.html)): ~13% mais estreita, letra ~7% maior (`PRICE_FONT_BOOST` em `main.cjs`),
  selo de estado grande (CORROMPIDO com o Orb Vaal, Twice Corrupted com dois, Limpo), filtros em chips ("Mais" guarda data e moeda), modificadores com ícone do jogo e faixa de cor por tipo,
  tier em selo, barra de rolagem na faixa, mínimo "≥" (máximo só com "mostrar máx"), barra Pesquisar fixa e 10 resultados (+ "Ver os N anúncios no site").
- **Corrompidos:** `{ Corruption Enhancement }` e `{ Enhancement }` são *enchant* (ligados por padrão, etiqueta CORROMPIDO); "Twice Corrupted" manda `corrupted` + `twice_corrupted` e deixa os mods desligados.
- **Fraturado/craftado/profanado:** etiqueta de origem e botão "só este tipo / ou normal" (grupo `count` com mínimo 1; o site aceita). **Únicos:** ligamos mods de valor variável e variantes (Legacy of ... do Mageblood).
- **Moedas (câmbio):** cabeçalho "1 moeda ⇄ valor" (poe.ninja), "Sua pilha", moeda de pagamento escolhida (com quantidade de anúncios), preço por unidade, **lote** (pago / itens) e estoque.
- **Liga:** o nome no topo é um seletor; a liga automática é a "indexada" do poe.ninja (pode ser a liga nova enquanto o jogador ainda está na antiga); escolher grava em Configurações.
- **Referências:** PoE Overlay II (instalado no PC do autor) e Exiled Exchange 2. Faltam, em relação a eles: pseudo "Duplicates" do Mageblood, estimativa de corrupção (Σ) e etiquetas P/S de prefixo/sufixo.

## Comparação com EE2 0.16.3 e PoE Overlay II 1.70 (01/12/2026, sem versão)

Lidos o código-fonte do EE2 instalado (via mapa de fontes do próprio app) e os pacotes do PoE Overlay II instalado. Alinhado agora:
- **Pseudo-mods:** vida total soma 2 por Força, mana total soma 2 por Inteligência (desligado), energia/ES %, atributos (desligados, escondidos se pequenos) e velocidade de movimento (ligada, exceto só o implícito).
- **Armas:** DPS total (ligado com dano elemental), físico só nas armas em que ele define o preço, Espírito (cetros).
- **Defesa e dano físico em qualidade 20** (item de 0% é buscado como de 20%; "Qualidade simulada" mostra e dá para voltar).
- **Gemas:** nível só de 19 para cima (3 nos suportes Empower/Enlighten/Enhance), qualidade de 16. Charm de 10; frasco acima de 20; equipamento acima de 20 (não raros).
- **Charms, relíquias e tablets:** todos os mods ligados; tablets com faixa exata.
- **Base do item (botão novo):** ilvl (até 82), raridade, sem fraturado, implícitos, mods de tier 1 e 2 (raros com 5+ mods ficam só na base). Aparece em raros/mágicos com ilvl 67+, fraturado ou qualidade acima de 20, sem corrupção e sem estar prontos.
- **Gemas não lapidadas:** vão ao câmbio como "Uncut Skill Gem (Level N)".
- **Ainda sem equivalente** (decisão: fora ou depois): previsão de preço do poeprices.info (manda o item a terceiros), "soquete vazio de afixo" (has_empty_modifier), unguento/anoint, catalisadores, área de Trials/Logbook/Atzoatl, filtro de conta/venda do PoE Overlay, pontuação por tier/peso, sussurro/viagem ao esconderijo (ação de jogo; fora pela regra de uma tecla = uma ação).

### Ajustes de 01/12/2026 (2)
- **Print:** EE2 e PoE Overlay II não têm tratamento especial para captura de tela. O EE2 fecha ao afastar o mouse/perder o foco; o PoE Overlay II oferece "Require using the close button" e "Disable click-away closing". Seguimos o segundo: botão de **alfinete** no topo da janela (fixa: só fecha com ×, Esc ou desafixando).
- **Exata ou ampla (-10%):** perfis "Exact Match" e "Broad (-10%)" do PoE Overlay II (mínimo = valor, ou valor − 10%). Padrão: exata; a margem deixou de ser configuração.
- **Fraturado/craftado/profanado:** padrão "qualquer" (o mod especial ou o normal); "só este tipo" é escolha do jogador.
- **Janela ~16% mais estreita** (420 px) e espaçamentos menores, mesma letra; moeda do preço sempre visível junto de "Correspondência exata".
- **Imagem do item:** vem de um anúncio do mesmo tipo (o site devolve a arte); sem anúncio igual, cai no desenho da categoria.

### Ajustes de 01/12/2026 (3)
- **Estados do item:** Corrompido, Espelhado e Santificado começam em "qualquer" e alternam qualquer → sim → não, numa linha só. O filtro "2×" saiu: "Corrompido: sim" já inclui os corrompidos duas vezes.
- **Mínimo e máximo:** os campos de mínimo e máximo dos modificadores aparecem sempre; nível do item, soquetes e qualidade só têm mínimo (esse valor ou mais).
- **Janela:** 5% mais larga (441 px), ícone pequeno do item no título e arrastável pela barra de cima (com ou sem alfinete); a posição vale até a próxima checagem.
- **Unção ("Allocates X"):** a linha mostra os 3 óleos na ordem certa e o custo somado (dados do EE2 em `public/data/anoints.json`, preço do poe.ninja). Para atualizar os dados: `scripts/import-ee2-anoints.mjs`.
- **Qualidade que aumenta modificadores** (ex.: "Caster Modifiers +40%"): o Ctrl+Alt+C traz o valor sem o bônus e marca o cabeçalho com "— 40% Increased". O app aplica o bônus e mostra o mesmo número do jogo (28 → 39).
- **Amplo (-10%):** o mínimo desce 10% do valor do jogo em todos os mods (antes, nos mods com faixa de tier, descia só 10% da largura da faixa).
