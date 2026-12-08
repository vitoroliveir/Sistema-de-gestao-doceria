(function () {
  'use strict';
  // Inicia o AngularJS manualmente (sem ng-app) para poder explicar na tela o que está errado
  // — em vez de deixar a página em branco — quando faltam bibliotecas ou a configuração do Firebase.
  var PLACEHOLDERS = ['COLE_AQUI', 'SEU-PROJETO', '0000000000'];
  var OBRIGATORIOS = ['apiKey', 'authDomain', 'projectId', 'appId'];

  // Devolve a lista de problemas da configuração (vazia = tudo certo)
  function problemas(cfg) {
    if (!cfg || typeof cfg !== 'object') {
      return ['A variável window.FIREBASE_CONFIG não existe. O arquivo src/config/firebase-config.js precisa começar com "window.FIREBASE_CONFIG = {".'];
    }
    var lista = [];
    OBRIGATORIOS.forEach(function (campo) {
      var v = cfg[campo];
      if (!v || typeof v !== 'string') lista.push('Falta o campo "' + campo + '".');
      else if (PLACEHOLDERS.some(function (p) { return v.indexOf(p) >= 0; })) lista.push('O campo "' + campo + '" ainda está com o valor de exemplo (' + v + ').');
    });
    return lista;
  }

  function el(tag, texto, classe) {
    var e = document.createElement(tag);
    if (texto) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
  }

  // Tela de erro feita só com DOM (não depende do AngularJS nem do Firebase)
  function tela(titulo, itens, mostrarPassos) {
    var corpo = document.body, cartao = el('section', null, 'card narrow');
    cartao.setAttribute('role', 'alert');
    cartao.appendChild(el('h1', 'Taiste', 'logo'));
    cartao.appendChild(el('h2', titulo));
    var ul = el('ul'); itens.forEach(function (t) { ul.appendChild(el('li', t)); }); cartao.appendChild(ul);
    if (mostrarPassos) {
      cartao.appendChild(el('p', 'Como resolver:', 'warn'));
      var ol = el('ol');
      ['No console do Firebase: Configurações do projeto > Seus apps > Web > "Configuração do SDK".',
       'Copie só o objeto { apiKey, authDomain, projectId, ... } (não copie as linhas "import" nem "initializeApp").',
       'Abra src/config/firebase-config.js e deixe assim, com os seus valores:',
       'Salve o arquivo e atualize a página (Ctrl+F5).'].forEach(function (t) { ol.appendChild(el('li', t)); });
      cartao.appendChild(ol);
      cartao.appendChild(el('pre', 'window.FIREBASE_CONFIG = {\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  storageBucket: "...",\n  messagingSenderId: "...",\n  appId: "..."\n};'));
    }
    while (corpo.firstChild) corpo.removeChild(corpo.firstChild);
    corpo.appendChild(cartao);
  }

  function iniciar() {
    if (!window.angular) return tela('Não foi possível carregar o AngularJS', ['Os arquivos locais em src/vendor não carregaram. Confira se foram publicados junto com o aplicativo.']);
    if (!window.firebase) return tela('Não foi possível carregar o Firebase', ['Os arquivos do Firebase (gstatic.com) não carregaram. Verifique a internet ou bloqueadores e atualize a página.']);
    var lista = problemas(window.FIREBASE_CONFIG);
    if (lista.length) return tela('Falta configurar o Firebase', lista, true);
    try { angular.bootstrap(document.documentElement, ['taiste']); }
    catch (e) { tela('Erro ao iniciar o aplicativo', [e && e.message ? e.message : String(e)]); }
  }

  window.TaisteBoot = { problemas: problemas, iniciar: iniciar };
  if (!window.TAISTE_NO_AUTOSTART) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  }
})();
