'use strict';
/**
 * Localiza o Client.txt do Path of Exile 2 apenas olhando o disco
 * (pastas padrão da GGG, Steam e Epic). Não consulta o processo do jogo.
 */
const fs = require('node:fs');
const path = require('node:path');

const LOG_NAMES = ['LatestClient.txt', 'Client.txt', 'KakaoClient.txt'];

function drives() {
  const list = [];
  for (let c = 67; c <= 90; c++) {
    const d = String.fromCharCode(c) + ':\\';
    try {
      if (fs.existsSync(d)) list.push(d);
    } catch {
      /* ignora */
    }
  }
  return list;
}

function steamLibraries() {
  const roots = [];
  const candidates = [
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    ...drives().map((d) => path.join(d, 'Steam')),
    ...drives().map((d) => path.join(d, 'SteamLibrary')),
  ];
  for (const root of candidates) {
    const vdf = path.join(root, 'steamapps', 'libraryfolders.vdf');
    if (fs.existsSync(path.join(root, 'steamapps'))) roots.push(root);
    if (fs.existsSync(vdf)) {
      try {
        const text = fs.readFileSync(vdf, 'utf8');
        for (const m of text.matchAll(/"path"\s+"([^"]+)"/g)) roots.push(m[1].replace(/\\\\/g, '\\'));
      } catch {
        /* ignora */
      }
    }
  }
  return [...new Set(roots)];
}

/**
 * A lista de pastas é calculada uma vez e guardada por 10 minutos: montar a lista olha todas as letras de unidade, e uma
 * unidade de rede desconectada pode travar o app por vários segundos a cada chamada (o modo automático chama de 15 em 15 s).
 */
let foldersCache = { at: 0, list: [] };

function gameFolders() {
  if (foldersCache.list.length && Date.now() - foldersCache.at < 10 * 60 * 1000) return foldersCache.list;
  const folders = [];
  for (const lib of steamLibraries()) folders.push(path.join(lib, 'steamapps', 'common', 'Path of Exile 2'));
  for (const d of drives()) {
    folders.push(path.join(d, 'Program Files (x86)', 'Grinding Gear Games', 'Path of Exile 2'));
    folders.push(path.join(d, 'Program Files', 'Grinding Gear Games', 'Path of Exile 2'));
    folders.push(path.join(d, 'Grinding Gear Games', 'Path of Exile 2'));
    folders.push(path.join(d, 'Games', 'Path of Exile 2'));
    folders.push(path.join(d, 'Program Files', 'Epic Games', 'PathOfExile2'));
    folders.push(path.join(d, 'Epic Games', 'PathOfExile2'));
  }
  foldersCache = { at: Date.now(), list: [...new Set(folders)] };
  return foldersCache.list;
}

/** Retorna os candidatos encontrados, o mais recentemente modificado primeiro. */
function findClientLogs() {
  const found = [];
  for (const folder of gameFolders()) {
    for (const name of LOG_NAMES) {
      const file = path.join(folder, 'logs', name);
      try {
        const st = fs.statSync(file);
        if (st.isFile()) found.push({ file, mtime: st.mtimeMs, size: st.size });
      } catch {
        /* não existe */
      }
    }
  }
  found.sort((a, b) => b.mtime - a.mtime);
  return found;
}

module.exports = { findClientLogs };
