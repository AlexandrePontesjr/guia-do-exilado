# Em desenvolvimento (sem número de versão)

Notas do que já está no código mas ainda não saiu numa versão. Quando o autor pedir a próxima versão, estas notas viram o `vX.Y.Z.md` e este arquivo é esvaziado.

- **Aviso (!) vermelho no topo**, à esquerda do ?, só quando há problema (jogo como administrador, atalho recusado pelo Windows); clique leva a Configurações → Atalhos. Detecção do jogo como administrador e correção do reconhecimento de abas de navegador como se fossem o jogo.
- **Aplicativo completo em inglês e em português** (Configurações → Idioma): guias, passos e recompensas da campanha, builds, árvore de decisão e simulador de craft, macros/buscas/alarmes/notas iniciais, exportação CSV, datas e números, bandeja, diálogos e mensagens de erro do trade e do atualizador. Na 1ª abertura o idioma segue o do Windows. `npm run check:i18n` confere os dois idiomas. **Idioma do jogo detectado:** ao copiar um item de um cliente em português ("Classe do Item:"), os nomes do jogo no app passam para português, a não ser que o jogador já tenha escolhido o idioma do jogo à mão.
- **Otimização de memória:** janelas de overlay raras (macros, regex rápido, prévia do preço, alarme/nota) criadas só quando precisam aparecer; RAM de ~1056 MB para ~650 MB ao abrir. Detalhes em [../OTIMIZACAO.md](../OTIMIZACAO.md).
