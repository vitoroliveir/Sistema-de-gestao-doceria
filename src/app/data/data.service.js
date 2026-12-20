(function () {
  'use strict';
  // Estado em tempo real + cálculos. Só assina o que o perfil tem permissão de ler.
  angular.module('taiste.data').factory('Data', function ($rootScope, Auth, Db, Util) {
    var D = { versao: 0, insumos: [], lotes: [], custos: {}, produtos: [], encomendas: [], movimentos: [], config: {}, erros: {} }, subs = [];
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
      // Configurações da loja (documentos por nome: config.fiscal = { regime, taxaCartao, inicioAtividade })
      if (c('custos') || c('financeiro')) observar('config', 'config', function (a) { var m = {}; a.forEach(function (x) { m[x.id] = x; }); return m; });
    };
    D.stop = function () { subs.splice(0).forEach(function (u) { u(); }); };
    D.clear = function () { D.stop(); angular.extend(D, { insumos: [], lotes: [], custos: {}, produtos: [], encomendas: [], movimentos: [], config: {}, erros: {} }); D.versao++; };

    // ---------- Consultas e cálculos ----------
    D.insumo = function (id) { return D.insumos.filter(function (i) { return i.id === id; })[0] || {}; };
    D.temInsumo = function (id) { return D.insumos.some(function (i) { return i.id === id; }); };
    D.produto = function (id) { return D.produtos.filter(function (p) { return p.id === id; })[0] || { ficha: [] }; };

    // Lotes de insumos que ainda existem. Excluir um insumo não apaga os lotes (rastreabilidade), mas eles
    // deixam de contar em saldo, custo, validade e compras: TODA conta sobre lotes parte desta lista.
    D.lotesAtivos = function () { return D.lotes.filter(function (l) { return D.temInsumo(l.insumoId); }); };

    D.saldo = function (id) {
      return D.lotesAtivos().filter(function (l) { return l.insumoId === id; }).reduce(function (soma, l) { return soma + l.qtdAtual; }, 0);
    };

    // Validade mais próxima entre os lotes que ainda têm saldo ('' se nenhum tem validade).
    D.validade = function (id) {
      return D.lotesAtivos().filter(function (l) { return l.insumoId === id && l.qtdAtual > 0 && l.validade; })
        .map(function (l) { return l.validade; }).sort()[0] || '';
    };

    // Custo médio por unidade do insumo = média dos custos unitários dos lotes COM SALDO, ponderada pelo saldo de cada lote.
    // Ex.: 500 g a R$ 0,01 e 1.500 g a R$ 0,03 → (500×0,01 + 1500×0,03) ÷ 2000 = R$ 0,025/g.
    D.custoMedio = function (id) {
      if (!D.temInsumo(id)) return 0;
      var lotes = D.lotesAtivos().filter(function (l) { return l.insumoId === id && l.qtdAtual > 0 && D.custos[l.id] != null; });
      var quantidade = lotes.reduce(function (soma, l) { return soma + l.qtdAtual; }, 0);
      return quantidade ? lotes.reduce(function (soma, l) { return soma + l.qtdAtual * D.custos[l.id]; }, 0) / quantidade : 0;
    };

    // Custo de uma receita inteira (ficha técnica = insumos e quantidades de UMA receita) e de uma unidade pronta (÷ rendimento).
    D.custoReceita = function (p) {
      return (p.ficha || []).reduce(function (soma, f) { return soma + f.qtd * D.custoMedio(f.insumoId); }, 0);
    };
    D.custoProd = function (p) { return D.custoReceita(p) / (p.rend || 1); };

    // Total de uma encomenda: Σ quantidade × preço GRAVADO no item (o preço do catálogo só vale na hora de criar o pedido).
    D.totalEnc = function (e) {
      return Util.centavos((e.itens || []).reduce(function (soma, i) {
        return soma + i.qtd * (i.preco != null ? i.preco : (D.produto(i.prodId).preco || 0));
      }, 0));
    };
    return D;
  });
})();
