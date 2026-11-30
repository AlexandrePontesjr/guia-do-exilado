Projeto: Guia do Exilado (open source, MIT, pt-BR)
Pasta: E:\Inteligencia Artificial\Guia do Exilado

Objetivo: reescrever, em Angular + Electron, as funções de Path of Exile 2
do Exile-UI (https://github.com/Lailloken/Exile-UI, AutoHotkey, licença MIT),
com interface premium. Escopo inicial: Act Tracker e Regex. Só PoE2.

Primeiro passo: clonar o Exile-UI numa pasta de referência FORA do projeto
(ex.: E:\Inteligencia Artificial\_referencia\Exile-UI), analisar o
Act-Tracker (parser de guias, areaIDs, condições, timer, leitura do
Client.txt) e os módulos de search-strings, e me apresentar um resumo
antes de escrever código.

Arquitetura: Angular (standalone components) dentro do Electron, com duas
janelas: (1) janela principal (Campanha / Regex / Configurações, abas de
Ato, lista de etapas) e (2) overlay HUD transparente, sempre no topo e com
clique atravessando (ato, objetivo, destino, timers Total/Ato, "Ver rota").
Serviços: LogWatcherService (tail do Client.txt, eventos de área e nível),
GuideEngine (páginas, areaID, condições league-start/optionals, progresso),
TimerService (pausa por perda de foco, AFK >10s e hideout opcional; export
CSV por ato), módulo Regex. i18n em pt-BR desde o início.

Regras:
- Não ler valores nem barras da tela (nada de OCR de EXP). Mostrar nível
  (via log) e indicador de nível da área (over/under-level).
- Respeitar a política de desenvolvedores da GGG.
- Manter o aviso de copyright do Exile-UI e creditar as fontes de dados
  (PoB, poedb). O guia padrão do PoE2 deles deriva do guia do u/xebtria,
  então escrever o guia da campanha do zero ou pedir permissão.
- Design baseado nos dois mockups (tema escuro, detalhes em cobre/laranja,
  tipografia serifada, azul para destaques no HUD).

Decisões já tomadas:
- Regex = gerador de buscas de gemas (≤250 caracteres, em partes) + biblioteca
  de strings salvas; tudo copiado para a área de transferência.
- Autor público: Zahduk. Nunca expor nome real, e-mail ou caminhos pessoais
  (ver docs/REGRAS.md).
- Omnikey no CapsLock (uma tecla = um Ctrl+Alt+C), atalhos só com o PoE2 em foco.

Estado atual e próximos passos: docs/STATUS.md (atualizar a cada entrega).
Regras detalhadas: docs/REGRAS.md. Segurança/anti-cheat: docs/SEGURANCA.md.

Retomando o trabalho (novo chat): ler primeiro docs/STATUS.md ("Para retomar rápido" e "Falta o autor testar no jogo"),
depois docs/REGRAS.md (seção 8, como trabalhar) e docs/ARQUITETURA.md. Última versão no GitHub: 0.5.4. A versão só sobe quando o autor pedir; testes saem em release-teste/ com `npm run dist:teste`. Há também o estudo docs/ESTUDO_PRICE_CHECK.md (checagem de preço).

Idioma: interface (pt-BR/English) e idioma do jogo (padrão inglês) são separados; tudo que é do jogo (itens, mods, gemas, áreas, raridades) segue o idioma do jogo, com nomes oficiais do PoE2DB (docs/REGRAS.md, seção 4). Texto: só tokens --fs-* (src/styles.scss). Layout da janela principal: responsivo, sem largura máxima fixa (REGRAS 4b).
