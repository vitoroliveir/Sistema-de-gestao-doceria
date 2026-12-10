(function () {
  'use strict';
  // View-models de encomendas: itens com nome, total, link do WhatsApp.
  angular.module('taiste.encomendas').factory('EncomendasVm', function (Data, STATUS) {
    return {
      linhas: function () {
        return Data.encomendas.slice().sort(function (a, b) { return (a.entrega || '').localeCompare(b.entrega || ''); }).map(function (e) {
          return {
            id: e.id, entrega: e.entrega, dataFinanceiro: e.dataFinanceiro, finalizadoEm: e.finalizadoEm, cliente: e.cliente, tel: e.tel || '',
            zap: e.tel ? 'https://wa.me/55' + String(e.tel).replace(/\D/g, '') : '',
            itens: (e.itens || []).map(function (i) { return { qtd: i.qtd, nome: Data.produto(i.prodId).nome || i.nome || '(produto excluído)' }; }),
            total: Data.totalEnc(e), sinal: e.sinal || 0, observacoes: e.observacoes || '', status: e.status, statusNome: STATUS[e.status] || e.status,
            comentarios: e.comentarios || []
          };
        });
      },
      produtos: function () {
        return Data.produtos.slice().sort(function (a, b) { return (a.nome || '').localeCompare(b.nome || ''); })
          .map(function (p) { return { id: p.id, nome: p.nome, preco: p.preco }; });
      }
    };
  });
})();
