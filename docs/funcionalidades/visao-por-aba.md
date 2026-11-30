# O que existe hoje, aba por aba

Movido do `STATUS.md` (estado em 30/11/2026). Detalhes por assunto: [checagem-preco.md](checagem-preco.md), [guide-engine.md](guide-engine.md), [guias.md](guias.md), [../ARQUITETURA.md](../ARQUITETURA.md). Textos de notas mais antigos: [../releases/NOTAS_TECNICAS_0.4-0.5.md](../releases/NOTAS_TECNICAS_0.4-0.5.md).

- **Campanha** (uma aba, quatro visões): *Progressão* (rota do ato + objetivo atual com a paisagem ao fundo, faixa de
  progresso por ato e cronômetro), *Recompensas* (32 bônus permanentes: 24 pontos passivos, 100 Spirit, resistências, vida/mana,
  escolhas e utilidades; dados em `public/data/campaign-bonuses.json`), *Desempenho* (cronômetro, tempos por ato, comparação com o
  melhor registro, CSV) e *Ajustes* (guia, cronômetro, HUD e atalhos de navegação).
- **Regex**: *Criar* (tudo visível em três painéis com ícones + resumo fixo à direita, "Marcar todas/Limpar" por grupo, classes de
  item incluindo espadas, machados e armadilhas), *Biblioteca* (linhas compactas), *Meus RegEx* (Acesso rápido na ordem do F6 e
  demais buscas), *Ajustes* (tecla F6, só favoritas, fechar depois de escolher, lembrar a última, colar no campo de busca).
- **Mapas**: *Classificação* (3 caveiras de perigo, 3 estrelas de interesse, mínimos), *Busca de waystones*, *Perfis e overlay*
  (perfis de build e de farm, opções do overlay e **Item info/omnikey**).
- **Macros**: atalhos F3/F5, lista com ícone/descrição/comando e edição por linha, prévia do menu do jogo.
- **Preço** (sem aba própria): atalhos Ctrl+D / Ctrl+Alt+D, janela `#/price`; ajustes em Configurações → Preço. Ver [checagem-preco.md](checagem-preco.md).
- **Configurações** (menu lateral, linhas compactas): Aparência e idioma · Integração com o jogo (log, personagem) · Atalhos (todos,
  os mesmos das abas) · Overlays (tamanho dos overlays e liga/desliga de HUD, item e waystone) · Transmissão (OBS) · Comportamento
  (ESC, bandeja, atualizações) · Sobre e créditos. O selo do canal no rodapé é fixo (sem opção).
- **Overlays**: HUD (com dica do vendedor, opcional por área, recompensas de chefes), popup de item/waystone, menu de macros e menu
  rápido de regex (mesmo visual, sempre junto ao mouse), espelho do OBS.
- **Janela por cima do jogo**: segurar ESC abre o Guia sem pausar; app na bandeja; atualizador pelo GitHub; selo da live (Twitch/YouTube).
- **Builds** (nova, após a 0.5.4): biblioteca de builds de criadores, com filtros e página de detalhes; ver [builds.md](builds.md).
- **Ajuda e Configurações** (após a 0.5.4): a aba Configurações virou o botão de **engrenagem** na barra de cima, ao lado dos botões da janela, e à esquerda dela fica o botão **?**, que abre a **Central de ajuda** (`shared/help-dialog.component.ts`, aberta por `core/help.service.ts`): atalhos lidos da configuração do jogador (nunca teclas fixas no código), agrupados por função, com "Desligado" e "Não configurado" quando for o caso; link "Personalizar atalhos" (`/configuracoes?s=hotkeys`); suporte, bugs e sugestões pelo Discord (canais #bugs e #sugestoes); documentação e GitHub; versão do app (vinda do atualizador). Fecha com ESC, clique fora ou no X. Os endereços ficam em `core/channel.service.ts`.

