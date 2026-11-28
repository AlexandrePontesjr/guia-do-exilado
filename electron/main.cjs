'use strict';
/**
 * Guia do Exilado — processo principal do Electron.
 *
 * Postura anti-cheat (ver docs/SEGURANCA.md):
 *  - Só lê o Client.txt que o jogo grava em disco.
 *  - Consulta qual janela está em primeiro plano (classe/título), sem abrir o processo do jogo.
 *  - Nunca lê memória, nunca injeta código, nunca captura a tela.
 *  - Regex/strings são copiadas para a área de transferência; o jogador cola com Ctrl+V.
 *  - Item info lê a área de transferência (o jogador copia o item com Ctrl+Alt+C).
 *  - Única exceção: a omnikey (CapsLock por padrão, pode ser desligada), que transforma UMA tecla
 *    apertada pelo jogador em UM Ctrl+Alt+C (cópia do item, ação local do cliente), como o Exile-UI.
 */
const { app, BrowserWindow, ipcMain, clipboard, powerMonitor, shell, dialog, screen, globalShortcut, Tray, Menu, nativeImage, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
const path = require('node:path');
const fs = require('node:fs');
const { LogWatcher } = require('./log-watcher.cjs');
const { findClientLogs } = require('./poe-paths.cjs');
const { foregroundInfo, sendAdvancedCopy, clipboardSequence, sendChatPaste, isKeyDown, sendKeyTap, sendCtrlTap } = require('./win32.cjs');
const { JsonStore } = require('./store.cjs');
const { Updater } = require('./updater.cjs');
const { ChannelWatcher } = require('./channel.cjs');
const { ObsServer } = require('./obs-server.cjs');

const DEV_URL = process.env.ELECTRON_DEV_URL || '';
/**
 * Overlays (HUD, item info, macros) escalam com a altura da tela, como o Exile-UI:
 * 1080p = 100%, 1440p ≈ 133%, 4K ≈ 200%; o jogador ainda ajusta em Configurações → HUD.
 */
function overlayZoom() {
  const { bounds } = screen.getPrimaryDisplay();
  const user = Number(config?.hud?.scale) || 1;
  return Math.max(0.75, Math.min(3, (bounds.height / 1080) * user));
}
const BASE_HUD = { width: 440, height: 300 };
function hudSize() {
  const z = overlayZoom();
  return { width: Math.round(BASE_HUD.width * z), height: Math.round(BASE_HUD.height * z) };
}
/** Popup de item/waystone: 30% menor que os outros overlays (pedido dos jogadores). */
const ITEM_SCALE = 0.7;
function itemZoom() {
  return overlayZoom() * ITEM_SCALE;
}
function itemWidth() {
  return Math.round(600 * itemZoom());
}
/** Menu rápido de regex: um pouco menor que os outros overlays (dimensões compactas). */
function regexZoom() {
  return overlayZoom() * 0.8;
}
const REGEX_WIDTH = { list: 400, compact: 320, radial: 440 };
function regexWidth() {
  const style = config?.regex?.quick?.style;
  return Math.round((REGEX_WIDTH[style] || REGEX_WIDTH.list) * regexZoom());
}
function macroWidth() {
  return Math.round(380 * overlayZoom());
}
/** Tamanho do texto da janela principal (Configurações → Idioma e texto). */
function appZoom() {
  return Math.max(0.8, Math.min(1.6, Number(config?.ui?.appScale) || 1.1));
}
function applyZoom(win) {
  if (win && !win.isDestroyed()) win.webContents.setZoomFactor(win === itemWin ? itemZoom() : win === regexWin ? regexZoom() : overlayZoom());
}

// Desenvolvimento/testes: pasta de dados separada (não mexe nas configurações reais).
if (process.env.GDE_USER_DATA) app.setPath('userData', process.env.GDE_USER_DATA);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let mainWin = null;
let hudWin = null;
let itemWin = null;
let macroWin = null;
let regexWin = null;
let updater = null;
// Janela principal por cima do jogo (segurando ESC ou "Ver rota"); volta a minimizar ao clicar no jogo.
let overGame = false;
let escTimer = null;
let updateTimer = null;
let channel = null;
let obs = null;
const macroState = { visible: false, shownAt: 0, height: 300 };
const regexState = { visible: false, shownAt: 0, height: 400 };
// Enquanto um chat macro usa a área de transferência, o item info ignora as mudanças.
let suppressClipUntil = 0;
const MACRO_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
let configStore;
let stateStore;
let config = {};
let watcher;
let autoDetectTimer = null;
let envTimer = null;
let lastEnvKey = '';
// Estado do jogo visto pelo log: na tela de login/seleção de personagem ou dentro de uma área.
const game = { atLogin: false, hasArea: false, campaign: false };
let dragTimer = null;
// Item info
let clipTimer = null;
let lastClip = '';
let lastSeq = null;
let forceShowUntil = 0;
// Atalhos só ficam registrados com o PoE2 em primeiro plano (o CapsLock volta ao normal fora do jogo).
let hotkeysActive = false;

/* Log de diagnóstico (userData/debug.log), para investigar problemas relatados. */
let debugFile = null;
function dlog(...args) {
  try {
    if (!debugFile) debugFile = path.join(app.getPath('userData'), 'debug.log');
    if (fs.existsSync(debugFile) && fs.statSync(debugFile).size > 512 * 1024) fs.renameSync(debugFile, debugFile + '.old');
    fs.appendFileSync(debugFile, new Date().toISOString() + ' ' + args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ') + '\n');
  } catch {
    /* ignora */
  }
}
const itemState = { visible: false, anchor: { x: 0, y: 0 }, shownAt: 0, height: 300 };
let lastFg = { available: false, poeFocused: false };

/** Áreas da campanha (Atos 1–4 e Interlúdios). Atlas, hideout e cidades do endgame ficam de fora. */
function isCampaignArea(id) {
  return /^(g[1-4]|p[1-3])_/.test(id || '');
}

function exportsDir() {
  return path.join(app.getPath('documents'), 'Guia do Exilado');
}

/*
 * Overlays (HUD, item info, macros) carregam por outra origem (gde://overlay) porque o zoom do
 * Chromium vale por origem: com tudo em file://, o zoom dos overlays aumentava a janela principal.
 */
protocol.registerSchemesAsPrivileged([{ scheme: 'gde', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const RENDERER_DIR = path.join(__dirname, '..', 'dist', 'guia-do-exilado', 'browser');

function registerOverlayProtocol() {
  protocol.handle('gde', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(RENDERER_DIR, rel));
    if (!file.startsWith(RENDERER_DIR)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

function overlayUrl(hash, host = 'overlay') {
  if (DEV_URL) return `${DEV_URL.replace('localhost', host === 'item' ? '[::1]' : '127.0.0.1')}/#/${hash}`;
  return `gde://${host}/index.html#/${hash}`;
}

function rendererUrl(hash) {
  if (DEV_URL) return `${DEV_URL}/#/${hash}`;
  const file = path.join(__dirname, '..', 'dist', 'guia-do-exilado', 'browser', 'index.html');
  return `file://${file.replace(/\\/g, '/')}#/${hash}`;
}

function send(win, channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

/* ------------------------------------------------------------------ */
/* Log                                                                 */
/* ------------------------------------------------------------------ */

function resolveLogFile() {
  const manual = config?.log?.file;
  if (manual && fs.existsSync(manual)) return manual;
  const found = findClientLogs();
  return found.length ? found[0].file : null;
}

function startWatcher() {
  watcher.setCharacter(config?.log?.character || '');
  const file = resolveLogFile();
  watcher.start(file);
  if (autoDetectTimer) clearInterval(autoDetectTimer);
  if (!config?.log?.file) {
    // Modo automático: se o jogo criar um log mais recente (ex.: LatestClient.txt), troca.
    autoDetectTimer = setInterval(() => {
      const found = findClientLogs();
      if (found.length && found[0].file !== watcher.file) watcher.start(found[0].file);
    }, 15000);
  }
}

/* ------------------------------------------------------------------ */
/* Ambiente: foco do jogo e inatividade (AFK)                          */
/* ------------------------------------------------------------------ */

function pollEnv() {
  const fg = foregroundInfo();
  lastFg = fg;
  if (macroState.visible && !process.env.GDE_SNAPSHOT_DIR && (!fg.poeFocused || Date.now() - macroState.shownAt > 15000)) closeMacroMenu();
  if (regexState.visible && !process.env.GDE_SNAPSHOT_DIR && (!fg.poeFocused || Date.now() - regexState.shownAt > 30000)) closeRegexMenu();
  const wantHotkeys = !fg.available || fg.poeFocused;
  if (wantHotkeys !== hotkeysActive) {
    hotkeysActive = wantHotkeys;
    registerHotkeys();
  }
  const ours = BrowserWindow.getFocusedWindow() !== null;
  const idleSec = powerMonitor.getSystemIdleTime();
  const env = { focusDetection: fg.available, poeFocused: fg.poeFocused, appFocused: ours, idleSec };
  send(mainWin, 'env:update', env);

  // HUD só aparece dentro do jogo: PoE2 em primeiro plano e personagem numa área
  // (some na tela de login/seleção de personagem e quando outra janela, inclusive o app, está na frente).
  if (hudWin && !hudWin.isDestroyed()) {
    const wanted = config?.hud?.enabled !== false;
    const onlyWithGame = config?.hud?.onlyWithGame !== false;
    // Personagem no atlas/endgame (campanha concluída): o act tracker não aparece.
    const hideOutside = config?.hud?.hideOutsideCampaign !== false;
    const inGame = game.hasArea && !game.atLogin && (!hideOutside || game.campaign);
    const focusOk = !onlyWithGame || !fg.available || fg.poeFocused || dragTimer !== null;
    const visible = wanted && inGame && focusOk;
    const key = String(visible);
    if (key !== lastEnvKey) {
      lastEnvKey = key;
      if (visible) hudWin.showInactive();
      else hudWin.hide();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Janelas                                                             */
/* ------------------------------------------------------------------ */

/** Mostra a janela principal por cima do jogo (tela cheia sem bordas), como o menu do Exile-UI. */
function showMainOverGame() {
  if (!mainWin) return;
  overGame = true;
  overGameAt = Date.now();
  mainWin.setAlwaysOnTop(true, 'screen-saver');
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
  mainWin.moveTop();
}

/** Mostra a janela principal normalmente (bandeja, segunda instância, "Ver rota"). */
function showMain() {
  if (!mainWin) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

/** Esconde a janela principal (o app continua rodando, com ícone na bandeja). */
function hideMain() {
  if (!mainWin || mainWin.isDestroyed()) return;
  overGame = false;
  mainWin.setAlwaysOnTop(false);
  mainWin.hide();
}

/**
 * ESC com o PoE2 em foco, como o Exile-UI (Hotkeys_ESC):
 * - Segurou por 250 ms: abre o Guia por cima do jogo; o jogo não recebe o ESC (não pausa).
 * - Toque rápido: primeiro fecha o que for nosso (menu de macros, item info); se não houver nada,
 *   devolve UM ESC ao jogo.
 */
let escWatch = null;
let escHeld = false;
let overGameAt = 0;
function onEscHotkey() {
  if (escWatch) return; // repetição automática da tecla enquanto está pressionada
  const started = Date.now();
  const holdMs = config?.window?.escHoldMs || 250;
  let opened = false;
  escHeld = true;
  escWatch = setInterval(() => {
    const down = isKeyDown(0x1b);
    if (down && !opened && Date.now() - started >= holdMs) {
      opened = true;
      hideItem();
      if (macroState.visible) closeMacroMenu();
      if (regexState.visible) closeRegexMenu();
      showMainOverGame();
    }
    if (!down || Date.now() - started > 10000) {
      clearInterval(escWatch);
      escWatch = null;
      escHeld = false;
      if (opened) return;
      if (macroState.visible) closeMacroMenu();
      else if (regexState.visible) closeRegexMenu();
      else if (itemState.visible) hideItem();
      else passEscToGame();
    }
  }, 20);
}

/** Devolve o ESC ao jogo: solta o atalho, manda a tecla e registra de novo. */
function passEscToGame() {
  try {
    globalShortcut.unregister('Escape');
  } catch {
    /* ignora */
  }
  sendKeyTap(0x1b);
  setTimeout(() => {
    if (hotkeysActive && config?.window?.escMenu !== false) {
      try {
        globalShortcut.register('Escape', onEscHotkey);
      } catch {
        /* ignora */
      }
    }
  }, 60);
}

/* Ícone na bandeja (ao lado do relógio): abrir, esconder e sair. */
let tray = null;
let quitting = false;
function createTray() {
  const file = path.join(__dirname, '..', 'dist', 'guia-do-exilado', 'browser', 'favicon.png');
  let img = nativeImage.createFromPath(file);
  if (!img.isEmpty()) img = img.resize({ width: 16, height: 16, quality: 'best' });
  tray = new Tray(img);
  tray.setToolTip('Guia do Exilado');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir o Guia', click: () => showMain() },
      { type: 'separator' },
      {
        label: 'Sair',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on('click', () => {
    if (mainWin?.isVisible() && !mainWin.isMinimized()) hideMain();
    else showMain();
  });
}

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 1200,
    minHeight: 680,
    show: false,
    backgroundColor: '#0c0b0a',
    title: 'Guia do Exilado',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0c0b0a', symbolColor: '#c9a27a', height: 40 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // o cronômetro roda nesta janela
    },
  });
  mainWin.loadURL(rendererUrl('campanha'));
  // Zoom antigo guardado no perfil (de quando os overlays também eram file://): a janela principal fica em 100%.
  mainWin.webContents.on('did-finish-load', () => mainWin?.webContents.setZoomFactor(appZoom()));
  mainWin.once('ready-to-show', () => {
    // Começa escondido, só com o ícone na bandeja (Configurações → Janela); aparece segurando ESC no jogo.
    if (config?.window?.startMinimized !== false && !process.env.GDE_SNAPSHOT_DIR) return;
    mainWin.show();
  });
  // ESC dentro do Guia aberto sobre o jogo: esconde e volta para o jogo.
  // Ignora o ESC que ainda está segurado desde a abertura (e a repetição automática).
  mainWin.webContents.on('before-input-event', (ev, input) => {
    if (input.key !== 'Escape' || input.type !== 'keyDown' || !overGame) return;
    if (escHeld || input.isAutoRepeat || Date.now() - overGameAt < 400) return;
    ev.preventDefault();
    hideMain();
  });
  // Fechar no X só esconde: o app segue rodando na bandeja (sair pelo menu do ícone).
  mainWin.on('close', (ev) => {
    if (quitting || process.env.GDE_SNAPSHOT_DIR) return;
    ev.preventDefault();
    hideMain();
  });
  mainWin.on('blur', () => {
    if (!overGame) return;
    // Logo depois de abrir (ESC ainda segurado), o jogo pode puxar o foco de volta: não esconde, reafirma.
    if (escHeld || Date.now() - overGameAt < 800) {
      setTimeout(() => {
        if (overGame && mainWin && !mainWin.isFocused()) mainWin.focus();
      }, 30);
      return;
    }
    overGame = false;
    mainWin.setAlwaysOnTop(false);
    // Clicou no jogo: o Guia some (continua na bandeja).
    setTimeout(() => {
      if (!overGame && foregroundInfo().poeFocused) mainWin?.hide();
    }, 50);
  });
  mainWin.on('closed', () => {
    mainWin = null;
    app.quit();
  });
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

/** Posição inicial: embaixo, no meio da tela (o jogo costuma rodar em tela cheia sem bordas). */
function defaultHudPosition() {
  const { bounds } = screen.getPrimaryDisplay();
  return {
    x: Math.round(bounds.x + (bounds.width - hudSize().width) / 2),
    y: Math.round(bounds.y + bounds.height - hudSize().height),
  };
}

function saveHudPosition() {
  if (!hudWin) return;
  const [x, y] = hudWin.getPosition();
  config.hud = { ...(config.hud || {}), pos: { x, y }, posH: hudSize().height, posV: 3 };
  configStore.write(config);
}

function createHudWindow() {
  // posV 3: posições salvas com o tamanho antigo do HUD são descartadas.
  let pos = config?.hud?.posV === 3 && config?.hud?.pos ? config.hud.pos : defaultHudPosition();
  // Se a altura do HUD mudou desde que a posição foi salva, mantém a parte de baixo no mesmo lugar.
  if (config?.hud?.posV === 3 && config?.hud?.pos) {
    const savedH = config.hud.posH || 134;
    if (savedH !== hudSize().height) pos = { x: pos.x, y: pos.y - (hudSize().height - savedH) };
  }
  hudWin = new BrowserWindow({
    ...hudSize(),
    x: pos.x,
    y: pos.y,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    focusable: false, // clicar no HUD não tira o foco do jogo
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  hudWin.setAlwaysOnTop(true, 'screen-saver');
  hudWin.setVisibleOnAllWorkspaces(true);
  applyHudLock();
  hudWin.loadURL(overlayUrl('hud'));
  hudWin.webContents.on('did-finish-load', () => applyZoom(hudWin));
  hudWin.on('closed', () => (hudWin = null));
  // Garante o tamanho fixo mesmo se o Windows reescalar a janela.
  hudWin.on('resize', () => {
    const b = hudWin.getBounds();
    if (b.width !== hudSize().width || b.height !== hudSize().height) hudWin.setBounds({ x: b.x, y: b.y, ...hudSize() });
  });
  lastEnvKey = '';
}

function applyHudLock() {
  if (!hudWin) return;
  // O clique sempre atravessa o HUD; botões e a alça de arrastar liberam o mouse só quando o cursor
  // está em cima deles (ver startHudHitTest). Sem "forward": o encaminhamento de movimentos do mouse
  // pela janela transparente inteira fazia o jogo engasgar ao passar o mouse por cima do HUD.
  hudWin.setIgnoreMouseEvents(true);
  hudHit = false;
  startHudHitTest();
}

let hudRects = [];
let hudHit = false;
let hudHitTimer = null;

/** Libera o mouse do HUD só enquanto o cursor está sobre um botão (retângulos enviados pelo HUD). */
function startHudHitTest() {
  if (hudHitTimer) return;
  hudHitTimer = setInterval(() => {
    if (!hudWin || hudWin.isDestroyed() || dragTimer || !hudWin.isVisible()) return;
    const p = screen.getCursorScreenPoint();
    const b = hudWin.getBounds();
    const z = overlayZoom();
    const inside = hudRects.some((r) => p.x >= b.x + r.x * z && p.x <= b.x + (r.x + r.w) * z && p.y >= b.y + r.y * z && p.y <= b.y + (r.y + r.h) * z);
    if (inside !== hudHit) {
      hudHit = inside;
      hudWin.setIgnoreMouseEvents(!inside);
    }
  }, 40);
}

/* ------------------------------------------------------------------ */
/* Item info: janela perto do cursor com os dados do item copiado      */
/* ------------------------------------------------------------------ */

function createItemWindow() {
  itemWin = new BrowserWindow({
    width: itemWidth(),
    height: itemState.height,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  itemWin.setAlwaysOnTop(true, 'screen-saver');
  itemWin.setIgnoreMouseEvents(true, { forward: true });
  itemWin.loadURL(overlayUrl('item', 'item'));
  itemWin.webContents.on('did-finish-load', () => applyZoom(itemWin));
  itemWin.on('closed', () => (itemWin = null));
}

function looksLikeItem(text) {
  return /^Item Class: /m.test(text) && /^Rarity: /m.test(text);
}

function placeItemWindow() {
  if (!itemWin) return;
  const c = itemState.anchor;
  const { bounds } = screen.getDisplayNearestPoint(c);
  const h = Math.min(itemState.height, bounds.height - 20);
  // À direita do cursor; se não couber, à esquerda.
  let x = c.x + 28;
  if (x + itemWidth() > bounds.x + bounds.width) x = c.x - itemWidth() - 28;
  let y = c.y - Math.round(h / 3);
  y = Math.max(bounds.y + 10, Math.min(y, bounds.y + bounds.height - h - 10));
  itemWin.setBounds({ x: Math.round(x), y: Math.round(y), width: itemWidth(), height: h });
}

function showItem(text) {
  if (!itemWin) return;
  itemState.anchor = screen.getCursorScreenPoint();
  itemState.shownAt = Date.now();
  itemState.visible = true;
  send(itemWin, 'item:show', text);
  placeItemWindow();
  itemWin.showInactive();
}

function hideItem() {
  if (!itemWin || !itemState.visible) return;
  itemState.visible = false;
  itemWin.setIgnoreMouseEvents(true, { forward: true });
  itemWin.hide();
}

let clipBusy = false;
async function clipboardTick() {
  if (clipBusy) return;
  clipBusy = true;
  try {
    await clipboardTickInner();
  } catch (err) {
    dlog('erro no item info', String(err && err.stack ? err.stack : err));
  } finally {
    clipBusy = false;
  }
}

/** No Electron 45 a leitura da área de transferência é assíncrona (Promise<string>). */
async function readClipboardText() {
  const t = await clipboard.readText();
  return typeof t === 'string' ? t : '';
}

async function clipboardTickInner() {
  // Detecta cada cópia nova pelo número de sequência do Windows (ou, sem ele, pela mudança do texto).
  const seq = clipboardSequence();
  let changed = false;
  let text = null;
  if (Date.now() < suppressClipUntil) {
    lastSeq = seq;
    return;
  }
  if (seq !== null) {
    if (seq !== lastSeq) {
      lastSeq = seq;
      changed = true;
      text = await readClipboardText();
    }
  } else {
    text = await readClipboardText();
    if (text !== lastClip) changed = true;
  }
  if (changed) {
    lastClip = text;
    const isItem = looksLikeItem(text);
    if (isItem) {
      // Foco medido agora (não o do último segundo): o jogador acabou de copiar no jogo.
      const fg = foregroundInfo();
      lastFg = fg;
      const ok = !fg.available || fg.poeFocused || Date.now() < forceShowUntil || !!process.env.GDE_SNAPSHOT_DIR;
      dlog('item copiado', { ok, poeFocused: fg.poeFocused, cls: fg.className, firstLine: text.split(/\r?\n/)[0] });
      if (ok) {
        showItem(text);
        return;
      }
    }
  }
  if (itemState.visible) {
    // Some ao afastar o mouse, depois de um tempo ou se o jogo perder o foco.
    const p = screen.getCursorScreenPoint();
    const dist = Math.hypot(p.x - itemState.anchor.x, p.y - itemState.anchor.y);
    const tooOld = Date.now() - itemState.shownAt > 30000;
    // Com o mouse em cima do painel (para clicar nos links), ele não some.
    const b = itemWin.getBounds();
    if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return;
    const lostFocus = lastFg.available && !lastFg.poeFocused && !process.env.GDE_SNAPSHOT_DIR;
    if (dist > 220 || tooOld || lostFocus) hideItem();
  }
}

function startClipboardWatch() {
  const enabled = config?.itemInfo?.enabled !== false;
  if (enabled && !clipTimer) {
    void readClipboardText().then((t) => (lastClip = t)); // ignora o que já estava copiado antes
    lastSeq = clipboardSequence();
    dlog('item info ligado', { seq: lastSeq });
    clipTimer = setInterval(clipboardTick, 200);
  } else if (!enabled && clipTimer) {
    clearInterval(clipTimer);
    clipTimer = null;
    hideItem();
  }
}

/* ------------------------------------------------------------------ */
/* Chat macros                                                         */
/* ------------------------------------------------------------------ */

function macroItems() {
  return Array.isArray(config?.macros?.items) ? config.macros.items.filter((m) => m && m.command).slice(0, 9) : [];
}

function createMacroWindow() {
  macroWin = new BrowserWindow({
    width: macroWidth(),
    height: macroState.height,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  macroWin.setAlwaysOnTop(true, 'screen-saver');
  macroWin.loadURL(overlayUrl('macros'));
  macroWin.webContents.on('did-finish-load', () => applyZoom(macroWin));
  macroWin.on('closed', () => (macroWin = null));
}

function placeMacroWindow() {
  const c = screen.getCursorScreenPoint();
  const { bounds } = screen.getDisplayNearestPoint(c);
  const h = Math.min(macroState.height, bounds.height - 20);
  const x = Math.max(bounds.x + 10, Math.min(c.x - Math.round(macroWidth() / 2), bounds.x + bounds.width - macroWidth() - 10));
  const y = Math.max(bounds.y + 10, Math.min(c.y - Math.round(h / 2), bounds.y + bounds.height - h - 10));
  macroWin.setBounds({ x, y, width: macroWidth(), height: h });
}

function openMacroMenu() {
  if (!macroWin || !foregroundInfo().poeFocused) return;
  const items = macroItems();
  if (!items.length) return;
  send(macroWin, 'macros:show', items);
  placeMacroWindow();
  macroWin.showInactive();
  macroState.visible = true;
  macroState.shownAt = Date.now();
  // Enquanto o menu está aberto, 1–9 escolhem e Esc fecha.
  MACRO_KEYS.forEach((k, i) => {
    try {
      globalShortcut.register(k, () => (k === 'Escape' ? closeMacroMenu() : void runMacro(i)));
    } catch {
      /* tecla ocupada */
    }
  });
}

function closeMacroMenu() {
  if (!macroState.visible) return;
  macroState.visible = false;
  for (const k of MACRO_KEYS) {
    try {
      globalShortcut.unregister(k);
    } catch {
      /* ignora */
    }
  }
  macroWin?.hide();
}

/** Uma escolha do jogador = uma mensagem no chat (Enter, Ctrl+V, Enter). */
async function sendChatCommand(command) {
  const text = String(command || '').slice(0, 256);
  if (!text || !foregroundInfo().poeFocused) return;
  suppressClipUntil = Date.now() + 2000;
  const previous = await readClipboardText();
  await clipboard.writeText(text);
  sendChatPaste();
  dlog('chat macro', { command: text.split(' ')[0] });
  // Devolve o que estava na área de transferência.
  setTimeout(() => void clipboard.writeText(previous), 500);
}

async function runMacro(index) {
  const item = macroItems()[index];
  closeMacroMenu();
  if (item) await sendChatCommand(item.command);
}

/* ------------------------------------------------------------------ */
/* Menu rápido de regex (F6): escolher a busca sem abrir o app         */
/* ------------------------------------------------------------------ */

const REGEX_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Up', 'Down', 'Return'];

function regexItems() {
  const q = config?.regex?.quick || {};
  const saved = Array.isArray(config?.regex?.saved) ? config.regex.saved : [];
  let list = saved.filter((s) => s && Array.isArray(s.variants) && s.variants.some((v) => typeof v === 'string' && v));
  if (q.onlyFavorites !== false) {
    const favs = list.filter((s) => s.fav);
    if (favs.length) list = favs;
  }
  return list.slice(0, 9).map((s) => ({
    id: String(s.id),
    name: String(s.name || '').slice(0, 60),
    variants: s.variants.filter((v) => typeof v === 'string' && v).slice(0, 10).map((v) => v.slice(0, 500)),
  }));
}

function createRegexWindow() {
  regexWin = new BrowserWindow({
    width: regexWidth(),
    height: regexState.height,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  regexWin.setAlwaysOnTop(true, 'screen-saver');
  regexWin.loadURL(overlayUrl('regex-quick', 'regex'));
  regexWin.webContents.on('did-finish-load', () => applyZoom(regexWin));
  regexWin.on('closed', () => (regexWin = null));
}

function placeRegexWindow() {
  const q = config?.regex?.quick || {};
  const c = screen.getCursorScreenPoint();
  const { bounds } = screen.getDisplayNearestPoint(c);
  const w = regexWidth();
  const h = Math.min(regexState.height, bounds.height - 20);
  let x;
  let y;
  if (q.position === 'center') {
    x = bounds.x + Math.round((bounds.width - w) / 2);
    y = bounds.y + Math.round((bounds.height - h) / 2);
  } else {
    x = c.x + 24;
    if (x + w > bounds.x + bounds.width - 10) x = c.x - w - 24;
    y = c.y - Math.round(h / 3);
  }
  x = Math.max(bounds.x + 10, Math.min(x, bounds.x + bounds.width - w - 10));
  y = Math.max(bounds.y + 10, Math.min(y, bounds.y + bounds.height - h - 10));
  regexWin.setBounds({ x: Math.round(x), y: Math.round(y), width: w, height: h });
}

function openRegexMenu() {
  if (!regexWin || !foregroundInfo().poeFocused) return;
  const items = regexItems();
  const q = config?.regex?.quick || {};
  closeMacroMenu();
  hideItem();
  send(regexWin, 'regex:show', { items, style: q.style || 'list', last: q.remember !== false ? q.lastId || null : null });
  placeRegexWindow();
  regexWin.showInactive();
  regexState.visible = true;
  regexState.shownAt = Date.now();
  // Enquanto o menu está aberto, 1–9, setas e Enter escolhem; Esc fecha.
  for (const k of REGEX_KEYS) {
    try {
      globalShortcut.register(k, () => send(regexWin, 'regex:key', k));
    } catch {
      /* tecla ocupada */
    }
  }
}

function closeRegexMenu() {
  if (!regexState.visible) return;
  regexState.visible = false;
  for (const k of REGEX_KEYS) {
    try {
      globalShortcut.unregister(k);
    } catch {
      /* ignora */
    }
  }
  regexWin?.hide();
}

/** Uma escolha do jogador = a busca vai para a área de transferência e (opcional) para o campo de busca. */
function pickRegex(id, variantIndex) {
  const item = regexItems().find((s) => s.id === String(id));
  if (!item) return;
  const text = item.variants[Math.max(0, Math.min(item.variants.length - 1, Number(variantIndex) || 0))];
  const q = config?.regex?.quick || {};
  suppressClipUntil = Date.now() + 2000;
  clipboard.writeText(text);
  if (q.remember !== false && q.lastId !== item.id) {
    config.regex = { ...(config.regex || {}), quick: { ...q, lastId: item.id } };
    configStore.write(config);
    send(mainWin, 'config:changed', config);
  }
  if (q.closeAfter !== false) closeRegexMenu();
  dlog('regex rapida', { id: item.id });
  // Com o PoE2 em primeiro plano: Ctrl+F (foca o campo de busca) e Ctrl+V (cola a busca).
  if (q.autoPaste !== false && foregroundInfo().poeFocused) {
    setTimeout(() => {
      sendCtrlTap(0x46);
      setTimeout(() => sendCtrlTap(0x56), 120);
    }, 80);
  }
}

/* ------------------------------------------------------------------ */
/* Atalhos (registrados só com o PoE2 em primeiro plano)              */
/* ------------------------------------------------------------------ */

function registerHotkeys() {
  closeMacroMenu();
  closeRegexMenu();
  globalShortcut.unregisterAll();
  if (!hotkeysActive) return;
  const hk = config?.hotkeys || {};
  // Chat macros: só funcionam depois que o jogador escolhe uma tecla.
  const bindFn = (accel, fn) => {
    if (!accel) return;
    try {
      globalShortcut.register(accel, fn);
    } catch (err) {
      dlog('atalho falhou', { key: accel, err: err.message });
    }
  };
  bindFn(hk.hideout, () => void sendChatCommand('/hideout'));
  if (config?.window?.escMenu !== false) bindFn('Escape', onEscHotkey);
  bindFn(hk.macroMenu, () => (macroState.visible ? closeMacroMenu() : openMacroMenu()));
  bindFn(hk.regexMenu, () => (regexState.visible ? closeRegexMenu() : openRegexMenu()));
  const bind = (accel, cmd) => {
    if (!accel) return;
    try {
      globalShortcut.register(accel, () => send(mainWin, 'hud:command', cmd));
    } catch (err) {
      console.warn('[hotkey] falhou', accel, err.message);
    }
  };
  bind(hk.prev, { type: 'prev' });
  bind(hk.next, { type: 'next' });
  bind(hk.pause, { type: 'pause' });
  const omnikey = hk.omnikey ?? 'Capslock';
  if (omnikey && config?.itemInfo?.omnikey !== false) {
    try {
      const ok = globalShortcut.register(omnikey, () => {
        // Só age com o PoE2 em primeiro plano: uma tecla do jogador = um Ctrl+Alt+C.
        const fg = foregroundInfo();
        dlog('omnikey', { poeFocused: fg.poeFocused, cls: fg.className });
        if (!fg.poeFocused) return;
        forceShowUntil = Date.now() + 1500;
        sendAdvancedCopy();
      });
      dlog('omnikey registrada', { key: omnikey, ok });
    } catch (err) {
      dlog('omnikey falhou', { key: omnikey, err: err.message });
    }
  }
  if (hk.toggleHud) {
    try {
      globalShortcut.register(hk.toggleHud, () => {
        config.hud = { ...(config.hud || {}), enabled: config?.hud?.enabled === false };
        configStore.write(config);
        send(mainWin, 'config:changed', config);
        lastEnvKey = '';
        pollEnv();
      });
    } catch {
      /* ignora */
    }
  }
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

/** Liga/desliga o servidor do OBS conforme Configurações → Transmissão (OBS). */
function syncObsServer(prev) {
  const c = config?.obs;
  const want = !!(c?.enabled && c?.key);
  const port = Number(c?.port) || 47631;
  if (!obs) return;
  if (!want) {
    obs.stop();
    stopObsMirror();
    return;
  }
  if (!obs.running || obs.port !== port || prev?.obs?.key !== c.key || obs.error) obs.start(port);
  startObsMirror();
}

/*
 * Espelho para o OBS: a cada 250 ms confere quais janelas do app estão visíveis (HUD, popups,
 * macros e o app aberto com ESC) e, se o OBS estiver conectado, manda a imagem de cada uma que mudou.
 */
let obsTimer = null;
let obsBusy = false;
const obsPrev = new Map();
/** Intervalo mínimo entre capturas de cada janela (a captura custa; o HUD só muda ~1x por segundo). */
const OBS_MIN_MS = { hud: 900, main: 450, macros: 250, regex: 250, item: 250 };

function startObsMirror() {
  if (!obsTimer) obsTimer = setInterval(() => void obsMirrorTick(), 200);
}

function stopObsMirror() {
  if (obsTimer) clearInterval(obsTimer);
  obsTimer = null;
  obsPrev.clear();
}

async function obsMirrorTick() {
  if (!obs?.running || obsBusy) return;
  obsBusy = true;
  try {
    const d = screen.getPrimaryDisplay().bounds;
    if (obs.hasClients) obs.setScreen(d.width, d.height);
    const wins = [
      ['hud', hudWin, 1, true],
      ['main', mainWin, 2, overGame],
      ['macros', macroWin, 3, true],
      ['regex', regexWin, 5, true],
      ['item', itemWin, 4, true],
    ];
    for (const [name, win, z, allowed] of wins) {
      if (!win || win.isDestroyed() || !allowed || !win.isVisible() || win.isMinimized()) {
        obs.hideLayer(name);
        obsPrev.delete(name);
        continue;
      }
      if (!obs.hasClients) continue;
      const b = win.getBounds();
      const rect = { x: b.x - d.x, y: b.y - d.y, w: b.width, h: b.height };
      const prev0 = obsPrev.get(name);
      const rectKey0 = JSON.stringify(rect);
      // Arrastando o HUD no jogo: só acompanha a posição (sem recapturar a cada passo, que travava o jogo).
      if (prev0 && name === 'hud' && dragTimer !== null) {
        if (prev0.rectKey !== rectKey0) {
          obs.setLayer(name, null, rect, z);
          obsPrev.set(name, { ...prev0, rectKey: rectKey0 });
        }
        continue;
      }
      const now = Date.now();
      if (prev0 && now - (prev0.at || 0) < (OBS_MIN_MS[name] || 300)) {
        if (prev0.rectKey !== rectKey0) {
          obs.setLayer(name, null, rect, z);
          obsPrev.set(name, { ...prev0, rectKey: rectKey0 });
        }
        continue;
      }
      const img = await win.webContents.capturePage();
      if (img.isEmpty()) continue;
      const hash = require('crypto').createHash('md5').update(img.toBitmap()).digest('hex');
      const rectKey = JSON.stringify(rect);
      const prev = obsPrev.get(name);
      if (prev && prev.hash === hash && prev.rectKey === rectKey) {
        obsPrev.set(name, { ...prev, at: now });
        continue;
      }
      obs.setLayer(name, prev && prev.hash === hash ? null : img.toPNG(), rect, z);
      obsPrev.set(name, { hash, rectKey, at: now });
    }
  } catch (err) {
    dlog('obs-mirror', { error: String(err?.message || err).slice(0, 120) });
  } finally {
    obsBusy = false;
  }
}

function registerIpc() {
  ipcMain.handle('config:get', () => config);
  ipcMain.handle('config:set', (e, next) => {
    const prev = config;
    config = next || {};
    configStore.write(config);
    if (prev?.log?.file !== config?.log?.file || prev?.log?.character !== config?.log?.character) startWatcher();
    if (JSON.stringify(prev?.hotkeys) !== JSON.stringify(config?.hotkeys) || prev?.itemInfo?.omnikey !== config?.itemInfo?.omnikey) registerHotkeys();
    startClipboardWatch();
    if (prev?.hud?.scale !== config?.hud?.scale) {
      for (const w of [hudWin, itemWin, macroWin, regexWin]) applyZoom(w);
      if (hudWin) {
        const b = hudWin.getBounds();
        const size = hudSize();
        hudWin.setBounds({ x: b.x, y: b.y + b.height - size.height, ...size });
        saveHudPosition();
      }
    }
    syncObsServer(prev);
    if (prev?.ui?.appScale !== config?.ui?.appScale && mainWin && !mainWin.isDestroyed()) mainWin.webContents.setZoomFactor(appZoom());
    applyHudLock();
    lastEnvKey = '';
    pollEnv();
    for (const w of [mainWin, hudWin, itemWin, macroWin]) if (w && !w.isDestroyed() && w.webContents !== e.sender) send(w, 'config:changed', config);
    return true;
  });

  ipcMain.handle('state:get', () => stateStore.read());
  ipcMain.handle('state:set', (_e, data) => {
    stateStore.write(data);
    return true;
  });

  ipcMain.handle('log:status', () => ({ file: watcher.file }));
  ipcMain.handle('log:restart', () => {
    startWatcher();
    return { file: watcher.file };
  });
  ipcMain.handle('log:candidates', () => findClientLogs());
  ipcMain.handle('log:pick', async () => {
    const res = await dialog.showOpenDialog(mainWin, {
      title: 'Selecione o Client.txt do Path of Exile 2',
      filters: [{ name: 'Log do PoE', extensions: ['txt'] }],
      properties: ['openFile'],
    });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('clipboard:write', async (_e, text) => {
    await clipboard.writeText(String(text ?? ''));
    return true;
  });

  ipcMain.handle('csv:save', (_e, { fileName, content }) => {
    const dir = exportsDir();
    fs.mkdirSync(dir, { recursive: true });
    const safe = String(fileName || 'campanhas-poe2.csv').replace(/[\\/:*?"<>|]/g, '_');
    const file = path.join(dir, safe);
    fs.writeFileSync(file, '\ufeff' + content, 'utf8'); // BOM para o Excel abrir em UTF-8
    return file;
  });
  ipcMain.handle('shell:openExports', () => {
    fs.mkdirSync(exportsDir(), { recursive: true });
    return shell.openPath(exportsDir());
  });
  ipcMain.handle('shell:openExternal', (_e, url) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return true;
  });

  ipcMain.on('item:size', (_e, height) => {
    // A janela mede em px de CSS; com zoom, o tamanho real é maior.
    itemState.height = Math.max(60, Math.min(1600, Math.round((Number(height) || 300) * itemZoom())));
    if (itemState.visible) placeItemWindow();
  });
  ipcMain.on('item:hide', () => hideItem());
  ipcMain.handle('channel:get', () => channel?.status ?? null);
  ipcMain.handle('channel:refresh', () => channel?.check());
  ipcMain.handle('update:get', () => updater?.status ?? null);
  ipcMain.handle('update:check', () => updater?.check());
  ipcMain.handle('update:install', () => updater?.install());
  ipcMain.on('macros:run', (_e, index) => void runMacro(Number(index)));
  ipcMain.on('macros:close', () => closeMacroMenu());
  ipcMain.on('regex:pick', (_e, id, variant) => pickRegex(id, variant));
  ipcMain.on('regex:close', () => closeRegexMenu());
  ipcMain.on('regex:size', (_e, height) => {
    regexState.height = Math.max(80, Math.min(900, Math.ceil(Number(height) || 400)));
    if (regexWin && regexState.visible) placeRegexWindow();
  });
  ipcMain.on('macros:size', (_e, height) => {
    macroState.height = Math.max(60, Math.min(1200, Math.round((Number(height) || 300) * overlayZoom())));
    if (macroState.visible) placeMacroWindow();
  });
  ipcMain.on('item:interactive', (_e, on) => {
    if (itemWin) itemWin.setIgnoreMouseEvents(!on, { forward: true });
  });

  // Relay entre a janela principal (dona do estado) e o HUD.
  ipcMain.on('hud:state', (_e, snapshot) => send(hudWin, 'hud:state', snapshot));
  ipcMain.handle('obs:status', () => ({ running: !!obs?.running, port: obs?.port || 0, error: obs?.error || '' }));
  ipcMain.on('hud:ready', () => {
    send(mainWin, 'hud:request-state', null);
  });
  ipcMain.on('hud:command', (_e, cmd) => {
    if (cmd?.type === 'openRoute' && mainWin) showMainOverGame();
    send(mainWin, 'hud:command', cmd);
  });
  ipcMain.on('hud:rects', (_e, rects) => {
    hudRects = (Array.isArray(rects) ? rects : [])
      .slice(0, 20)
      .map((r) => ({ x: Number(r?.x) || 0, y: Number(r?.y) || 0, w: Number(r?.w) || 0, h: Number(r?.h) || 0 }));
  });
  ipcMain.on('hud:reset-position', () => {
    if (!hudWin) return;
    const p = defaultHudPosition();
    hudWin.setBounds({ ...p, ...hudSize() });
    saveHudPosition();
  });
  // Arrastar pela alça: o HUD segue o cursor até o botão ser solto.
  ipcMain.on('hud:drag-start', () => {
    if (!hudWin || dragTimer) return;
    const cur = screen.getCursorScreenPoint();
    const [wx, wy] = hudWin.getPosition();
    const off = { x: cur.x - wx, y: cur.y - wy };
    hudWin.setIgnoreMouseEvents(false);
    hudHit = true;
    let lx = null;
    let ly = null;
    dragTimer = setInterval(() => {
      if (!hudWin) return;
      const p = screen.getCursorScreenPoint();
      const x = p.x - off.x;
      const y = p.y - off.y;
      if (x === lx && y === ly) return; // parado: nada a mover
      lx = x;
      ly = y;
      // setBounds com tamanho fixo: setPosition em monitores com escala (125%, 150%) faz a janela crescer.
      hudWin.setBounds({ x, y, ...hudSize() });
    }, 16);
  });
  ipcMain.on('hud:drag-end', () => {
    if (!dragTimer) return;
    clearInterval(dragTimer);
    dragTimer = null;
    saveHudPosition();
  });
}

/* ------------------------------------------------------------------ */
/* Ciclo de vida                                                       */
/* ------------------------------------------------------------------ */

app.on('second-instance', () => showMain());
app.on('before-quit', () => {
  quitting = true;
});

app.whenReady().then(() => {
  const dataDir = app.getPath('userData');
  configStore = new JsonStore(dataDir, 'config');
  stateStore = new JsonStore(dataDir, 'state');
  config = configStore.read() || {};
  dlog('inicio', { version: app.getVersion(), focus: foregroundInfo().available });

  watcher = new LogWatcher((ev) => {
    if (ev.type === 'area') {
      game.hasArea = true;
      game.atLogin = false;
      game.campaign = isCampaignArea(ev.areaId);
    } else if (ev.type === 'login') {
      game.atLogin = true;
    } else if (ev.type === 'status' && !ev.ok) {
      game.hasArea = false;
    }
    send(mainWin, 'log:event', ev);
    lastEnvKey = '';
  });

  registerIpc();
  registerOverlayProtocol();
  createMainWindow();
  createTray();
  createHudWindow();
  createItemWindow();
  createMacroWindow();
  createRegexWindow();
  registerHotkeys();

  // Atualizador: confere a última Release do GitHub ao abrir e a cada 6 horas.
  updater = new Updater((st) => send(mainWin, 'update:status', st), dlog);
  const autoCheck = () => {
    if (config?.updates?.autoCheck !== false) void updater.check();
  };
  setTimeout(autoCheck, 8000);
  updateTimer = setInterval(autoCheck, 6 * 60 * 60 * 1000);
  // Selo da live no rodapé: só lê um JSON público do GitHub (desligável em Configurações).
  channel = new ChannelWatcher((st) => send(mainWin, 'channel:status', st), dlog, () => config?.ui?.channelLink !== false);
  channel.start();
  // Fonte de Navegador do OBS: servidor local só em 127.0.0.1, desligado por padrão.
  obs = new ObsServer(() => config, dlog);
  syncObsServer(null);
  startClipboardWatch();

  // A leitura do log começa quando a interface chama `log:restart` (pronta para receber eventos).
  envTimer = setInterval(pollEnv, 1000);


  // Apenas para desenvolvimento: captura as duas janelas em PNG e fecha (GDE_SNAPSHOT_DIR=pasta).
  if (process.env.GDE_SNAPSHOT_DIR) {
    setTimeout(async () => {
      const dir = process.env.GDE_SNAPSHOT_DIR;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ hudVisible: hudWin?.isVisible(), game, hudBounds: hudWin?.getBounds() }));
      if (process.env.GDE_SNAPSHOT_ITEM) {
        showItem(fs.readFileSync(process.env.GDE_SNAPSHOT_ITEM, 'utf8'));
        await new Promise((r) => setTimeout(r, 2500));
      }
      if (process.env.GDE_SNAPSHOT_MACROS) {
        macroState.visible = true;
        send(macroWin, 'macros:show', macroItems());
        placeMacroWindow();
        macroWin.showInactive();
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (process.env.GDE_SNAPSHOT_REGEX) {
        // Teste visual do menu rápido de regex (GDE_SNAPSHOT_REGEX=list|compact|radial|sub).
        config.regex = { ...(config.regex || {}), quick: { ...(config.regex?.quick || {}), style: process.env.GDE_SNAPSHOT_REGEX === 'sub' ? 'list' : process.env.GDE_SNAPSHOT_REGEX } };
        regexState.visible = true;
        regexWin.setSize(regexWidth(), 500);
        applyZoom(regexWin);
        send(regexWin, 'regex:show', { items: regexItems(), style: config.regex.quick.style, last: null });
        if (process.env.GDE_SNAPSHOT_REGEX === 'sub') {
          await new Promise((r) => setTimeout(r, 600));
          send(regexWin, 'regex:key', '2');
        }
        regexWin.setPosition(200, 200);
        regexWin.showInactive();
        await new Promise((r) => setTimeout(r, 1500));
      }
      for (const [name, win] of [['main', mainWin], ['hud', hudWin], ['item', itemWin], ['macros', macroWin], ['regex', regexWin]]) {
        if (!win) continue;
        try {
          const img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG());
        } catch (err) {
          fs.writeFileSync(path.join(dir, name + '.err.txt'), String(err));
        }
      }
      for (const route of (process.env.GDE_SNAPSHOT_ROUTES || '').split(',').filter(Boolean)) {
        await mainWin.webContents.executeJavaScript(`location.hash = '#/${route}'`);
        await new Promise((r) => setTimeout(r, 1500));
        const img = await mainWin.webContents.capturePage();
        fs.writeFileSync(path.join(dir, 'main-' + route.replace(/[^a-z0-9]+/gi, '-') + '.png'), img.toPNG());
      }
      app.quit();
    }, Number(process.env.GDE_SNAPSHOT_DELAY || 5000));
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (envTimer) clearInterval(envTimer);
  if (autoDetectTimer) clearInterval(autoDetectTimer);
  if (clipTimer) clearInterval(clipTimer);
  if (updateTimer) clearInterval(updateTimer);
  channel?.stop();
  obs?.stop();
  stopObsMirror();
  if (escTimer) clearInterval(escTimer);
  watcher?.stop();
});

app.on('window-all-closed', () => app.quit());
