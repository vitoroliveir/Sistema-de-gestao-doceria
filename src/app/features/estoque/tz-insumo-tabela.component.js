(function () {
  'use strict';
  // Apresentação: itens = view-models de EstoqueVm.insumos(). Emite on-minimo({ item }) e on-excluir({ item }).
  angular.module('taiste.estoque').component('tzInsumoTabela', {
    bindings: { itens: '<', podeEditar: '<', verCustos: '<', onMinimo: '&', onExcluir: '&' },
    templateUrl: 'src/app/features/estoque/tz-insumo-tabela.component.html'
  });
})();
