(function () {
  'use strict';
  // Apresentação: um funcionário. Mostra um resumo dos acessos e, ao clicar em Editar, abre o formulário
  // (nome, função e permissões) numa CÓPIA: só emite on-salvar({ funcionario }) ao salvar. perms: [[chave, rótulo, explicação], ...]
  angular.module('taiste.equipe').component('tzFuncionarioCard', {
    bindings: { funcionario: '<', perms: '<', onSalvar: '&', onRemover: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.editando = false;
      $ctrl.$onChanges = function (mudancas) {
        if (!mudancas.funcionario && !mudancas.perms) return;
        $ctrl.edicao = angular.copy($ctrl.funcionario);
        // Rótulos das áreas liberadas (calculado aqui, uma vez, e não a cada ciclo da tela)
        $ctrl.acessos = ($ctrl.perms || []).filter(function (p) { return $ctrl.funcionario && $ctrl.funcionario.perms && $ctrl.funcionario.perms[p[0]]; })
          .map(function (p) { return p[1]; });
      };
      $ctrl.editar = function () { $ctrl.edicao = angular.copy($ctrl.funcionario); $ctrl.editando = true; };
      $ctrl.cancelar = function () { $ctrl.edicao = angular.copy($ctrl.funcionario); $ctrl.editando = false; };
      $ctrl.salvar = function () {
        if (!String(($ctrl.edicao && $ctrl.edicao.nome) || '').trim()) return $q.when(false);
        return $q.when($ctrl.onSalvar({ funcionario: angular.copy($ctrl.edicao) })).then(function (ok) {
          if (ok !== false) $ctrl.editando = false;   // se falhou, continua aberto para a pessoa tentar de novo
          return ok;
        });
      };
    },
    templateUrl: 'src/app/features/equipe/tz-funcionario-card.component.html'
  });
})();
