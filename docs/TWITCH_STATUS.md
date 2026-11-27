# Selo da live no rodapé (Twitch / YouTube)

O rodapé do app mostra um selo do canal do autor:
- **Ao vivo na Twitch**: ponto vermelho pulsando, "Ao vivo na Twitch", o jogo da live e, ao passar o mouse, o título e quantas pessoas assistem. Clicar abre a live.
- **Offline**: botão do **YouTube** e um ícone pequeno da Twitch ao lado.

## Como funciona (e por que é seguro)

1. O workflow [`.github/workflows/twitch-status.yml`](../.github/workflows/twitch-status.yml) roda a cada ~5 minutos no GitHub Actions, consulta a **API oficial da Twitch** e grava um JSON pequeno na branch `status` (`twitch.json`: `live`, `title`, `game`, `viewers`, `updated`).
2. O app só **lê esse arquivo público** (`raw.githubusercontent.com`). Ele não fala com a Twitch, não usa chaves e não envia nada do usuário.
3. Se o arquivo não existir, estiver velho (mais de 40 min) ou a rede cair, o selo mostra o YouTube.
4. O usuário pode desligar em **Configurações → Mostrar o selo do canal**: com a opção desligada, o app não faz essa consulta.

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

## Trocar os canais

Os endereços ficam em `src/app/core/channel.service.ts` (`TWITCH_URL`, `YOUTUBE_URL`) e o nome do canal consultado, em `TWITCH_CHANNEL`.
