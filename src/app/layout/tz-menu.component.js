(function () {
  'use strict';
  // <tz-menu itens atual> — itens: [{ rota, rotulo }]; marca o item da rota atual
  angular.module('taiste.layout').component('tzMenu', {
    bindings: { itens: '<', atual: '<' },
    templateUrl: 'src/app/layout/tz-menu.component.html'
  });
})();
