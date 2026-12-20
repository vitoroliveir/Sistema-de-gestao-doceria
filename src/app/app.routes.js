(function () {
  'use strict';
  // Cada rota só renderiza a "page" (componente container) da funcionalidade. "perm" é checada pelo Guard.
  angular.module('taiste').config(function ($routeProvider) {
    function pagina(tag) { return '<' + tag + '></' + tag + '>'; }
    $routeProvider
      .when('/login', { template: pagina('tz-login-page') })
      .when('/', { template: pagina('tz-inicio-page') })
      .when('/estoque', { template: '<tz-estoque-page secao="atual"></tz-estoque-page>', perm: 'estoque' })
      .when('/estoque/entrada', { template: '<tz-estoque-page secao="entrada"></tz-estoque-page>', perm: 'estoque' })
      .when('/estoque/saida', { template: '<tz-estoque-page secao="saida"></tz-estoque-page>', perm: 'estoque' })
      .when('/estoque/cadastro', { template: '<tz-estoque-page secao="cadastro"></tz-estoque-page>', perm: 'estoque' })
      .when('/estoque/atual', { template: '<tz-estoque-page secao="atual"></tz-estoque-page>', perm: 'estoque' })
      .when('/estoque/validade', { template: '<tz-estoque-page secao="validade"></tz-estoque-page>', perm: 'estoque' })
      .when('/produtos', { template: pagina('tz-produtos-page'), perm: 'produtos' })
      .when('/encomendas/quadro', { template: '<tz-encomendas-page quadro="true"></tz-encomendas-page>', perm: 'encomendas' })
      .when('/encomendas', { template: pagina('tz-encomendas-page'), perm: 'encomendas' })
      .when('/financeiro', { template: '<tz-financeiro-page secao="resumo"></tz-financeiro-page>', permAny: ['financeiro', 'custos'] })
      .when('/financeiro/lancamentos', { template: '<tz-financeiro-page secao="lancamentos"></tz-financeiro-page>', permAny: ['financeiro', 'custos'] })
      .when('/financeiro/receber', { template: '<tz-financeiro-page secao="receber"></tz-financeiro-page>', permAny: ['financeiro', 'custos'] })
      .when('/financeiro/impostos', { template: '<tz-financeiro-page secao="impostos"></tz-financeiro-page>', permAny: ['financeiro', 'custos'] })
      .when('/financeiro/anual', { template: '<tz-financeiro-page secao="anual"></tz-financeiro-page>', permAny: ['financeiro', 'custos'] })
      .when('/equipe', { template: pagina('tz-equipe-page'), perm: 'dono' })
      .when('/configuracoes', { template: pagina('tz-configuracoes-page') })
      .otherwise('/');
  });
})();
