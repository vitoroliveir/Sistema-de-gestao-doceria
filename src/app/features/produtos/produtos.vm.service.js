(function () {
  'use strict';
  // View-models de produtos: custo/margem calculados, alérgenos e ingredientes já com nome.
  angular.module('taiste.produtos').factory('ProdutosVm', function (Data) {
    return {
      cards: function () {
        return Data.produtos.slice().sort(function (a, b) { return (a.nome || '').localeCompare(b.nome || ''); }).map(function (p) {
          var custo = Data.custoProd(p), alergenos = [];
          var ficha = (p.ficha || []).map(function (f) {
            var i = Data.insumo(f.insumoId);
            (i.alerg || []).forEach(function (a) { if (alergenos.indexOf(a) < 0) alergenos.push(a); });
            return { insumoId: f.insumoId, nome: i.nome, un: i.un, qtd: f.qtd, custoUn: Data.custoMedio(f.insumoId) };   // custoUn: custo médio atual por unidade do ingrediente (0 = sem estoque)
          });
          return {
            id: p.id, nome: p.nome, preco: p.preco, rend: p.rend || 1, observacao: p.observacao || '', custo: custo, custoReceita: Data.custoReceita(p), margem: p.preco - custo,
            vegano: (p.ficha || []).every(function (f) { return Data.insumo(f.insumoId).vegano !== false; }),
            alergenos: alergenos, ficha: ficha
          };
        });
      },
      opcoes: function () {
        return Data.insumos.slice().sort(function (a, b) { return (a.nome || '').localeCompare(b.nome || ''); })
          .map(function (i) { return { id: i.id, rotulo: i.nome + ' (' + i.un + ')', un: i.un, custo: Data.custoMedio(i.id) }; });
      }
    };
  });
})();
