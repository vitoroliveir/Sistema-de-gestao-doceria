(function () {
  'use strict';
  // Apresentação: novo funcionário. perms: [[chave, rótulo, explicação], ...]. Emite on-salvar({ dados }) e on-cancelar().
  angular.module('taiste.equipe').component('tzFuncionarioForm', {
    bindings: { perms: '<', onSalvar: '&', onCancelar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function vazio() { return { perms: { estoque: true, produtos: true, encomendas: true } }; }
      $ctrl.n = vazio();
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.n) })).then(function (ok) {
          if (ok !== false) { $ctrl.n = vazio(); if ($ctrl.f) $ctrl.f.$setPristine(); }
          return ok;
        });
      };
    },
    templateUrl: 'src/app/features/equipe/tz-funcionario-form.component.html'
  });
})();
