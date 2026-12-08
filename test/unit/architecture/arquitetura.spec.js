// Testes de arquitetura: garantem as regras de dependência e de nomes, para o projeto não "apodrecer".
const fs = require('fs'); const path = require('path');
const { RAIZ } = require('../../../tools/ordem-scripts');

const APP = path.join(RAIZ, 'src/app');
const listar = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const arquivos = listar(APP);
const js = arquivos.filter(f => f.endsWith('.js'));
const rel = f => path.relative(APP, f).split(path.sep).join('/');

// modulo -> dependências declaradas em angular.module('x', [ ... ])
const grafo = {};
js.forEach(f => { const m = /angular\.module\('([^']+)',\s*\[([\s\S]*?)\]\)/.exec(fs.readFileSync(f, 'utf8')); if (m) grafo[m[1]] = (m[2].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)); });

describe('arquitetura: dependências entre módulos', () => {
  const camadas = ['taiste.core', 'taiste.auth', 'taiste.data', 'taiste.ui', 'taiste.layout'];
  const funcionalidades = Object.keys(grafo).filter(m => !camadas.includes(m) && m !== 'taiste');
  const permitido = {
    'taiste.core': [], 'taiste.auth': ['taiste.core'], 'taiste.data': ['taiste.core', 'taiste.auth'],
    'taiste.ui': ['taiste.core'], 'taiste.layout': ['taiste.core', 'taiste.ui']
  };
  test('existe um módulo para cada camada e para cada pasta de funcionalidade', () => {
    const pastas = fs.readdirSync(path.join(APP, 'features'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => 'taiste.' + d.name);
    expect(funcionalidades.sort()).toEqual(pastas.sort()); camadas.forEach(c => expect(grafo[c]).toBeDefined());
  });
  test.each(camadas)('camada %s só depende do que é permitido', c => expect(grafo[c].filter(d => !permitido[c].includes(d))).toEqual([]));
  test('funcionalidades só dependem de camadas (nunca de outra funcionalidade)', () => {
    funcionalidades.forEach(f => expect(grafo[f].filter(d => !camadas.includes(d))).toEqual([]));
  });
  test('o módulo raiz inclui todas as camadas e funcionalidades', () => {
    [...camadas, ...funcionalidades].forEach(m => expect(grafo.taiste).toContain(m));
  });
  test('não há dependência circular', () => {
    const visita = (m, pilha) => { expect(pilha).not.toContain(m); (grafo[m] || []).forEach(d => grafo[d] && visita(d, pilha.concat(m))); };
    Object.keys(grafo).forEach(m => visita(m, []));
  });
  test('cada arquivo registra componentes só no módulo da sua pasta', () => {
    const moduloDe = f => { const p = rel(f).split('/'); return p[0] === 'features' ? 'taiste.' + p[1] : ['core', 'auth', 'data', 'ui', 'layout'].includes(p[0]) ? 'taiste.' + p[0] : 'taiste'; };
    js.forEach(f => { const usados = [...fs.readFileSync(f, 'utf8').matchAll(/angular\.module\('([^']+)'/g)].map(m => m[1]); expect({ f: rel(f), usados: usados.filter(u => u !== moduloDe(f)) }).toEqual({ f: rel(f), usados: [] }); });
  });
});

describe('arquitetura: convenções de nome', () => {
  test('nomes de arquivo em kebab-case, com o tipo no final', () => {
    const padroes = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)\.(module|service|factory|filter|directive|component|vm\.service|menu|routes|run)\.(js|html)$|^app\.(menu|routes|run|module|bootstrap)\.js$|^[a-z0-9-]+\.(factory)\.js$/;
    arquivos.forEach(f => expect({ f: rel(f), ok: padroes.test(path.basename(f)) }).toEqual({ f: rel(f), ok: true }));
  });
  test('todo componente tem prefixo tz- no arquivo e na tag, e um .html ao lado', () => {
    js.filter(f => f.endsWith('.component.js')).forEach(f => {
      const nome = path.basename(f, '.component.js'); const src = fs.readFileSync(f, 'utf8');
      const comp = /\.component\('([^']+)'/.exec(src)[1]; const tag = comp.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      expect({ nome, tag }).toEqual({ nome, tag: nome.startsWith('tz-') ? nome : tag }); expect(nome).toMatch(/^(tz-)?[a-z-]+$/); expect(tag.startsWith('tz-')).toBe(true);
      expect(fs.existsSync(f.replace('.js', '.html'))).toBe(true);
    });
  });
  test('templateUrl aponta para o .html que existe, com o mesmo nome do componente', () => {
    js.filter(f => f.endsWith('.component.js')).forEach(f => {
      const m = /templateUrl: '([^']+)'/.exec(fs.readFileSync(f, 'utf8')); expect(m).not.toBeNull();
      expect(fs.existsSync(path.join(RAIZ, m[1]))).toBe(true); expect(path.join(RAIZ, m[1])).toBe(f.replace('.js', '.html'));
    });
  });
  test('componentes de apresentação (tz- que não são *-page) não falam com Firebase, Db, Data nem Auth', () => {
    js.filter(f => f.endsWith('.component.js') && !f.endsWith('-page.component.js') && !f.endsWith('tz-app.component.js')).forEach(f => {
      const src = fs.readFileSync(f, 'utf8'); const injecoes = /controller:\s*function\s*\(([^)]*)\)/.exec(src); const lista = injecoes ? injecoes[1] : '';
      expect({ f: rel(f), proibidos: ['Fb', 'Db', 'Data', 'Auth', 'Est', 'Producao', 'Equipe'].filter(p => new RegExp('\\b' + p + '\\b').test(lista)) }).toEqual({ f: rel(f), proibidos: [] });
    });
  });
  test('cada arquivo de código tem um teste correspondente em test/unit', () => {
    const testes = listar(path.join(RAIZ, 'test/unit')).map(f => path.basename(f).replace(/\.spec\.js$/, ''));
    const semTeste = js.filter(f => !/\.module\.js$|app\.(menu|routes|run)\.js$/.test(f)).map(f => path.basename(f, '.js')).filter(n => !testes.some(t => t === n || t === n.replace(/\.(component|service|factory|filter|directive)$/, '') || n.startsWith(t) || t.startsWith(n.replace(/\.[a-z]+$/, ''))));
    expect(semTeste).toEqual([]);
  });
});
