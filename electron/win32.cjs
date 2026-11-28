'use strict';
/**
 * Detecção da janela em primeiro plano (somente leitura).
 *
 * Segurança / anti-cheat:
 *  - Usa apenas GetForegroundWindow + GetClassNameW + GetWindowTextW (user32).
 *  - NÃO abre handle do processo do jogo, NÃO lê memória, NÃO injeta nada.
 *    É o mesmo tipo de consulta que qualquer barra de tarefas ou gravador de tela faz.
 *  - A única entrada de teclado é a omnikey opcional (ver sendAdvancedCopy).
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
      GetClipboardSequenceNumber: user32.func('uint32_t __stdcall GetClipboardSequenceNumber()'),
      GetAsyncKeyState: user32.func('int16_t __stdcall GetAsyncKeyState(int vKey)'),
      keybd_event: user32.func('void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t flags, uintptr_t extra)'),
    };
  } catch (err) {
    console.warn('[win32] koffi indisponível, detecção de foco desativada:', err.message);
  }
  return api;
}

function readWide(fn, hwnd) {
  const buf = new Uint16Array(256);
  const len = fn(hwnd, buf, buf.length);
  return len > 0 ? String.fromCharCode(...buf.subarray(0, len)) : '';
}

/**
 * @returns {{ available: boolean, poeFocused: boolean, title: string, className: string }}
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
    const poeFocused = className === 'POEWindowClass' && /path of exile 2/i.test(title);
    return { available: true, poeFocused, title, className };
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
function sendAdvancedCopy() {
  const a = load();
  if (!a) return false;
  const VK_CONTROL = 0x11;
  const VK_MENU = 0x12;
  const VK_C = 0x43;
  const KEYUP = 0x0002;
  a.keybd_event(VK_CONTROL, 0, 0, 0);
  a.keybd_event(VK_MENU, 0, 0, 0);
  a.keybd_event(VK_C, 0, 0, 0);
  a.keybd_event(VK_C, 0, KEYUP, 0);
  a.keybd_event(VK_MENU, 0, KEYUP, 0);
  a.keybd_event(VK_CONTROL, 0, KEYUP, 0);
  return true;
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
  a.keybd_event(VK_RETURN, 0, 0, 0);
  a.keybd_event(VK_RETURN, 0, KEYUP, 0);
  a.keybd_event(VK_CONTROL, 0, 0, 0);
  a.keybd_event(VK_V, 0, 0, 0);
  a.keybd_event(VK_V, 0, KEYUP, 0);
  a.keybd_event(VK_CONTROL, 0, KEYUP, 0);
  a.keybd_event(VK_RETURN, 0, 0, 0);
  a.keybd_event(VK_RETURN, 0, KEYUP, 0);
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
  a.keybd_event(vk, 0, 0, 0);
  a.keybd_event(vk, 0, 0x0002, 0);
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
  a.keybd_event(VK_CONTROL, 0, 0, 0);
  a.keybd_event(vk, 0, 0, 0);
  a.keybd_event(vk, 0, KEYUP, 0);
  a.keybd_event(VK_CONTROL, 0, KEYUP, 0);
  return true;
}

module.exports = { foregroundInfo, sendAdvancedCopy, clipboardSequence, sendChatPaste, isKeyDown, sendKeyTap, sendCtrlTap };
