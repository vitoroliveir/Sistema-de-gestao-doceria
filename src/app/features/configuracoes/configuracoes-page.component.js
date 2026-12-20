(function () {
  'use strict';
  // Container das configurações da própria conta (qualquer pessoa logada): dados pessoais e senha.
  // Só nome e função são gravados em /usuarios/{uid}; a senha é trocada no Firebase Auth, depois de confirmar a atual.
  angular.module('taiste.configuracoes').component('tzConfiguracoesPage', {
    controller: function (Auth, Aviso, Util) {
      var $ctrl = this;
      $ctrl.auth = Auth;
      function falhou(erro) { Aviso.dizer(Util.msgErro(erro)); return false; }

      $ctrl.salvarPerfil = function (dados) {
        return Auth.atualizarPerfil(dados).then(function () { Aviso.dizer('Seus dados foram atualizados.'); return true; }).catch(falhou);
      };
      $ctrl.alterarSenha = function (dados) {
        return Auth.alterarSenha(dados.atual, dados.nova).then(function () { Aviso.dizer('Senha alterada com sucesso.'); return true; }).catch(falhou);
      };
    },
    templateUrl: 'src/app/features/configuracoes/configuracoes-page.component.html'
  });
})();
