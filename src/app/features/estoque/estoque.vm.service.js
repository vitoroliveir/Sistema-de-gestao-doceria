(function () {
  'use strict';
  // View-models (dados prontos para exibição) do estoque. Funções puras sobre o estado de Data.
  angular.module('taiste.estoque').factory('EstoqueVm', function (Data) {
    var porNome = function (a, b) { return (a.nome || '').localeCompare(b.nome || ''); };
    return {
      insumos: function () {
        return Data.insumos.slice().sort(porNome).map(function (i) {
          var saldo = Data.saldo(i.id);
          return {
            id: i.id, nome: i.nome, marca: i.marca || '', fornecedor: i.fornecedor || '', tipo: i.tipo || 'Ingrediente', un: i.un, min: i.min || 0,
            vegano: i.vegano !== false, alerg: i.alerg || [], saldo: saldo, validade: Data.validade(i.id),
            custoMedio: Data.custoMedio(i.id), acabando: i.min > 0 && saldo <= i.min
          };
        });
      },
      lotes: function () {
        return Data.lotesAtivos().filter(function (l) { return l.qtdAtual > 0; })
          .sort(function (a, b) { return (a.validade || '9999').localeCompare(b.validade || '9999'); })
          .map(function (l) {
            var i = Data.insumo(l.insumoId);
            return { id: l.id, insumoNome: i.nome, un: i.un, qtdAtual: l.qtdAtual, validade: l.validade || '', fornecedor: l.fornecedor || '' };
          });
      },
      opcoes: function () {
        return Data.insumos.slice().sort(porNome).map(function (i) {
          return { id: i.id, rotulo: i.nome + ' (' + Math.round(Data.saldo(i.id)) + ' ' + i.un + ')' };
        });
      },
      receitas: function () {
        return Data.produtos.slice().sort(porNome).map(function (p) { return { id: p.id, nome: p.nome }; });
      }
    };
  });
})();
