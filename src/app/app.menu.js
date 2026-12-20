(function () {
  'use strict';
  // Itens do menu. "perm" é a permissão exigida (omitida = todos; 'dono' = só a dona).
  angular.module('taiste').constant('MENU', [
    { rota: '/', rotulo: 'Início' },
    { rota: '/estoque/atual', base: '/estoque', rotulo: 'Estoque', perm: 'estoque' },
    { rota: '/produtos', rotulo: 'Produtos', perm: 'produtos' },
    { rota: '/encomendas', rotulo: 'Encomendas', perm: 'encomendas' },
    { rota: '/encomendas/quadro', rotulo: 'Produção', perm: 'encomendas' },
    { rota: '/financeiro', rotulo: 'Financeiro', permAny: ['financeiro', 'custos'] },
    { rota: '/equipe', rotulo: 'Equipe', perm: 'dono' }
  ]);
})();
