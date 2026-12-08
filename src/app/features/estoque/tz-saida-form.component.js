(function () {
  'use strict';
  // Apresentação: saída de um item vinculada a uma receita.
  angular.module('taiste.estoque').component('tzSaidaForm', {
    bindings: { opcoes: '<', receitas: '<', onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.u = {};
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.u) })).then(function (ok) {
          if (ok !== false) { $ctrl.u = {}; if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/estoque/tz-saida-form.component.html'
  });
})();
