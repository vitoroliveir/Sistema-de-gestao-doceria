(function () {
  'use strict';
  // Consultas prontas para a tela inicial: o que vence, o que está acabando e as próximas entregas.
  angular.module('taiste.data').factory('Alertas', function (Data, Util, STATUS) {
    return {
      vencendo: function (dias) {
        var lim = Util.daquiADias(dias == null ? 14 : dias);
        return Data.lotesAtivos().filter(function (l) { return l.qtdAtual > 0 && l.validade && l.validade <= lim; })
          .sort(function (a, b) { return a.validade.localeCompare(b.validade); })
          .map(function (l) { var i = Data.insumo(l.insumoId); return { id: l.id, nome: i.nome, un: i.un, qtdAtual: l.qtdAtual, validade: l.validade, prazo: Util.tempoAte(l.validade) }; });
      },
      acabando: function () {
        return Data.insumos.filter(function (i) { return i.min > 0 && Data.saldo(i.id) <= i.min; })
          .map(function (i) { return { id: i.id, nome: i.nome, un: i.un, min: i.min, saldo: Data.saldo(i.id) }; });
      },
      proximasEncomendas: function (n) {
        return Data.encomendas.filter(function (e) { return e.status !== 'entregue' && e.status !== 'cancelada'; })
          .sort(function (a, b) { return a.entrega.localeCompare(b.entrega); }).slice(0, n || 8)
          .map(function (e) { return { id: e.id, cliente: e.cliente, entrega: e.entrega, status: STATUS[e.status] || e.status }; });
      },
      entregasAmanha: function () {
        var amanha = Util.daquiADias(1);
        return Data.encomendas.filter(function (e) { return (e.entrega || '').slice(0, 10) === amanha && e.status !== 'entregue' && e.status !== 'cancelada'; })
          .sort(function (a, b) { return a.entrega.localeCompare(b.entrega); })
          .map(function (e) { return { id: e.id, cliente: e.cliente, entrega: e.entrega }; });
      }
    };
  });
})();
