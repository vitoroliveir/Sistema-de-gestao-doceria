// Reescreve a lista de <script> do index.html a partir das pastas. Uso: npm run index
const fs = require('fs');
const path = require('path');
const { tags, INICIO, FIM, RAIZ } = require('./ordem-scripts');

const arq = path.join(RAIZ, 'index.html');
const html = fs.readFileSync(arq, 'utf8');
const a = html.indexOf(INICIO), b = html.indexOf(FIM);
if (a < 0 || b < 0) throw new Error('Marcadores de scripts não encontrados no index.html');
fs.writeFileSync(arq, html.slice(0, a + INICIO.length) + '\n' + tags() + '\n  ' + html.slice(b));
console.log('index.html atualizado.');
