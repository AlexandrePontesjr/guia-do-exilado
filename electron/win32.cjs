'use strict';
/**
 * Detecção da janela em primeiro plano (somente leitura).
 *
 * Segurança / anti-cheat:
 *  - Para saber se o jogo está em foco usa GetForegroundWindow + GetClassNameW + GetWindowTextW (user32): o mesmo tipo de
 *    consulta que qualquer barra de tarefas ou gravador de tela faz.
 *  - ÚNICA exceção (último recurso, só quando classe e título não reconhecem o jogo): consulta o nome do executável da janela
 *    em primeiro plano com OpenProcess + PROCESS_QUERY_LIMITED_INFORMATION (o direito do Gerenciador de Tarefas; decisão do autor
 *    em 29/11/2026, como o PoE Overlay). Sem leitura nem escrita de memória, sem injeção; o handle é fechado na hora.
 *  - Teclas enviadas (keybd_event), todas por UMA ação do jogador e só com o PoE2 em foco: omnikey e checagem de preço
 *    (Ctrl+Alt+C), chat macros/hideout (Enter, Ctrl+V, Enter), menu rápido de regex (Ctrl+F e Ctrl+V) e o ESC repassado.
 */

let api = null;

function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    api = {
      koffi,
      GetForegroundWindow: user32.func('void* __stdcall GetForegroundWindow()'),
      GetClassNameW: user32.func('int __stdcall GetClassNameW(void* hWnd, _Out_ uint16_t* buf, int max)'),
      GetWindowTextW: user32.func('int __stdcall GetWindowTextW(void* hWnd, _Out_ uint16_t* buf, int max)'),
      SetForegroundWindow: user32.func('bool __stdcall SetForegroundWindow(void* hWnd)'),
      GetClipboardSequenceNumber: user32.func('uint32_t __stdcall GetClipboardSequenceNumber()'),
      GetAsyncKeyState: user32.func('int16_t __stdcall GetAsyncKeyState(int vKey)'),
      keybd_event: user32.func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)'),
      MapVirtualKeyW: user32.func('uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t mapType)'),
      GetWindowThreadProcessId: user32.func('uint32_t __stdcall GetWindowThreadProcessId(void* hWnd, _Out_ uint32_t* pid)'),
    };
    // Último recurso de detecção (nome do executável). Se falhar, as outras estratégias continuam valendo.
    try {
      const kernel32 = koffi.load('kernel32.dll');
      api.OpenProcess = kernel32.func('void* __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)');
      api.CloseHandle = kernel32.func('bool __stdcall CloseHandle(void* h)');
      api.QueryFullProcessImageNameW = kernel32.func('bool __stdcall QueryFullProcessImageNameW(void* h, uint32_t flags, _Out_ uint16_t* buf, _Inout_ uint32_t* size)');
    } catch (err) {
      console.warn('[win32] consulta do executável indisponível:', err.message);
    }
  } catch (err) {
    console.warn('[win32] koffi indisponível, detecção de foco desativada:', err.message);
  }
  return api;
}

/** Aperta/solta uma tecla mandando o código virtual E o scancode (como um teclado de verdade). */
function kb(a, vk, flags) {
  let scan = 0;
  try {
    scan = a.MapVirtualKeyW(vk, 0) & 0xff;
  } catch {
    scan = 0;
  }
  a.keybd_event(vk, scan, flags, 0);
}

function readWide(fn, hwnd) {
  const buf = new Uint16Array(256);
  const len = fn(hwnd, buf, buf.length);
  return len > 0 ? String.fromCharCode(...buf.subarray(0, len)) : '';
}

/** Texto extra (escolhido pelo jogador) que, se aparecer no título da janela, conta como o jogo. */
let extraTitle = '';
function setExtraTitle(text) {
  extraTitle = String(text || '').trim().toLowerCase();
}

/**
 * Várias formas de reconhecer a janela do jogo, da mais exata para a mais tolerante (como o EE2, o Awakened
 * PoE Trade e o PoE Overlay). Só lê classe e título da janela em primeiro plano; nunca abre o processo do jogo.
 * @returns {string} nome da estratégia que reconheceu, ou '' se não é o jogo
 */
function matchGame(className, title) {
  const t = String(title || '');
  const isPoeClass = className === 'POEWindowClass';
  if (isPoeClass && /path of exile 2/i.test(t)) return 'classe+título';
  // Título escolhido pelo jogador (Configurações): vale em qualquer classe.
  if (extraTitle && t.toLowerCase().includes(extraTitle)) return 'título do jogador';
  // Título do PoE2 em outra classe de janela (GeForce NOW, streaming, clientes diferentes).
  if (/^path of exile 2\b/i.test(t.trim())) return 'só título';
  // Classe do PoE com título diferente do esperado (ex.: título traduzido ou vazio). O PoE1 se chama só "Path of Exile".
  if (isPoeClass && !/^path of exile\s*$/i.test(t.trim())) return 'só classe';
  return '';
}

/** Nomes de executável do cliente (Standalone, Steam, Epic; igual à lista do PoE Overlay). */
const POE_EXE = /^pathofexile(_x64)?(steam|egs)?(_kg)?\.exe$/i;
const exeCache = new Map();

/**
 * Caminho do executável dono da janela, só para reconhecer o jogo (último recurso).
 * Abre o processo UMA vez por janela, com o direito mínimo de consulta (PROCESS_QUERY_LIMITED_INFORMATION,
 * o mesmo do Gerenciador de Tarefas): sem leitura de memória, sem escrita, e fecha na hora. Fica em cache.
 */
function exePathOf(a, hwnd) {
  if (!a.OpenProcess || !a.QueryFullProcessImageNameW) return '';
  const pidBuf = [0];
  a.GetWindowThreadProcessId(hwnd, pidBuf);
  const pid = pidBuf[0];
  if (!pid) return '';
  const key = String(pid);
  if (exeCache.has(key)) return exeCache.get(key);
  let out = '';
  const h = a.OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
  if (h) {
    try {
      const buf = new Uint16Array(520);
      const size = [buf.length];
      if (a.QueryFullProcessImageNameW(h, 0, buf, size)) out = String.fromCharCode(...buf.subarray(0, size[0]));
    } catch {
      out = '';
    } finally {
      a.CloseHandle(h);
    }
  }
  if (exeCache.size > 200) exeCache.clear();
  exeCache.set(key, out);
  return out;
}

/** Por nome do executável: PathOfExile*.exe (o PoE1 é excluído pelo título "Path of Exile" ou pela pasta). */
function matchByExe(a, hwnd, title) {
  const full = exePathOf(a, hwnd);
  if (!full) return '';
  const name = full.split(/[\\/]/).pop();
  if (!POE_EXE.test(name)) return '';
  if (/path of exile 2/i.test(full) || /path of exile 2/i.test(title)) return 'executável';
  return /^path of exile\s*$/i.test(String(title).trim()) ? '' : 'executável';
}

/**
 * @returns {{ available: boolean, poeFocused: boolean, via: string, title: string, className: string }}
 */
function foregroundInfo() {
  const a = load();
  if (!a) return { available: false, poeFocused: true, title: '', className: '' };
  try {
    const hwnd = a.GetForegroundWindow();
    if (!hwnd) return { available: true, poeFocused: false, title: '', className: '' };
    const className = readWide(a.GetClassNameW, hwnd);
    const title = readWide(a.GetWindowTextW, hwnd);
    // O cliente do PoE usa a classe POEWindowClass; o título do PoE2 é "Path of Exile 2".
    const via = matchGame(className, title) || matchByExe(a, hwnd, title);
    return { available: true, poeFocused: !!via, via: via || '', title, className };
  } catch (err) {
    return { available: false, poeFocused: true, title: '', className: '' };
  }
}

/**
 * OMNIKEY (CapsLock por padrão, pode ser desligada): envia UM Ctrl+Alt+C para copiar o item sob o cursor,
 * exatamente o que o jogador faria à mão. É uma ação local do cliente (copiar texto), não uma ação
 * no servidor, e acontece uma vez por tecla apertada — a mesma abordagem do Exile-UI e do
 * Awakened PoE Trade. Só é chamada com o PoE2 em primeiro plano.
 */
let copyBusy = false;
function sendAdvancedCopy() {
  const a = load();
  if (!a) return false;
  // Tecla segurada repete o atalho: ignora enquanto a cópia anterior ainda termina (sequências sobrepostas prendem o Alt).
  if (copyBusy) return false;
  copyBusy = true;
  const VK_CONTROL = 0x11;
  const VK_MENU = 0x12;
  const VK_C = 0x43;
  const KEYUP = 0x0002;
  kb(a, VK_CONTROL, 0);
  setTimeout(() => kb(a, VK_MENU, 0), 8);
  setTimeout(() => kb(a, VK_C, 0), 16);
  setTimeout(() => kb(a, VK_C, KEYUP), 28);
  // Soltura com atraso, de trás para frente: Alt primeiro, depois Ctrl.
  setTimeout(() => kb(a, VK_MENU, KEYUP), 48);
  setTimeout(() => kb(a, VK_CONTROL, KEYUP), 58);
  // Segurança: se o jogador não está segurando Ctrl/Alt, repete a soltura (não faz nada se já estavam soltas).
  setTimeout(() => {
    if (!isKeyDown(VK_MENU)) kb(a, VK_MENU, KEYUP);
    if (!isKeyDown(VK_CONTROL)) kb(a, VK_CONTROL, KEYUP);
  }, 110);
  setTimeout(() => {
    copyBusy = false;
  }, 260);
  return true;
}

const MOD_VK = { ctrl: 0x11, control: 0x11, alt: 0x12, shift: 0x10 };

/** Código de tecla virtual de um pedaço de atalho do Electron ("Ctrl", "D", "F7", "Space"...). */
function vkOf(token) {
  const t = String(token).trim();
  const low = t.toLowerCase();
  if (MOD_VK[low]) return MOD_VK[low];
  if (/^[a-z]$/i.test(t)) return t.toUpperCase().charCodeAt(0);
  if (/^[0-9]$/.test(t)) return t.charCodeAt(0);
  const f = /^f(\d{1,2})$/i.exec(t);
  if (f && Number(f[1]) >= 1 && Number(f[1]) <= 24) return 0x70 + Number(f[1]) - 1;
  const map = { space: 0x20, tab: 0x09, enter: 0x0d, return: 0x0d, backspace: 0x08, delete: 0x2e, insert: 0x2d, home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22, up: 0x26, down: 0x28, left: 0x25, right: 0x27, capslock: 0x14 };
  return map[low] || 0;
}

/** Quais modificadores (ctrl/alt/shift) o atalho tem. */
function modifiersOf(accelerator) {
  return String(accelerator || '')
    .split('+')
    .map((x) => x.trim().toLowerCase())
    .filter((x) => x === 'ctrl' || x === 'control' || x === 'alt' || x === 'shift')
    .map((x) => (x === 'control' ? 'ctrl' : x));
}

/**
 * COPIAR O ITEM para a checagem de preço (uma vez por tecla do jogador), como o Exiled Exchange 2:
 *  1. solta as teclas do atalho (o jogo não vê "Ctrl+D" nem fica com tecla presa);
 *  2. aperta Ctrl+Alt (só as que o jogador ainda não está segurando, se `keep`) e toca C;
 *  3. 10 ms depois solta o que apertou (o jogo às vezes ignora soltura imediata).
 * @param accelerator atalho usado pelo jogador (ex.: "Ctrl+Alt+D")
 * @param keep se true, mantém os modificadores que o jogador segura (modo "fechar sozinho": segurar Ctrl mantém a janela)
 */
function copyItemForPrice(accelerator, keep) {
  const a = load();
  if (!a) return false;
  const KEYUP = 0x0002;
  const held = new Set(modifiersOf(accelerator));
  const tokens = String(accelerator || '').split('+').map((x) => x.trim()).filter(Boolean);
  // 1) solta as teclas do atalho (a de letra sempre; os modificadores só se não for para mantê-los)
  for (const t of [...tokens].reverse()) {
    const vk = vkOf(t);
    if (!vk) continue;
    const isMod = !!MOD_VK[t.toLowerCase()];
    if (isMod && keep) continue;
    kb(a, vk, KEYUP);
  }
  // 2) modificadores necessários para o texto avançado (Ctrl+Alt)
  const need = [0x11, 0x12].filter((vk) => !(keep && ((vk === 0x11 && held.has('ctrl')) || (vk === 0x12 && held.has('alt')))));
  for (const vk of need) kb(a, vk, 0);
  kb(a, 0x43, 0);
  kb(a, 0x43, KEYUP);
  // 3) soltura com pequeno atraso
  setTimeout(() => {
    for (const vk of [...need].reverse()) kb(a, vk, KEYUP);
  }, 10);
  return true;
}

/** Guarda a janela em primeiro plano (para devolver o foco a ela depois). */
function foregroundHandle() {
  const a = load();
  if (!a) return null;
  try {
    return a.GetForegroundWindow() || null;
  } catch {
    return null;
  }
}

/** Devolve o foco a uma janela guardada (como um Alt+Tab de volta ao jogo, depois de digitar na janela de preço). */
function restoreForeground(hwnd) {
  const a = load();
  if (!a || !hwnd) return false;
  try {
    return !!a.SetForegroundWindow(hwnd);
  } catch {
    return false;
  }
}

/**
 * CHAT MACRO (só com atalho definido pelo jogador): Enter, Ctrl+V, Enter — abre o chat, cola o
 * comando que o app pôs na área de transferência e envia. Uma tecla do jogador = uma mensagem,
 * como o Exile-UI faz. Só é chamada com o PoE2 em primeiro plano.
 */
function sendChatPaste() {
  const a = load();
  if (!a) return false;
  const VK_RETURN = 0x0d;
  const VK_CONTROL = 0x11;
  const VK_V = 0x56;
  const KEYUP = 0x0002;
  kb(a, VK_RETURN, 0);
  kb(a, VK_RETURN, KEYUP);
  kb(a, VK_CONTROL, 0);
  kb(a, VK_V, 0);
  kb(a, VK_V, KEYUP);
  kb(a, VK_CONTROL, KEYUP);
  kb(a, VK_RETURN, 0);
  kb(a, VK_RETURN, KEYUP);
  return true;
}

/** Número que o Windows incrementa a cada cópia (detecta até a mesma cópia repetida). */
function clipboardSequence() {
  const a = load();
  if (!a) return null;
  try {
    return a.GetClipboardSequenceNumber();
  } catch {
    return null;
  }
}

/**
 * Só LÊ se uma tecla está pressionada agora (não captura nem bloqueia a tecla: o jogo recebe normalmente).
 * Usado para "segurar ESC abre o Guia por cima do jogo".
 */
function isKeyDown(vk) {
  const a = load();
  if (!a) return false;
  try {
    return (a.GetAsyncKeyState(vk) & 0x8000) !== 0;
  } catch {
    return false;
  }
}

/**
 * Devolve ao jogo UMA tecla que o próprio jogador apertou (usado pelo ESC: um toque rápido
 * passa para o jogo normalmente; segurar abre o Guia). Não cria ações novas no jogo.
 */
function sendKeyTap(vk) {
  const a = load();
  if (!a) return false;
  kb(a, vk, 0);
  kb(a, vk, 0x0002);
  return true;
}

/**
 * Ctrl + uma tecla (ex.: Ctrl+F e Ctrl+V na busca do vendedor). Só é chamada depois de o
 * jogador escolher uma busca no menu rápido: uma escolha = esse par de teclas na interface.
 */
function sendCtrlTap(vk) {
  const a = load();
  if (!a) return false;
  const VK_CONTROL = 0x11;
  const KEYUP = 0x0002;
  kb(a, VK_CONTROL, 0);
  kb(a, vk, 0);
  kb(a, vk, KEYUP);
  kb(a, VK_CONTROL, KEYUP);
  return true;
}

module.exports = { setExtraTitle, foregroundHandle, restoreForeground, copyItemForPrice, modifiersOf, foregroundInfo, sendAdvancedCopy, clipboardSequence, sendChatPaste, isKeyDown, sendKeyTap, sendCtrlTap };
