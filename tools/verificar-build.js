'use strict';

// Confere a pasta dist/ antes da publicação: todo arquivo referenciado existe, com a MESMA caixa de letras.
// No Windows "Estoque.js" e "estoque.js" são o mesmo arquivo; na Vercel (Linux) não são. Este teste pega isso.
const fs = require('fs');
const path = require('path');

const dist = path.resolve(__dirname, '..', 'dist');
const erros = [];

// Existe exatamente com esta grafia? (compara cada trecho do caminho com a listagem real da pasta)
function existeExato(base, relativo) {
  let atual = base;
  for (const parte of relativo.split('/').filter(Boolean)) {
    if (!fs.existsSync(atual) || !fs.readdirSync(atual).includes(parte)) return false;
    atual = path.join(atual, parte);
  }
  return fs.existsSync(atual);
}
function confere(origem, ref) {
  if (/^(https?:)?\/\//.test(ref) || ref.startsWith('#') || ref.startsWith('data:')) return;
  const limpo = ref.split('?')[0].split('#')[0];
  if (!existeExato(dist, limpo)) erros.push(origem + ' → "' + ref + '" não existe em dist/ (confira maiúsculas e minúsculas).');
}
function arquivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? arquivos(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html não existe. Rode "npm run build".'); process.exit(1);
}

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
for (const m of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)) confere('index.html', m[1]);

const rel = f => path.relative(dist, f).split(path.sep).join('/');
const js = arquivos(path.join(dist, 'src', 'app')).filter(f => f.endsWith('.js'));
for (const f of js) {
  const texto = fs.readFileSync(f, 'utf8');
  for (const m of texto.matchAll(/templateUrl:\s*'([^']+)'/g)) confere(rel(f), m[1]);
}

// Todo .js do app precisa estar no index.html (senão o componente simplesmente não existe na publicação).
const carregados = new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]));
for (const f of js) if (!carregados.has(rel(f))) erros.push(rel(f) + ' existe mas não está no index.html (rode "npm run index").');

// Segurança: nenhum script de terceiros, bibliotecas íntegras e cabeçalhos presentes.
const crypto = require('crypto');
for (const m of html.matchAll(/<script\b[^>]*>/g)) {
  if (!/\ssrc="(?!https?:|\/\/)[^"]+"/.test(m[0])) erros.push('index.html tem <script> inline ou de terceiros: ' + m[0].slice(0, 80));
}
const somas = path.join(dist, 'src', 'vendor', 'SHA256SUMS');
if (fs.existsSync(somas)) {
  for (const l of fs.readFileSync(somas, 'utf8').trim().split('\n')) {
    const [hash, arq] = l.trim().split(/\s+/), f = path.join(dist, 'src', 'vendor', arq);
    if (!fs.existsSync(f) || crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== hash) erros.push('src/vendor/' + arq + ' não confere com o SHA256SUMS.');
  }
} else erros.push('src/vendor/SHA256SUMS não existe.');
try {
  const cab = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'vercel.json'), 'utf8')).headers[0].headers.map(h => h.key);
  ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options'].forEach(k => { if (!cab.includes(k)) erros.push('vercel.json sem o cabeçalho ' + k); });
} catch (e) { erros.push('vercel.json ilegível: ' + e.message); }

// Configuração do Firebase preenchida?
const cfg = path.join(dist, 'src', 'config', 'firebase-config.js');
if (fs.existsSync(cfg)) {
  const t = fs.readFileSync(cfg, 'utf8');
  if (/COLE_AQUI|SEU-PROJETO|0000000000/.test(t)) erros.push('src/config/firebase-config.js ainda tem valores de exemplo.');
} else erros.push('src/config/firebase-config.js não existe.');

if (erros.length) {
  console.error('Verificação do build FALHOU:\n - ' + erros.join('\n - '));
  process.exit(1);
}
console.log('Build verificado: ' + js.length + ' scripts, templates e configuração OK.');
