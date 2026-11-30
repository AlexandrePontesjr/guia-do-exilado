# Selo da live no rodapé (Twitch / YouTube)

O rodapé do app mostra um selo do canal do autor:
- **Ao vivo na Twitch**: ícones do Discord e do YouTube, um separador e a Twitch com ponto vermelho pulsando e "Ao vivo · Vem assistir!". Ao passar o mouse na Twitch: título, jogo e quantas pessoas assistem. Clicar abre a live.
- **Offline**: **Discord** no canto direito, junto do YouTube e da Twitch (ícone + frases que rolam para cima: "Venha fazer parte", "Mais de 1.100 membros", "Comunidade ativa", "Guias, builds, estratégias e dicas"), seguido dos ícones do **YouTube** e da **Twitch**. Em janela estreita (<860 px) fica só o ícone do Discord.
- O convite do Discord (`DISCORD_URL`) e os textos (`channel.dc1` a `dc4`) ficam em `channel.service.ts` e nos arquivos de i18n; o número de membros é texto fixo e precisa ser atualizado à mão.

## Como funciona (e por que é seguro)

1. O workflow [`.github/workflows/twitch-status.yml`](../.github/workflows/twitch-status.yml) roda a cada ~5 minutos no GitHub Actions, consulta a **API oficial da Twitch** e grava um JSON pequeno na branch `status` (`twitch.json`: `live`, `title`, `game`, `viewers`, `updated`).
2. O app só **lê um endereço público** (hoje o Cloudflare Worker do autor, com esse arquivo do GitHub como reserva, ver abaixo). Ele não fala com a Twitch, não usa chaves e não envia nada do usuário.
3. Se o endereço não responder, o status estiver velho (mais de 40 min) ou a rede cair, o selo mostra o estado offline.
4. A consulta do selo fica **sempre ativa**: não há opção para desligar no app (a opção foi removida na 0.4.4). Se o autor quiser oferecer isso, é uma opção nova em Configurações.

A branch `status` tem sempre **um único commit** (o robô faz force-push), então o histórico do projeto não enche.

## Configuração única (só o autor)

1. Em <https://dev.twitch.tv/console/apps>, entre com a conta da Twitch e crie um aplicativo:
   - **Name**: qualquer nome único (ex.: `guia-do-exilado-status`);
   - **OAuth Redirect URLs**: `http://localhost`;
   - **Category**: `Application Integration`;
   - **Client Type**: `Confidential`.
2. Copie o **Client ID** e gere um **Client Secret**.
3. No repositório: **Settings → Secrets and variables → Actions → New repository secret**:
   - `TWITCH_CLIENT_ID`
   - `TWITCH_CLIENT_SECRET`
4. (Opcional) Em **Variables**, `TWITCH_CHANNEL` com outro canal. O padrão é `zahduk`.
5. Em **Actions → Twitch status → Run workflow**, rode uma vez para testar. Depois, a branch `status` aparece sozinha.

Os segredos ficam só no GitHub e **nunca** vão para o código nem para o app. Sem os segredos, o workflow não faz nada e o selo mostra o YouTube.

> O GitHub desliga workflows agendados depois de 60 dias sem nenhuma atividade no repositório. Se o selo parar de mostrar a live, é só reativar em Actions.

## Problema conhecido: o selo não aparece quando a live começa (30/11/2026)

O robô agendado (`*/5 * * * *`) **quase não roda**: o GitHub atrasa ou descarta agendamentos. Em 27–29/11 o histórico mostra uma execução a cada 4 a 9 horas, em vez de a cada 5 minutos. O app ignora status com mais de 40 minutos, então, na prática, ele mostra "offline" quase o tempo todo. Não é bug do app. **Decisão do autor (30/11/2026): usar um Cloudflare Worker.** Estado: o código (`cloudflare/twitch-status/worker.js`, testado com a Twitch simulada) e o passo a passo para o autor (`cloudflare/twitch-status/README.md`) estão prontos, e o app já lê o Worker quando `WORKER_URL` (em `electron/channel.cjs`) é preenchido; o arquivo do GitHub vira reserva e a consulta passa a ser a cada 3 min. **Publicado em 30/11/2026** em `https://guia-twitch-status.zahduk.workers.dev/` (respondeu certo, com cache de 45 s); `WORKER_URL` já está preenchido. Falta só confirmar com uma live de verdade. Plano original:
1. O autor cria uma conta gratuita na Cloudflare e um Worker; guarda `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` como segredos do Worker (nunca no código nem no app).
2. O Worker pede o token da Twitch (cliente "client credentials"), consulta `helix/streams?user_login=zahduk`, guarda a resposta em cache por ~30–60 s e devolve o mesmo JSON de hoje (`live`, `title`, `game`, `viewers`, `updated`).
3. No app, trocar `STATUS_URL` em `electron/channel.cjs` pela URL do Worker (a validação, o limite de 40 min e o selo continuam iguais) e atualizar `docs/PRIVACIDADE.md` (o app passa a ler um endereço do autor na Cloudflare, sem enviar dados do usuário).
4. Opcional: manter o robô do GitHub como reserva.
Alternativas descartadas: agendador externo chamando o GitHub (precisa de token) e serviço de terceiros (decapi.me).

## Trocar os canais

Os endereços ficam em `src/app/core/channel.service.ts` (`TWITCH_URL`, `YOUTUBE_URL`, `DISCORD_URL`) e o nome do canal consultado, em `TWITCH_CHANNEL`.
