(function () {
  'use strict';
  // Apresentação: novo funcionário. perms: [['chave','Rótulo'], ...]. Emite on-salvar({ dados }).
  angular.module('taiste.equipe').component('tzFuncionarioForm', {
    bindings: { perms: '<', onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function vazio() { return { perms: { estoque: true, produtos: true, encomendas: true } }; }
      $ctrl.n = vazio();
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.n) })).then(function (ok) {
          if (ok !== false) { $ctrl.n = vazio(); if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/equipe/tz-funcionario-form.component.html'
  });
})();
