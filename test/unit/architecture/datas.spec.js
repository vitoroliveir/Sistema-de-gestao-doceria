// Padrão de datas: o usuário SEMPRE vê e digita dd/mm/aaaa. Estes testes leem os templates e impedem regressões.
const fs = require('fs');
const path = require('path');
const { RAIZ } = require('../../../tools/ordem-scripts');

const APP = path.join(RAIZ, 'src/app');
const listar = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]);
const htmls = listar(APP).filter(f => f.endsWith('.html')).map(f => ({ f: path.relative(APP, f), src: fs.readFileSync(f, 'utf8') }));

describe('datas em formato brasileiro nas telas', () => {
  test('nenhuma tela pede ou mostra data no formato aaaa-mm-dd', () => {
    htmls.forEach(({ f, src }) => expect({ f, achou: /aaaa-mm-dd/i.test(src) }).toEqual({ f, achou: false }));
  });
  test('não há <input type="date"> nem datetime-local (o navegador mostraria no idioma dele)', () => {
    htmls.forEach(({ f, src }) => expect({ f, achou: /type="(date|datetime-local|time)"/.test(src) }).toEqual({ f, achou: false }));
  });
  test('todo campo com placeholder dd/mm/aaaa usa a máscara br-date, e vice-versa', () => {
    htmls.forEach(({ f, src }) => (src.match(/<input[^>]*>/g) || []).forEach(tag => {
      expect({ f, tag, ok: /placeholder="dd\/mm\/aaaa"/.test(tag) === /\bbr-date\b/.test(tag) }).toEqual({ f, tag, ok: true });
    }));
  });
  test('datas exibidas passam por dataBr/dataHoraBr, nunca cruas', () => {
    const campos = /\{\{\s*[^}|]*\b(validade|dataFinanceiro|entrega|\.data|criadoEm|vencimento|de|ate)\s*\}\}/;
    htmls.forEach(({ f, src }) => expect({ f, cru: (src.match(campos) || [])[0] || null }).toEqual({ f, cru: null }));
  });
  test('data por extenso usa meses em português ("13 de dezembro")', () => {
    const inicio = htmls.find(h => h.f.endsWith('inicio-page.component.html')).src; expect(inicio).toMatch(/date:"d 'de' MMMM"/);
  });
});
