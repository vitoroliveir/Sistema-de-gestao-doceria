'use strict';

// Monta apenas os arquivos estáticos que o navegador precisa na publicação.
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const destino = path.join(raiz, 'dist');

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });
fs.copyFileSync(path.join(raiz, 'index.html'), path.join(destino, 'index.html'));
fs.cpSync(path.join(raiz, 'src'), path.join(destino, 'src'), { recursive: true });

console.log('Build estático criado em dist/.');
