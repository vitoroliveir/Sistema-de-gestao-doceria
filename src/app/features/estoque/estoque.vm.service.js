(function () {
  'use strict';
  // View-models (dados prontos para exibição) do estoque. Funções puras sobre o estado de Data.
  angular.module('taiste.estoque').factory('EstoqueVm', function (Data, Util) {
    var porNome = function (a, b) { return (a.nome || '').localeCompare(b.nome || ''); };
    // Vence primeiro, aparece primeiro; sem validade vai para o fim
    var porValidade = function (a, b) { return (a.validade || '9999').localeCompare(b.validade || '9999'); };
    var comSaldo = function (l) { return l.qtdAtual > 0; };
    return {
      insumos: function () {
        return Data.insumos.slice().sort(porNome).map(function (i) {
          var saldo = Data.saldo(i.id);
          return {
            id: i.id, nome: i.nome, marca: i.marca || '', fornecedor: i.fornecedor || '', tipo: i.tipo || 'Ingrediente', un: i.un, min: i.min || 0,
            vegano: i.vegano !== false, alerg: i.alerg || [], saldo: saldo, validade: Data.validade(i.id),
            custoMedio: Data.custoMedio(i.id), acabando: i.min > 0 && saldo <= i.min,
            // lotes com saldo, para o ajuste manual. valor = total pago (null se o custo do lote não é conhecido)
            lotes: Data.lotesAtivos().filter(function (l) { return l.insumoId === i.id && comSaldo(l); }).sort(porValidade).map(function (l) {
              var custo = Data.custos[l.id];
              return { id: l.id, data: l.data || '', qtd: l.qtd, qtdAtual: l.qtdAtual, validade: l.validade || '', valor: custo == null ? null : Util.centavos(custo * l.qtd) };
            })
          };
        });
      },
      lotes: function () {
        return Data.lotesAtivos().filter(comSaldo).sort(porValidade)
          .map(function (l) {
            var i = Data.insumo(l.insumoId);
            return { id: l.id, insumoNome: i.nome, un: i.un, qtdAtual: l.qtdAtual, validade: l.validade || '', prazo: Util.tempoAte(l.validade), fornecedor: l.fornecedor || '' };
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
