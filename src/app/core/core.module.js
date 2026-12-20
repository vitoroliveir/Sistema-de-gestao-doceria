(function () {
  'use strict';
  // Constantes e utilidades compartilhadas. Não depende de nenhum outro módulo do app.
  angular.module('taiste.core', [])
    .constant('FIREBASE_CONFIG', window.FIREBASE_CONFIG || {})
    // [chave, rótulo, explicação mostrada na tela de Equipe]
    .constant('PERMS', [
      ['estoque', 'Estoque', 'Entradas, saídas, validades e cadastro de itens'],
      ['produtos', 'Produtos e receitas', 'Produtos, preços e fichas técnicas'],
      ['encomendas', 'Encomendas', 'Pedidos, quadro de produção e entregas'],
      ['financeiro', 'Financeiro', 'Receitas, despesas, impostos e relatórios'],
      ['custos', 'Custos e margens de produtos', 'Ver custo, margem e lucro dos produtos'],
      ['editar', 'Editar e excluir', 'Alterar e apagar cadastros e lançamentos']
    ])
    .constant('STATUS', { pedido: 'Pedido', em_producao: 'Pedido sendo feito', pronta: 'Pedido pronto', entregue: 'Pedido entregue', cancelada: 'Cancelada' });
})();
