// Monta um injector do AngularJS só com os módulos pedidos e o Firebase mockado (sem run blocks do app).
const fs = require('fs');
const path = require('path');
const { criarFirebase } = require('./firebase-mock');

const { ordem, RAIZ } = require('../../tools/ordem-scripts');
// Carrega TODO o app na mesma ordem do index.html (os módulos só "ligam" quando entram num injector).
const carrega = () => ordem().forEach(f => require(path.join(RAIZ, f)));

function cria(modulos, extras = []) {
  const fb = criarFirebase();
  const inj = angular.injector(['ng', ...modulos, ['$provide', $p => { $p.value('Fb', fb.Fb); $p.value('$rootElement', angular.element('<div></div>')); }], ...extras]);
  // Templates reais das telas no cache: o roteador não precisa de HTTP
  const cache = inj.get('$templateCache'), raiz = path.join(__dirname, '../..');
  (function varre(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) varre(p); else if (e.name.endsWith('.html')) cache.put(path.relative(raiz, p).split(path.sep).join('/'), fs.readFileSync(p, 'utf8'));
    });
  })(path.join(raiz, 'src/app'));
  const root = inj.get('$rootScope');
  return {
    inj, fb, get: n => inj.get(n), root,
    scope: () => root.$new(),
    controller: (nome, locals = {}) => { const $scope = root.$new(); const c = inj.get('$controller')(nome, Object.assign({ $scope }, locals)); return { $scope, c }; }
  };
}
// Deixa as promises nativas (Firebase mock) e as do $q (digest) terminarem
async function settle(t, n = 5) {
  for (let i = 0; i < n; i++) { await new Promise(r => setTimeout(r, 0)); t.root.$digest(); }
}

// Compila um trecho de HTML (com componentes) num escopo de teste e devolve atalhos para interagir
function montar(t, html, vars = {}) {
  const scope = t.root.$new(); Object.assign(scope, vars);
  const el = t.get('$compile')('<div>' + html + '</div>')(scope);
  // 2 digests: o 1º resolve os templateUrl (cache) e cria os controllers; o 2º executa o que eles agendaram com $applyAsync
  const dig = () => { t.root.$digest(); t.root.$digest(); }; dig();
  const raiz = el[0], ng = e => angular.element(e);
  return {
    el, scope, raiz,
    $: s => raiz.querySelector(s), $$: s => Array.from(raiz.querySelectorAll(s)),
    texto: () => raiz.textContent.replace(/\s+/g, ' ').trim(),
    ctrl: (sel, nome) => ng(raiz.querySelector(sel)).controller(nome),
    digita(sel, v, i = 0) { const e = raiz.querySelectorAll(sel)[i]; e.value = v; ng(e).triggerHandler('input'); dig(); },
    escolhe(sel, rotulo) {
      const s = raiz.querySelector(sel), o = Array.from(s.options).find(x => x.text.trim() === rotulo || x.value === rotulo);
      if (!o) throw new Error('opção não encontrada: ' + rotulo + ' em ' + Array.from(s.options).map(x => x.text).join('|'));
      s.value = o.value; ng(s).triggerHandler('change'); dig();
    },
    marca(sel, v, i = 0) { const e = raiz.querySelectorAll(sel)[i]; e.checked = v; ng(e).triggerHandler('click'); ng(e).triggerHandler('change'); dig(); },
    clica(sel, i = 0) { ng(raiz.querySelectorAll(sel)[i]).triggerHandler('click'); dig(); },
    sai(sel) { ng(raiz.querySelector(sel)).triggerHandler('blur'); dig(); },
    envia(sel, i = 0) { ng(raiz.querySelectorAll(sel)[i]).triggerHandler('submit'); dig(); }
  };
}
module.exports = { carrega, cria, settle, montar };
