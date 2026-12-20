// Padrões de texto das telas.
const fs = require('fs');
const path = require('path');
const { RAIZ } = require('../../../tools/ordem-scripts');

const APP = path.join(RAIZ, 'src/app');
const listar = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]);
const htmls = listar(APP).filter(f => f.endsWith('.html')).map(f => ({ f: path.relative(APP, f), src: fs.readFileSync(f, 'utf8') }));

describe('textos das telas', () => {
  test('o fornecedor se chama apenas "Fornecedor" (sem "habitual")', () => {
    htmls.forEach(({ f, src }) => expect({ f, achou: /habitual/i.test(src) }).toEqual({ f, achou: false }));
    const cadastro = htmls.find(h => h.f.endsWith('tz-insumo-form.component.html')).src, tabela = htmls.find(h => h.f.endsWith('tz-insumo-tabela.component.html')).src;
    expect(cadastro).toMatch(/Fornecedor</); expect(tabela).toMatch(/Fornecedor/);
  });
  test('o <header> do site não é usado dentro de cartões (herdaria o estilo do cabeçalho)', () => {
    // só o cabeçalho do próprio site (tz-app) pode usar <header>
    htmls.filter(h => h.f !== 'tz-app.component.html').forEach(({ f, src }) => expect({ f, achou: /<header\b/.test(src) }).toEqual({ f, achou: false }));
  });
});
