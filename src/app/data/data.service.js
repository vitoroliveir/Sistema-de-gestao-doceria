(function () {
  'use strict';
  // Estado em tempo real + cálculos. Só assina o que o perfil tem permissão de ler.
  angular.module('taiste.data').factory('Data', function ($rootScope, Auth, Db) {
    var D = { versao: 0, insumos: [], lotes: [], custos: {}, produtos: [], encomendas: [], movimentos: [], erros: {} }, subs = [];
    function set(k, conv) { return function (a) { $rootScope.$applyAsync(function () { D[k] = conv ? conv(a) : a; delete D.erros[k]; D.versao++; }); }; }

    D.start = function () {
      D.stop(); var c = Auth.can;
      function observar(n, k, conv) { subs.push(Db.watch(n, set(k, conv), function (e) { $rootScope.$applyAsync(function () { D.erros[n] = e.message; D.versao++; }); })); }
      if (c('estoque') || c('produtos') || c('encomendas') || c('custos') || c('financeiro')) observar('insumos', 'insumos');
      if (c('estoque') || c('encomendas') || c('custos') || c('financeiro')) observar('lotes', 'lotes');
      if (c('custos') || c('financeiro')) observar('custos', 'custos', function (a) { var m = {}; a.forEach(function (x) { m[x.id] = x.custo; }); return m; });
      if (c('produtos') || c('encomendas') || c('estoque')) observar('produtos', 'produtos');
      if (c('encomendas') || c('financeiro')) observar('encomendas', 'encomendas');
      if (c('custos') || c('financeiro') || c('estoque')) observar('movimentos', 'movimentos');
    };
    D.stop = function () { subs.splice(0).forEach(function (u) { u(); }); };
    D.clear = function () { D.stop(); angular.extend(D, { insumos: [], lotes: [], custos: {}, produtos: [], encomendas: [], movimentos: [], erros: {} }); D.versao++; };

    D.insumo = function (id) { return D.insumos.filter(function (i) { return i.id === id; })[0] || {}; };
    D.temInsumo = function (id) { return D.insumos.some(function (i) { return i.id === id; }); };
    D.lotesAtivos = function () {
      return D.lotes.filter(function (l) { return D.temInsumo(l.insumoId); });
    };
    D.produto = function (id) { return D.produtos.filter(function (p) { return p.id === id; })[0] || { ficha: [] }; };
    D.saldo = function (id) {
      return D.lotesAtivos().filter(function (l) { return l.insumoId === id; }).reduce(function (a, l) { return a + l.qtdAtual; }, 0);
    };
    D.validade = function (id) {
      return D.lotesAtivos().filter(function (l) { return l.insumoId === id && l.qtdAtual > 0 && l.validade; }).map(function (l) { return l.validade; }).sort()[0] || '';
    };
    D.custoMedio = function (id) {
      if (!D.temInsumo(id)) return 0;
      var v = D.lotesAtivos().filter(function (l) { return l.insumoId === id && l.qtdAtual > 0 && D.custos[l.id] != null; });
      var q = v.reduce(function (a, l) { return a + l.qtdAtual; }, 0);
      return q ? v.reduce(function (a, l) { return a + l.qtdAtual * D.custos[l.id]; }, 0) / q : 0;
    };
    D.custoProd = function (p) { return (p.ficha || []).reduce(function (a, f) { return a + f.qtd * D.custoMedio(f.insumoId); }, 0) / (p.rend || 1); };
    D.custoReceita = function (p) { return (p.ficha || []).reduce(function (a, f) { return a + f.qtd * D.custoMedio(f.insumoId); }, 0); };
    D.totalEnc = function (e) { return (e.itens || []).reduce(function (a, i) { return a + i.qtd * (i.preco != null ? i.preco : (D.produto(i.prodId).preco || 0)); }, 0); };
    return D;
  });
})();
