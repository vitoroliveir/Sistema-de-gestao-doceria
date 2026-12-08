// Fonte única da ordem de carregamento dos arquivos .js: camadas base → funcionalidades → raiz.
// Dentro de cada pasta, o *.module.js vem primeiro; o resto, em ordem alfabética.
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const APP = 'src/app';
const CAMADAS = ['core', 'auth', 'data', 'ui', 'layout'];

// *.module.js primeiro; app.bootstrap.js sempre por último (é quem liga o AngularJS)
function peso(f) { return f.endsWith('.module.js') ? 0 : f.endsWith('app.bootstrap.js') ? 2 : 1; }

function arquivosDe(dir) {
  return fs.readdirSync(path.join(RAIZ, dir)).filter(f => f.endsWith('.js'))
    .sort((a, b) => peso(a) - peso(b) || a.localeCompare(b))
    .map(f => dir + '/' + f);
}

function ordem() {
  const lista = [];
  CAMADAS.forEach(c => lista.push(...arquivosDe(APP + '/' + c)));
  fs.readdirSync(path.join(RAIZ, APP, 'features'), { withFileTypes: true })
    .filter(d => d.isDirectory()).map(d => d.name).sort()
    .forEach(f => lista.push(...arquivosDe(APP + '/features/' + f)));
  lista.push(...arquivosDe(APP));
  return lista;
}

const INICIO = '<!-- scripts:inicio (gerado por "npm run index") -->';
const FIM = '<!-- scripts:fim -->';
const tags = () => ordem().map(f => '  <script src="' + f + '"></script>').join('\n');

module.exports = { ordem, tags, INICIO, FIM, RAIZ };
