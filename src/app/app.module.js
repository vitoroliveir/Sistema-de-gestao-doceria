(function () {
  'use strict';
  // Módulo raiz: só compõe as camadas e as funcionalidades. Não tem regra de negócio.
  angular.module('taiste', [
    'ngRoute',
    'taiste.core', 'taiste.auth', 'taiste.data', 'taiste.ui', 'taiste.layout',
    'taiste.login', 'taiste.inicio', 'taiste.estoque', 'taiste.produtos', 'taiste.encomendas', 'taiste.equipe', 'taiste.financeiro', 'taiste.configuracoes'
  ]);
})();
