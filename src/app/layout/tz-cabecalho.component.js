(function () {
  'use strict';
  // <tz-cabecalho nome papel on-sair> — marca, usuário e botão sair
  angular.module('taiste.layout').component('tzCabecalho', {
    bindings: { nome: '<', papel: '<', cargo: '<', tema: '<', onTema: '&', onSair: '&' },
    templateUrl: 'src/app/layout/tz-cabecalho.component.html'
  });
})();
