(function () {
  'use strict';
  // Apresentação: novo produto. Emite on-salvar({ dados: { nome, preco, rend } }).
  angular.module('taiste.produtos').component('tzProdutoForm', {
    bindings: { onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.p = {};
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.p) })).then(function (ok) {
          if (ok !== false) { $ctrl.p = {}; if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/produtos/tz-produto-form.component.html'
  });
})();
