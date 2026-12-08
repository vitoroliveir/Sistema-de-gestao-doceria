(function () {
  'use strict';
  // Apresentação: vencendo [{ id, nome, un, qtdAtual, validade }] e acabando [{ id, nome, un, min, saldo }]
  angular.module('taiste.inicio').component('tzAlertasEstoque', {
    bindings: { vencendo: '<', acabando: '<' },
    templateUrl: 'src/app/features/inicio/tz-alertas-estoque.component.html'
  });
})();
