(function () {
  'use strict';
  // Apresentação: troca de senha. Emite on-salvar({ dados: { atual, nova } }); se der certo, limpa os campos.
  // A regra da senha nova (8+ caracteres, com letras e números) é conferida também em Auth.alterarSenha.
  angular.module('taiste.configuracoes').component('tzSenhaForm', {
    bindings: { onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function vazio() { return { atual: '', nova: '', confirmar: '' }; }
      $ctrl.s = vazio();
      $ctrl.diferente = function () { return !!$ctrl.s.confirmar && $ctrl.s.nova !== $ctrl.s.confirmar; };
      $ctrl.enviar = function () {
        if ($ctrl.diferente() || !$ctrl.s.nova) return $q.when(false);
        return $q.when($ctrl.onSalvar({ dados: { atual: $ctrl.s.atual, nova: $ctrl.s.nova } })).then(function (ok) {
          if (ok !== false) { $ctrl.s = vazio(); if ($ctrl.f) $ctrl.f.$setPristine(); }
          return ok;
        });
      };
    },
    templateUrl: 'src/app/features/configuracoes/tz-senha-form.component.html'
  });
})();
