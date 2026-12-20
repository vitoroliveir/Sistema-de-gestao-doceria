(function () {
  'use strict';
  // Apresentação: formulário de entrada/cadastro. Emite on-enviar({dados}) e on-alternar().
  angular.module('taiste.login').component('tzLoginForm', {
    bindings: { modo: '<', erro: '<', ocupado: '<', cadastroAberto: '<', onEnviar: '&', onAlternar: '&' },
    controller: function () {
      var $ctrl = this;
      $ctrl.u = {};
      $ctrl.enviar = function () { return $ctrl.onEnviar({ dados: angular.copy($ctrl.u) }); };
    },
    templateUrl: 'src/app/features/login/tz-login-form.component.html'
  });
})();
