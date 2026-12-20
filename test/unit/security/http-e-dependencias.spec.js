// Segurança da camada web: cabeçalhos (CSP etc.), nenhum script de terceiros, bibliotecas íntegras e ausência de pontos clássicos de XSS.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const RAIZ = path.resolve(__dirname, '../../..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const listar = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]);

const vercel = JSON.parse(ler('vercel.json'));
const cab = {}; vercel.headers[0].headers.forEach(h => { cab[h.key] = h.value; });
const csp = Object.fromEntries(cab['Content-Security-Policy'].split(';').map(s => s.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));

describe('cabeçalhos de segurança (vercel.json)', () => {
  test('CSP: scripts só do próprio site (e do carregador do login do Google), sem eval nem script inline', () => {
    expect(csp['script-src']).toEqual(["'self'", 'https://apis.google.com']);
    expect(cab['Content-Security-Policy']).not.toMatch(/unsafe-eval/); expect(csp['script-src']).not.toContain("'unsafe-inline'");
  });
  test('CSP: bloqueia plugins, troca de <base>, formulários externos e uso em iframe de outro site', () => {
    expect(csp['object-src']).toEqual(["'none'"]); expect(csp['base-uri']).toEqual(["'self'"]); expect(csp['form-action']).toEqual(["'self'"]);
    expect(csp['frame-ancestors']).toEqual(["'none'"]); expect(csp['default-src']).toEqual(["'self'"]); expect(csp['upgrade-insecure-requests']).toEqual([]);
  });
  test('CSP: conexões só para o Firebase/Google; imagens só locais (e a sonda de conectividade do Firestore)', () => {
    csp['connect-src'].forEach(o => expect(["'self'", 'https://*.googleapis.com', 'https://*.firebaseio.com', 'wss://*.firebaseio.com', 'https://*.firebaseapp.com']).toContain(o));
    expect(csp['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https://www.google.com/images/cleardot.gif']);
    expect(csp['font-src']).toEqual(["'self'", 'https://fonts.gstatic.com', 'data:']); expect(csp['style-src']).toContain('https://fonts.googleapis.com');
  });
  test('demais cabeçalhos: HTTPS forçado, sem sniffing, sem iframe, referrer e permissões restritos', () => {
    expect(cab['Strict-Transport-Security']).toMatch(/max-age=\d{8,}/); expect(cab['X-Content-Type-Options']).toBe('nosniff'); expect(cab['X-Frame-Options']).toBe('DENY');
    expect(cab['Referrer-Policy']).toBe('strict-origin-when-cross-origin'); expect(cab['Permissions-Policy']).toMatch(/camera=\(\).*microphone=\(\).*geolocation=\(\)/);
    expect(cab['Cross-Origin-Resource-Policy']).toBe('same-origin');
  });
  test('os mesmos cabeçalhos valem no Firebase Hosting, que publica só a pasta dist', () => {
    const fb = JSON.parse(ler('firebase.json')).hosting; expect(fb.public).toBe('dist');
    expect(Object.fromEntries(fb.headers[0].headers.map(h => [h.key, h.value]))).toEqual(cab);
  });
});

describe('index.html e telas', () => {
  const index = ler('index.html');
  test('nenhum script de terceiros: todo <script> é local e não há script escrito dentro do HTML', () => {
    const tags = index.match(/<script\b[^>]*>/g);
    tags.forEach(t => { expect(t).toMatch(/\ssrc="(?!https?:|\/\/)[^"]+"/); });
    expect(index).not.toMatch(/<script\b(?![^>]*\bsrc=)[^>]*>/);
  });
  test('AngularJS em modo CSP (ng-csp) e só a folha de fontes do Google como recurso externo', () => {
    expect(index).toMatch(/<html[^>]*\sng-csp/);
    const externos = (index.match(/(?:href|src)="https?:\/\/[^"]+"/g) || []);
    externos.forEach(e => expect(e).toMatch(/^href="https:\/\/fonts\.googleapis\.com\//));
  });
  test('as telas não têm <script>, manipuladores on*= nem links javascript:', () => {
    listar(path.join(RAIZ, 'src/app')).filter(f => f.endsWith('.html')).forEach(f => {
      const h = fs.readFileSync(f, 'utf8'), nome = path.relative(RAIZ, f);
      expect({ nome, script: /<script/i.test(h), on: /\son[a-z]+\s*=/i.test(h), js: /href\s*=\s*["']\s*javascript:/i.test(h) }).toEqual({ nome, script: false, on: false, js: false });
    });
  });
  test('com TZ_CSP=1 (npm run test:csp) o AngularJS está mesmo sem eval', () => {
    if (!process.env.TZ_CSP) return;
    expect(window.angular.$$csp().noUnsafeEval).toBe(true);
  });
});

describe('cadeia de suprimentos', () => {
  test('bibliotecas em src/vendor conferem com o SHA256SUMS (ninguém alterou por acidente)', () => {
    ler('src/vendor/SHA256SUMS').trim().split('\n').forEach(l => {
      const [hash, arq] = l.trim().split(/\s+/);
      expect({ arq, hash: crypto.createHash('sha256').update(fs.readFileSync(path.join(RAIZ, 'src/vendor', arq))).digest('hex') }).toEqual({ arq, hash });
    });
  });
  test('todas as bibliotecas de src/vendor estão listadas no SHA256SUMS', () => {
    const listadas = ler('src/vendor/SHA256SUMS').trim().split('\n').map(l => l.trim().split(/\s+/)[1]);
    listar(path.join(RAIZ, 'src/vendor')).filter(f => f.endsWith('.js')).map(f => path.relative(path.join(RAIZ, 'src/vendor'), f).split(path.sep).join('/')).forEach(a => expect(listadas).toContain(a));
  });
  test('Firebase 10.12.2 hospedado localmente', () => expect(ler('src/vendor/firebase/firebase-app-compat.js')).toContain('10.12.2'));
});

describe('código do app: sem os pontos clássicos de XSS', () => {
  const fontes = listar(path.join(RAIZ, 'src/app')).filter(f => f.endsWith('.js') || f.endsWith('.html')).map(f => ({ nome: path.relative(RAIZ, f), src: fs.readFileSync(f, 'utf8') }));
  const proibidos = [/\.innerHTML\b/, /\.outerHTML\b/, /insertAdjacentHTML/, /document\.write/, /(^|[^$\w.])eval\s*\(/, /new Function\s*\(/, /\$sce\b/, /trustAs/, /ng-bind-html/, /ng-include/, /setTimeout\s*\(\s*['"`]/];
  proibidos.forEach(re => test('nenhum uso de ' + re.source, () => {
    expect(fontes.filter(f => re.test(f.src)).map(f => f.nome)).toEqual([]);
  }));
  test('nenhum segredo no código (a chave do Firebase é pública por desenho; ela é protegida pelas regras)', () => {
    const cfg = ler('src/config/firebase-config.js');
    expect(cfg).not.toMatch(/private_key|client_secret|BEGIN [A-Z ]*PRIVATE KEY/i);
    // a única regra aberta a todos é a leitura do marcador de cadastro (que só diz se o cadastro está aberto)
    const regras = ler('firestore.rules'), abertas = regras.match(/allow [a-z, ]+: if true;/g) || [];
    expect(abertas).toEqual(['allow get: if true;']);
    expect(regras.slice(regras.indexOf('match /cadastro/{id}'), regras.indexOf('match /usuarios/{uid}'))).toContain('allow get: if true;');
  });
  test('links que abrem outra aba usam rel="noopener"', () => {
    fontes.filter(f => f.nome.endsWith('.html')).forEach(f => (f.src.match(/<a\b[^>]*target="_blank"[^>]*>/g) || []).forEach(a => expect({ f: f.nome, a, ok: /rel="[^"]*noopener/.test(a) }).toEqual({ f: f.nome, a, ok: true })));
  });
});
