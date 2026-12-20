(function () {
  'use strict';
  // Container: decide entre entrar e criar a loja, chama o Auth e traduz os erros.
  angular.module('taiste.login').component('tzLoginPage', {
    controller: function (Auth, Util) {
      var $ctrl = this;
      $ctrl.auth = Auth; $ctrl.modo = 'entrar'; $ctrl.erro = ''; $ctrl.ocupado = false; $ctrl.cadastroAberto = false;
      // O link "Criar minha loja" só aparece quando a dona liberou o cadastro (documento cadastro/aberto)
      $ctrl.$onInit = function () { Auth.cadastroAberto().then(function (aberto) { $ctrl.cadastroAberto = aberto; }); };
      $ctrl.alternar = function () { $ctrl.modo = $ctrl.modo === 'novo' ? 'entrar' : 'novo'; };
      $ctrl.enviar = function (u) {
        $ctrl.erro = ''; $ctrl.ocupado = true;
        var p = $ctrl.modo === 'novo' ? Auth.registrar(u) : Auth.login(u.email, u.senha);
        return p.catch(function (e) { $ctrl.erro = Util.msgErro(e); }).finally(function () { $ctrl.ocupado = false; });
      };
    },
    templateUrl: 'src/app/features/login/login-page.component.html'
  });
})();
