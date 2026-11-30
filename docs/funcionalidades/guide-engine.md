# Regras do GuideEngine (guia da campanha)

Movido do `STATUS.md`. Código em `src/app/core/guide-engine.service.ts`; visão geral em [../ARQUITETURA.md](../ARQUITETURA.md).

- Avança só ao entrar na área de destino do passo. Entrar de novo na **mesma área** (respawn, recarga) nunca avança.
- Depois da morte, a primeira área é o renascimento e não conta; a seleção de personagem (login) zera isso e libera voltar de ato.
- Outro personagem: pula para o ato/passo dele depois de um login ou ao abrir o app. Sincroniza poucas etapas à frente, ignorando
  cidades e a área do próprio passo.
- Dados: Atos 1–4 e Interlúdios 1–3 sem selo de rascunho (rota conferida com o poe2db, sem teste em jogo). Os Interlúdios ganharam
  os chefes de cada área; o poe2db não lista as missões deles. O "Act 5" (Oriath) do poe2db não tem lista de áreas/IDs e fica de fora.

## Imagens do painel da Campanha

O painel usa `public/art/ato-N.webp` (1–4 e interlúdios 5–7; o endgame, ato 8 só nos dados, reaproveita o ato-7). Guia para gerar as imagens em [../ARTE_PROMPTS.md](../ARTE_PROMPTS.md).
