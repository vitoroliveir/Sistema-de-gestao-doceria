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
      .when('/financeiro', { template: pagina('tz-financeiro-page'), permAny: ['financeiro', 'custos'] })
      .when('/equipe', { template: pagina('tz-equipe-page'), perm: 'dono' })
      .otherwise('/');
  });
})();
