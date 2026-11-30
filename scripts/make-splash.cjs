// Gera build/splash.bmp (tela mostrada pelo portátil enquanto descompacta): ícone centralizado sobre o fundo do app.
// Uso: npx electron scripts/make-splash.cjs
const { app, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
app.whenReady().then(() => {
  const W = 360, H = 200, ICON = 120;
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'icon.png')).resize({ width: ICON, height: ICON, quality: 'best' });
  const src = icon.toBitmap(); // BGRA
  const bg = [0x0a, 0x0b, 0x0c]; // B,G,R de #0c0b0a
  const rowSize = Math.ceil((W * 3) / 4) * 4;
  const out = Buffer.alloc(54 + rowSize * H);
  out.write('BM', 0); out.writeUInt32LE(out.length, 2); out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14); out.writeInt32LE(W, 18); out.writeInt32LE(H, 22); out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28);
  out.writeUInt32LE(rowSize * H, 34);
  const ox = (W - ICON) >> 1, oy = (H - ICON) >> 1;
  for (let y = 0; y < H; y++) {
    const row = 54 + (H - 1 - y) * rowSize; // BMP é de baixo para cima
    for (let x = 0; x < W; x++) {
      let [b, g, r] = bg;
      const ix = x - ox, iy = y - oy;
      if (ix >= 0 && iy >= 0 && ix < ICON && iy < ICON) {
        const i = (iy * ICON + ix) * 4, a = src[i + 3] / 255;
        b = Math.round(src[i] * a + b * (1 - a)); g = Math.round(src[i + 1] * a + g * (1 - a)); r = Math.round(src[i + 2] * a + r * (1 - a));
      }
      out[row + x * 3] = b; out[row + x * 3 + 1] = g; out[row + x * 3 + 2] = r;
    }
  }
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'splash.bmp'), out);
  console.log('ok', out.length);
  app.quit();
});
