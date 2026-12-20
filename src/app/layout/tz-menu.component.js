(function () {
  'use strict';
  // <tz-menu itens atual> — itens: [{ rota, base, rotulo }]; atual: caminho da rota atual.
  // O item ativo é o de "base" mais longa que contém o caminho atual: /estoque/entrada acende "Estoque" e
  // /encomendas/quadro acende "Produção" (e não "Encomendas").
  angular.module('taiste.layout').component('tzMenu', {
    bindings: { itens: '<', atual: '<', onFechar: '&' },
    controller: function () {
      var $ctrl = this;
      $ctrl.$doCheck = function () {
        var caminho = String($ctrl.atual || ''), melhor = '';
        $ctrl.ativo = '';
        ($ctrl.itens || []).forEach(function (i) {
          var base = i.base || i.rota;
          if ((caminho === base || caminho.indexOf(base + '/') === 0) && base.length > melhor.length) { melhor = base; $ctrl.ativo = i.rota; }
        });
      };
    },
    templateUrl: 'src/app/layout/tz-menu.component.html'
  });
})();
