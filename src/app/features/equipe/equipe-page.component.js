(function () {
  'use strict';
  // Container da equipe (só a dona): cadastra funcionários, edita (nome, função e permissões) e remove.
  angular.module('taiste.equipe').component('tzEquipePage', {
    controller: function ($scope, Auth, Equipe, Aviso, Util, PERMS, Confirmacao) {
      var $ctrl = this;
      $ctrl.perms = PERMS; $ctrl.lista = []; $ctrl.mostrarForm = false;
      var parar = Equipe.observar(function (l) { $scope.$applyAsync(function () { $ctrl.lista = l; }); });
      $ctrl.$onDestroy = parar;

      function falhou(erro) { Aviso.dizer(Util.msgErro(erro)); return false; }

      $ctrl.alternarForm = function () { $ctrl.mostrarForm = !$ctrl.mostrarForm; };

      // Cria a conta de login + o perfil. Se der certo, fecha o formulário.
      $ctrl.criar = function (d) {
        return Auth.criarFunc(d).then(function () { Aviso.dizer('Funcionário criado.'); $ctrl.mostrarForm = false; return true; }).catch(falhou);
      };
      // Só nome, função e permissões podem mudar (e-mail e senha não; o servidor também recusa qualquer outro campo).
      $ctrl.salvar = function (u) {
        var nome = String(u.nome || '').trim();
        if (!nome) { Aviso.dizer('Informe o nome do funcionário.'); return false; }
        return Equipe.atualizar(u.id, { nome: nome, perms: u.perms, cargo: String(u.cargo || '').trim() })
          .then(function () { Aviso.dizer('Dados de ' + nome + ' atualizados.'); return true; }).catch(falhou);
      };
      $ctrl.remover = function (u) {
        return Confirmacao.perguntar({ titulo: 'Remover funcionário', mensagem: 'Remover ' + u.nome + '? Ele perderá o acesso à loja.', acao: 'Remover funcionário', perigosa: true })
          .then(function (ok) { return ok ? Equipe.remover(u.id) : null; });
      };
    },
    templateUrl: 'src/app/features/equipe/equipe-page.component.html'
  });
})();
