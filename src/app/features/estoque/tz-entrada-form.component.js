(function () {
  'use strict';
  // Apresentação: compra. opcoes: [{ id, rotulo }]. Emite on-salvar({ dados }); o formulário só limpa se o retorno não for false.
  angular.module('taiste.estoque').component('tzEntradaForm', {
    bindings: { opcoes: '<', onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.c = {};
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.c) })).then(function (ok) {
          if (ok !== false) { $ctrl.c = {}; if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/estoque/tz-entrada-form.component.html'
  });
})();
