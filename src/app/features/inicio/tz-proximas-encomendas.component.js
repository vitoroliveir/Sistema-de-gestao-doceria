(function () {
  'use strict';
  // Apresentação: encomendas abertas. encomendas: [{ id, cliente, entrega, status }]
  angular.module('taiste.inicio').component('tzProximasEncomendas', {
    bindings: { encomendas: '<' },
    templateUrl: 'src/app/features/inicio/tz-proximas-encomendas.component.html'
  });
})();
