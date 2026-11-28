# Políticas da GGG (resumo para o Guia do Exilado)

Resumo em português, parafraseado, das regras da Grinding Gear Games que afetam uma
ferramenta como o Guia do Exilado. **Não é aconselhamento jurídico** e não substitui
as páginas oficiais: em caso de dúvida, vale o texto original (e ele muda com o tempo).
Anotado em 2026-11-28. Complementa o [SEGURANCA.md](SEGURANCA.md).

## Fontes

| Fonte | Situação |
| --- | --- |
| https://www.pathofexile.com/developer/docs (seção de políticas de terceiros) | Lida |
| https://www.pathofexile.com/developer/docs/authorization | Lida |
| https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy | Termos lidos; fim da Política de Privacidade só resumido |
| Página de suporte "Third-Party Tools and Programs" (support.pathofexile.com) | **Não lida** (falha de DNS) |
| https://www.pathofexile.com/trade/about | **Não lida** (HTTP 403) |

Pendências: reler as duas páginas não lidas pelo navegador e conferir o texto exato da
regra de macros/overlay (a frase "uma ação por tecla" não aparece literal nas páginas lidas).

## 1. Tipos de aplicação (developer/docs)

Do menos para o mais arriscado para o jogador:

1. **Sites e web apps** que chamam a API: risco mínimo para o jogador.
2. **Executáveis independentes do jogo**: "não encorajados, mas permitidos"; precisam usar
   cliente OAuth público.
3. **Executáveis que interagem com o jogo ou com os arquivos do jogo**: a GGG os trata como
   contrários aos Termos (itens 7b, 7c e 7i na redação da documentação) e fala em banimento.

> Ponto de atenção para nós: o app lê o `Client.txt` (arquivo do jogo, só leitura) e envia
> teclas pontuais. Comunidade e GGG toleram leitura de log e macros de uma ação por tecla,
> mas esta é a faixa de maior risco da lista. Mudanças que aumentem o contato com o jogo
> exigem revisão deste documento antes.

## 2. Regras de macro (automação de teclas/entradas)

- O disparo tem que ser **manual**, pelo jogador. Nada de timers, reação a mudança de arquivo
  ou leitura de tela como gatilho.
- Cada invocação tem **uma função fixa**, sem alternar entre ações.
- Cada invocação faz **no máximo uma ação** que interage com o jogo (um comando ou uma
  mensagem de chat conta como uma).

## 3. Regras de overlay

- O jogador precisa saber o que o app lê (tela, área de transferência, logs).
- Leitura de tela ou da área de transferência só **uma vez por tecla apertada** pelo jogador.

## 4. Termos de Uso (resumo)

Exigem autorização por escrito da GGG para: modificar o cliente ou seus dados (7.2); usar
bots ou software automatizado no acesso ao site/serviços (7.3); sobrecarregar servidores
(7.4); conectar aos servidores com software que não seja o cliente oficial (7.5); extrair
dados do site (7.6); fazer engenharia reversa ou descobrir protocolos (7.9).

Outras cláusulas:
- **APIs (22)**: seguir a documentação e as políticas; respeitar limites; não contorná-los;
  a GGG pode mudar ou remover APIs a qualquer momento.
- **Troca de itens (23)**: uso pessoal e não comercial, pelo mecanismo do jogo e APIs oficiais.
- **Links e marca (24)**: não usar logo/marca da GGG sem aprovação prévia por escrito.
- **Credenciais (16)**: manter em sigilo.
- **Conta (6 e 17)**: a GGG pode restringir ou encerrar contas a seu critério, sem aviso.
- **Streaming (8)**: gravar e transmitir é permitido; a GGG pode pedir remoção.
- **Anti-cheat**: segundo o resumo da privacidade, a GGG coleta lista de processos (PC),
  identificadores de hardware e dados ligados a detecção de trapaça.

## 5. Exigências para quem usa a API

- **User-Agent obrigatório**: `OAuth {clientId}/{versão} (contact: {contato}) ...`.
- Respeitar os cabeçalhos `X-Rate-Limit-*` e `Retry-After`; limites são dinâmicos.
- Erros 4xx (401, 403, 429…) contam como requisições inválidas; excesso restringe o acesso.
- Só usar endpoints documentados ou os Data Exports; não usar endpoints internos.
- Não compartilhar nem embutir credenciais/segredos no binário distribuído.
- **Aviso obrigatório** em apps públicos, visível: "This product isn't affiliated with or
  endorsed by Grinding Gear Games in any way."
- Não usar logos da GGG de forma que imite plataformas oficiais.
- A IP do jogo não pode gerar receita comercial (inclui itens físicos e copiar assets para
  outros jogos).
- Novos registros de aplicação estavam **suspensos** na data da leitura.

### OAuth

- App de desktop = cliente **público**: só Authorization Code + PKCE, redirect local
  (`http://127.0.0.1:porta/callback`), sem escopos `service:*`, token de acesso 10 h,
  refresh 7 dias, limite compartilhado entre todos os clientes públicos.
- Escopos de conta: `account:profile`, `leagues`, `stashes`, `characters`,
  `league_accounts`, `item_filter`. Um token com escopo de conta dá acesso a dados da conta:
  guardar com cuidado, nunca compartilhar.

## 6. Checklist antes de qualquer função nova

- [ ] Dispara só por tecla/clique do jogador? Uma ação por disparo?
- [ ] Não lê memória, não injeta, não abre handle do processo, não captura tela/OCR?
- [ ] Leitura de clipboard/log é clara para o jogador e ocorre por ação dele?
- [ ] Chamadas de rede obedecem `X-Rate-Limit-*`, `Retry-After`, User-Agent correto?
- [ ] Usa só endpoints documentados (ou o site de trade como o Exiled Exchange 2 faz)?
- [ ] Nenhum logo/marca/asset da GGG de forma que sugira afiliação? Aviso de não-afiliação presente?
- [ ] Imagens e textos são nossos (ou com licença creditada)?
- [ ] Em dúvida? **Não entra.**

## 7. Observação sobre as ilustrações da Campanha

As artes de fundo (uma por ato, em `public/art/`, ver [ARTE_PROMPTS.md](ARTE_PROMPTS.md)) devem ser **originais**
(geradas por IA a partir de texto), sem arte, mapas ou capturas do jogo, para não esbarrar na regra de assets da GGG.
Atenção: a imagem usada hoje nos interlúdios (`ato-5/6/7.webp`) parece uma captura do jogo; trocar por arte original
quando houver.
