(function () {
  'use strict';
  // Apresentação: itens = view-models de EstoqueVm.insumos().
  angular.module('taiste.estoque').component('tzInsumoTabela', {
    bindings: { itens: '<', podeEditar: '<', verCustos: '<', onMinimo: '&', onExcluir: '&', onEditar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.iniciarEdicao = function (i) { i.edicao = angular.copy(i); i.editando = true; };
      $ctrl.cancelarEdicao = function (i) { i.editando = false; delete i.edicao; };
      $ctrl.salvarEdicao = function (i) { return $q.when($ctrl.onEditar({ item: i, dados: angular.copy(i.edicao) })).then(function (ok) { if (ok !== false) $ctrl.cancelarEdicao(i); }); };
    },
    templateUrl: 'src/app/features/estoque/tz-insumo-tabela.component.html'
  });
})();
