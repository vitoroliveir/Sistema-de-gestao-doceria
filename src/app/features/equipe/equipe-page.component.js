(function () {
  'use strict';
  // Container da equipe (só a dona): cria funcionários, ajusta permissões e remove.
  angular.module('taiste.equipe').component('tzEquipePage', {
    controller: function ($scope, Auth, Equipe, Aviso, Util, PERMS, Confirmacao) {
      var $ctrl = this;
      $ctrl.perms = PERMS; $ctrl.lista = [];
      var parar = Equipe.observar(function (l) { $scope.$applyAsync(function () { $ctrl.lista = l; }); });
      $ctrl.$onDestroy = parar;

      $ctrl.criar = function (d) {
        return Auth.criarFunc(d).then(function () { Aviso.dizer('Funcionário criado.'); return true; })
          .catch(function (e) { Aviso.dizer(Util.msgErro(e)); return false; });
      };
      $ctrl.salvar = function (u) {
        return Equipe.atualizar(u.id, { perms: u.perms, cargo: u.cargo || '' }).then(function () { Aviso.dizer('Permissões salvas.'); });
      };
      $ctrl.remover = function (u) {
        return Confirmacao.perguntar({ titulo: 'Remover funcionário', mensagem: 'Remover ' + u.nome + '? Ele perderá o acesso à loja.', acao: 'Remover funcionário', perigosa: true }).then(function (ok) { return ok ? Equipe.remover(u.id) : null; });
      };
    },
    templateUrl: 'src/app/features/equipe/equipe-page.component.html'
  });
})();
