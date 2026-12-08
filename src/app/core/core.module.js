(function () {
  'use strict';
  // Constantes e utilidades compartilhadas. Não depende de nenhum outro módulo do app.
  angular.module('taiste.core', [])
    .constant('FIREBASE_CONFIG', window.FIREBASE_CONFIG || {})
    .constant('PERMS', [['estoque', 'Estoque'], ['produtos', 'Produtos e receitas'], ['encomendas', 'Encomendas'],
                        ['financeiro', 'Financeiro'], ['custos', 'Custos e margens de produtos'], ['editar', 'Editar e excluir']])
    .constant('STATUS', { pedido: 'Pedido', em_producao: 'Pedido sendo feito', pronta: 'Pedido pronto', entregue: 'Pedido entregue', cancelada: 'Cancelada' });
})();
