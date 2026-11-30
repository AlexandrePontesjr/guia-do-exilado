'use strict';
/** Idioma da interface no processo principal (bandeja, diálogos, mensagens de erro). Vem de config.ui.lang. */
let lang = 'pt-BR';

/** Define o idioma ('en' ou qualquer outro = português). */
function setLang(l) {
  lang = l === 'en' ? 'en' : 'pt-BR';
}

/** Escolhe o texto pelo idioma da interface: tr('português', 'English'). */
function tr(pt, en) {
  return lang === 'en' ? en : pt;
}

module.exports = { setLang, tr, getLang: () => lang };
