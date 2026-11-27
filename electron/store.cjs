'use strict';
/** Persistência simples em JSON dentro da pasta de dados do usuário. */
const fs = require('node:fs');
const path = require('node:path');

class JsonStore {
  constructor(dir, name) {
    this.file = path.join(dir, name + '.json');
    fs.mkdirSync(dir, { recursive: true });
  }

  read() {
    try {
      return JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      return null;
    }
  }

  write(data) {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }
}

module.exports = { JsonStore };
