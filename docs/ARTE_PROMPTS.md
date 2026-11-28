# Guia de arte: uma ilustração por ato (Campanha)

Imagem de fundo do painel da direita da Campanha, **uma por ato** (8 no total). Geradas fora do app
(IA de imagem) e colocadas em `public/art/`. Se faltar a imagem de algum ato, o app usa a cena em SVG.

## Como entregar

- Pasta: `public/art/`
- Formato: **WebP** (ou PNG/JPG convertido), **1920 × 1080** (16:9), de preferência até ~400 KB.
- Nomes (exatos):

| Arquivo | Ato |
| --- | --- |
| `ato-1.webp` | Ato 1 |
| `ato-2.webp` | Ato 2 |
| `ato-3.webp` | Ato 3 |
| `ato-4.webp` | Ato 4 |
| `ato-5.webp` | Interlúdio 1 |
| `ato-6.webp` | Interlúdio 2 |
| `ato-7.webp` | Interlúdio 3 |
| `ato-8.webp` | Endgame |

## Regras (GGG)

As imagens têm que ser **originais**, geradas a partir do texto. Não use arte, capturas de tela ou mapas
oficiais do jogo como imagem de referência (image-to-image), nem logos da GGG. Veja `docs/POLITICAS_GGG.md`.
Confira também os termos da ferramenta usada (uso público/comercial das imagens).

## Estilo fixo (cole no FIM de todo prompt)

```
dark fantasy digital matte painting, desaturated warm sepia and charcoal palette with copper-orange light accents, moody atmospheric fog, soft volumetric light, painterly brush texture, subtle film grain, wide cinematic composition, dramatic depth with foreground silhouettes, ARPG concept art key painting, no text, no watermark, no UI, no characters in the foreground. LEFT 40% of the frame is darker and calmer (empty space for text), main subject in the RIGHT half, horizon in the upper-middle third, 16:9
```

Dicas: gere 4 variações por ato e escolha a mais escura à esquerda. Use a mesma ferramenta, o mesmo modelo e a
mesma referência de estilo/seed nos 8 para manter a coerência. Midjourney: acrescente `--ar 16:9 --style raw`.

## Prompts (tema do ato + estilo fixo)

1. **Ato 1** (`ato-1.webp`): a muddy river at dusk winding through a dark overgrown countryside, a ruined wooden windmill on a hill at the right, a distant survivors' camp with a glowing bonfire, twisted dead trees, ancient ruins, low mist
2. **Ato 2** (`ato-2.webp`): a vast windswept desert at sunset, colossal weathered sandstone gates and titan statues on the right, a distant caravan, drifting sand, hazy golden-bronze sky
3. **Ato 3** (`ato-3.webp`): a humid jungle with a giant stepped ziggurat temple on the right, thick vines, murky green water, shafts of golden-green light, glowing braziers
4. **Ato 4** (`ato-4.webp`): a tropical volcanic island coast at dusk, black rock cliffs, a carved totem and ancestral stone ring on the right, a calm turquoise-grey sea, a small port with lanterns far away
5. **Interlúdio 1** (`ato-5.webp`): a burnt farmland and cold moor with an ancient stone circle, a gothic half-timbered town and a stone fortress on a hill on the right, falling ash, stormy red-orange horizon
6. **Interlúdio 2** (`ato-6.webp`): a busy desert bazaar city at nightfall, striped awnings and lanterns, sandstone terraces and an oasis pool on the right, warm gold light, dusty air
7. **Interlúdio 3** (`ato-7.webp`): snowy mountains at blue dusk, a frozen lake and icy caves, a small wooden village with torches on the right, a deep ravine with faint glowing runes, falling snow
8. **Endgame** (`ato-8.webp`): a vast refuge camp on top of a giant ziggurat under a starry sky, braziers and banners on the right, distant glowing portals and a vast mist-filled world below, faint violet-copper light

Exemplo completo (Ato 1): o tema acima, seguido do estilo fixo.
