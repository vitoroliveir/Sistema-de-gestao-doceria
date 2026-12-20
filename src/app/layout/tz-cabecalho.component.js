(function () {
  'use strict';
  // <tz-cabecalho nome papel on-sair> — marca, usuário e botão sair
  angular.module('taiste.layout').component('tzCabecalho', {
    bindings: { nome: '<', papel: '<', cargo: '<', tema: '<', menuMin: '<', gavetaAberta: '<', onTema: '&', onMenu: '&', onGaveta: '&', onSair: '&' },
    // Mini-menu do usuário (clique no avatar/nome): abre, fecha ao escolher, ao clicar fora e com Esc.
    controller: function ($scope, $document) {
      var $ctrl = this, doc = $document[0];
      $ctrl.menuAberto = false;
      $ctrl.alternarUsuario = function () { $ctrl.menuAberto = !$ctrl.menuAberto; };
      $ctrl.fecharUsuario = function () { $ctrl.menuAberto = false; };
      function fora(ev) { if ($ctrl.menuAberto && !(ev.target && ev.target.closest && ev.target.closest('.user-menu-wrap'))) $scope.$applyAsync($ctrl.fecharUsuario); }
      function tecla(ev) { if (ev.key === 'Escape' && $ctrl.menuAberto) $scope.$applyAsync($ctrl.fecharUsuario); }
      $ctrl.$onInit = function () { doc.addEventListener('click', fora); doc.addEventListener('keydown', tecla); };
      $ctrl.$onDestroy = function () { doc.removeEventListener('click', fora); doc.removeEventListener('keydown', tecla); };
    },
    templateUrl: 'src/app/layout/tz-cabecalho.component.html'
  });
})();
