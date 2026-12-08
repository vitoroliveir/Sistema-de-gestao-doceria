(function () {
  'use strict';
  // Apresentação: um funcionário com suas permissões. Edita uma CÓPIA e só emite on-salvar({ funcionario }) ao clicar em salvar.
  angular.module('taiste.equipe').component('tzFuncionarioCard', {
    bindings: { funcionario: '<', perms: '<', onSalvar: '&', onRemover: '&' },
    controller: function () {
      var $ctrl = this;
      $ctrl.$onChanges = function (mudancas) { if (mudancas.funcionario) $ctrl.edicao = angular.copy($ctrl.funcionario); };
      $ctrl.salvar = function () { return $ctrl.onSalvar({ funcionario: angular.copy($ctrl.edicao) }); };
    },
    templateUrl: 'src/app/features/equipe/tz-funcionario-card.component.html'
  });
})();
