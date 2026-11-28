'use strict';
const { contextBridge, ipcRenderer } = require('electron');

function on(channel) {
  return (cb) => {
    const fn = (_e, payload) => cb(payload);
    ipcRenderer.on(channel, fn);
    return () => ipcRenderer.removeListener(channel, fn);
  };
}

contextBridge.exposeInMainWorld('exilado', {
  isElectron: true,
  config: {
    get: () => ipcRenderer.invoke('config:get'),
    set: (cfg) => ipcRenderer.invoke('config:set', cfg),
    onChanged: on('config:changed'),
  },
  state: {
    get: () => ipcRenderer.invoke('state:get'),
    set: (data) => ipcRenderer.invoke('state:set', data),
  },
  log: {
    onEvent: on('log:event'),
    status: () => ipcRenderer.invoke('log:status'),
    restart: () => ipcRenderer.invoke('log:restart'),
    candidates: () => ipcRenderer.invoke('log:candidates'),
    pick: () => ipcRenderer.invoke('log:pick'),
  },
  env: { onUpdate: on('env:update') },
  clipboard: { write: (text) => ipcRenderer.invoke('clipboard:write', text) },
  files: {
    saveCsv: (fileName, content) => ipcRenderer.invoke('csv:save', { fileName, content }),
    openExports: () => ipcRenderer.invoke('shell:openExports'),
    openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  },
  channel: {
    get: () => ipcRenderer.invoke('channel:get'),
    refresh: () => ipcRenderer.invoke('channel:refresh'),
    onStatus: on('channel:status'),
  },
  obs: { status: () => ipcRenderer.invoke('obs:status') },
  update: {
    get: () => ipcRenderer.invoke('update:get'),
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install'),
    onStatus: on('update:status'),
  },
  macros: {
    onShow: on('macros:show'),
    run: (i) => ipcRenderer.send('macros:run', i),
    close: () => ipcRenderer.send('macros:close'),
    size: (h) => ipcRenderer.send('macros:size', h),
  },
  item: {
    onShow: on('item:show'),
    size: (h) => ipcRenderer.send('item:size', h),
    hide: () => ipcRenderer.send('item:hide'),
    interactive: (on) => ipcRenderer.send('item:interactive', !!on),
  },
  hud: {
    sendState: (snapshot) => ipcRenderer.send('hud:state', snapshot),
    onState: on('hud:state'),
    ready: () => ipcRenderer.send('hud:ready'),
    onRequestState: on('hud:request-state'),
    command: (cmd) => ipcRenderer.send('hud:command', cmd),
    onCommand: on('hud:command'),
    setInteractive: (v) => ipcRenderer.send('hud:interactive', !!v),
    dragStart: () => ipcRenderer.send('hud:drag-start'),
    dragEnd: () => ipcRenderer.send('hud:drag-end'),
    resetPosition: () => ipcRenderer.send('hud:reset-position'),
  },
});
