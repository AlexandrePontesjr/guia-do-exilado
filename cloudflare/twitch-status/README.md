# Worker da live (Cloudflare): passo a passo para o autor

Faz o selo "Ao vivo · Vem assistir!" do rodapé acender na hora. O Worker consulta a Twitch e devolve um JSON pequeno; o app só lê esse endereço.
Custo: **grátis** (plano gratuito da Cloudflare: 100 mil pedidos por dia, sem cartão).

> **Nunca cole o Client ID nem o Client Secret da Twitch em chat, issue, commit ou arquivo do projeto.** Eles só entram no painel da Cloudflare, como segredos.
> Os nomes dos menus podem variar um pouco nos painéis; o caminho é o mesmo.

## 1. Twitch: um aplicativo para o Worker

1. Entre em <https://dev.twitch.tv/console/apps> com a conta da Twitch (ative a verificação em duas etapas se ela pedir).
2. **Register Your Application**, preenchendo:
   - **Name:** `guia-do-exilado-worker` (qualquer nome único);
   - **OAuth Redirect URLs:** `http://localhost`;
   - **Category:** `Application Integration`;
   - **Client Type:** `Confidential`.
3. Abra o aplicativo criado (**Manage**), copie o **Client ID** e clique em **New Secret** para gerar o **Client Secret**. Deixe essa aba aberta para o passo 3.

(Criar um aplicativo novo mantém o robô do GitHub funcionando como reserva. Se gerar um novo segredo no aplicativo antigo, o robô antigo para.)

## 2. Cloudflare: criar o Worker

1. Crie uma conta gratuita em <https://dash.cloudflare.com/sign-up> (e-mail e senha; não precisa de domínio nem de cartão).
2. No menu: **Workers & Pages → Create application** e escolha **Start with Hello World!** (modelo de Worker). Nome: `guia-twitch-status`. Clique em **Deploy**.
   **Não** use "Upload your static files" / "Drag and drop": é o caminho do Pages (site estático), ele recusa `worker.js` e pede `wrangler`.
3. Clique em **Edit code**, apague o exemplo e cole **todo** o conteúdo do arquivo [`worker.js`](worker.js). Clique em **Deploy**.

## 3. Cloudflare: os segredos

1. No Worker: **Settings → Variables and Secrets → Add**.
2. Adicione, com o tipo **Secret**:
   - `TWITCH_CLIENT_ID` = o Client ID do passo 1;
   - `TWITCH_CLIENT_SECRET` = o Client Secret do passo 1.
3. (Opcional) tipo **Text**: `TWITCH_CHANNEL` com outro canal. O padrão é `zahduk`.
4. **Deploy** para valer.

## 4. Testar

Abra o endereço do Worker no navegador (aparece em **Settings → Domains & Routes**, algo como `https://guia-twitch-status.SEU-USUARIO.workers.dev`).
Deve mostrar uma linha de JSON:

```json
{"live":false,"title":"","game":"","viewers":0,"updated":"2026-11-30T03:00:00.000Z"}
```

Durante uma live, `live` vira `true` com o título, o jogo e os espectadores. Se aparecer `{"error":"segredos nao configurados"}`, volte ao passo 3. Se aparecer `{"error":"token HTTP 400"}` (ou 403), o Client ID ou o Secret está errado.

## 5. Ligar o app

Mande **só o endereço do Worker** (ele é público, não tem segredo) e o app passa a usá-lo: o valor vai em `WORKER_URL` em `electron/channel.cjs`. O arquivo do GitHub continua como reserva.

## Como funciona (resumo)

- Cache de ~45 s: não importa quantos usuários, a Twitch é consultada poucas vezes por minuto.
- O app consulta a cada 3 minutos (só com o Worker ligado). Se o limite diário grátis da Cloudflare acabar ou o Worker cair, o app cai no arquivo do GitHub.
- O Worker devolve só campos públicos da live (ao vivo, título, jogo, espectadores). Não recebe nem guarda nada dos usuários.
- Se um dia a live parar de aparecer: abra o endereço do Worker (passo 4) para ver se há erro e confira os segredos.
