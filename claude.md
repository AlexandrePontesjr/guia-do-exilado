Projeto: Guia do Exilado (open source, MIT, pt-BR)
Pasta: E:\Inteligencia Artificial\Guia do Exilado

O que é: app em Angular (standalone) + Electron com as funções de Path of Exile 2 do Exile-UI
(https://github.com/Lailloken/Exile-UI, AutoHotkey, MIT), reescritas com interface premium. Só PoE2.
Duas janelas: principal (Campanha, Regex, Mapas, Guias, Builds, Economia, Ferramentas; Configurações e Ajuda ficam em botões ao lado dos controles da janela) e overlay HUD
transparente, sempre no topo e com clique atravessando. Briefing original: docs/BRIEFING_INICIAL.md.

Regras que valem sempre (detalhes em docs/REGRAS.md):
- Nada de ler valores ou barras da tela (sem OCR), nada de ler memória ou injetar. Respeitar a política da GGG
  (docs/POLITICAS_GGG.md, docs/SEGURANCA.md). Uma tecla do jogador = uma ação; atalhos só com o PoE2 em foco.
- Autor público: Zahduk. Nunca expor nome real, e-mail ou caminhos pessoais.
- Manter o aviso de copyright do Exile-UI e creditar as fontes (PoB, poe2db, poe.ninja). Guia da campanha: texto próprio.
- Design: tema escuro, cobre/laranja, serifada, azul no HUD. Texto só com tokens --fs-* (src/styles.scss);
  layout da janela principal responsivo, sem largura máxima fixa (REGRAS 4b).
- **Tudo que for feito sempre em português E em inglês** (decisão de 30/11/2026): texto de interface, guias, campanha, builds, mensagens
  da bandeja/erros e docs de uso; nada fixo em português no código. Rodar `npm run check:i18n` antes de entregar (REGRAS 4).
- Interface (pt-BR/English) e idioma do jogo (padrão inglês) são separados; tudo que é do jogo segue o idioma do jogo,
  com nomes oficiais do PoE2DB (REGRAS 4).
- Não subir nada ao GitHub e não mudar a versão sem o autor pedir. Depois de mudanças no app, gerar o EXE de teste:
  `npm run dist:teste` (sai em release-teste/; conferir o log inteiro e a data dos arquivos).
- Responder em português do Brasil. Dizer claramente o que não foi testado dentro do jogo.

Decisões já tomadas:
- Regex = gerador de buscas de gemas (≤250 caracteres, em partes) + biblioteca de strings salvas; tudo copiado para
  a área de transferência.
- Omnikey no CapsLock (uma tecla = um Ctrl+Alt+C), atalhos só com o PoE2 em foco.
- Imagens e ícones da GGG/PoE2 podem ser usados (decisão de 29/11/2026): o app é gratuito e nunca será monetizado.

Retomando o trabalho (novo chat): ler docs/STATUS.md (curto: "Para retomar rápido", bugs e próximos passos).
Ele traz a tabela "Onde está cada coisa". Leia só o que o trabalho pedir:
- mexer em código: docs/ARQUITETURA.md; em regras/estilo: docs/REGRAS.md (seção 8, como trabalhar);
- criar ou editar um guia da aba Guias: docs/funcionalidades/guias.md (inclui o tom de escrita pedido pelo autor);
- aba Builds (cadastrar build/criador): docs/funcionalidades/builds.md;
- checagem de preço: docs/funcionalidades/checagem-preco.md e docs/ESTUDO_PRICE_CHECK.md;
- guia da campanha / GuideEngine: docs/funcionalidades/guide-engine.md;
- o que o autor precisa testar: docs/TESTES_PENDENTES.md; limitações: docs/LIMITACOES.md;
- histórico: docs/CHANGELOG.md e docs/releases/ (o que ainda não saiu: docs/releases/EM_DESENVOLVIMENTO.md).
Última versão no GitHub: 0.6.5 (a versão atual está no topo do STATUS).
