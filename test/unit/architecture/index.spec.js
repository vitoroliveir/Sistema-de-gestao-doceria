const fs = require('fs'); const path = require('path');
const { ordem, tags, INICIO, FIM, RAIZ } = require('../../../tools/ordem-scripts');

describe('index.html', () => {
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const bloco = html.slice(html.indexOf(INICIO) + INICIO.length, html.indexOf(FIM));
  test('a lista de scripts está atualizada (rode "npm run index" se este teste falhar)', () => expect(bloco.trim()).toBe(tags().trim()));
  test('todo arquivo .js do app está na lista, uma única vez', () => {
    const src = [...bloco.matchAll(/src="([^"]+)"/g)].map(m => m[1]); expect(new Set(src).size).toBe(src.length); expect(src).toEqual(ordem());
  });
  test('cada módulo é declarado antes de ser usado (ordem de carga)', () => {
    const declarado = new Set(['ngRoute']);
    ordem().forEach(f => {
      const code = fs.readFileSync(path.join(RAIZ, f), 'utf8'); const dec = /angular\.module\('([^']+)',\s*\[([\s\S]*?)\]\)/.exec(code);
      if (dec) { (dec[2].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)).forEach(d => expect({ f, d, ok: declarado.has(d) }).toEqual({ f, d, ok: true })); declarado.add(dec[1]); }
      else (code.match(/angular\.module\('([^']+)'\)/g) || []).forEach(u => expect({ f, m: u, ok: declarado.has(u.slice(16, -2)) }).toEqual({ f, m: u, ok: true }));
    });
  });
  test('carrega AngularJS, rota, idioma pt-BR e Firebase antes do app', () => {
    ['angular.min.js', 'angular-route.min.js', 'angular-locale_pt-br.min.js', 'firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js', 'firebase-config.js']
      .forEach(s => expect(html.indexOf(s)).toBeGreaterThan(-1) && expect(html.indexOf(s)).toBeLessThan(html.indexOf(INICIO)));
  });
  test('o app é iniciado por app.bootstrap.js (sem ng-app) e ele é o último script', () => {
    expect(html).not.toMatch(/ng-app/); expect(ordem().pop()).toBe('src/app/app.bootstrap.js');
  });
  test('o corpo é só o componente raiz', () => expect(html).toMatch(/<body>\s*<tz-app><\/tz-app>/));
});
