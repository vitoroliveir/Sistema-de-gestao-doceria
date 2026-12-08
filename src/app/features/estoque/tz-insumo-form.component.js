(function () {
  'use strict';
  // Apresentação: cadastro de item (ingrediente, embalagem ou material), com estoque inicial opcional.
  angular.module('taiste.estoque').component('tzInsumoForm', {
    bindings: { onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function vazio() { return { un: 'g', tipo: 'Ingrediente', vegano: true, min: 0 }; }
      $ctrl.n = vazio();
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.n) })).then(function (ok) {
          if (ok !== false) { $ctrl.n = vazio(); if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/estoque/tz-insumo-form.component.html'
  });
})();
