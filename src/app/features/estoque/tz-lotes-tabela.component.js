(function () {
  'use strict';
  // Apresentação: lotes com saldo. Emite on-validade({ lote }) ao sair do campo e on-descartar({ lote }).
  angular.module('taiste.estoque').component('tzLotesTabela', {
    bindings: { lotes: '<', podeEditar: '<', onValidade: '&', onDescartar: '&' },
    templateUrl: 'src/app/features/estoque/tz-lotes-tabela.component.html'
  });
})();
