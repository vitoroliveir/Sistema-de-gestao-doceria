(function () {
  'use strict';
  // Apresentação: lotes com saldo e o prazo até vencer (somente leitura; a data de validade não é editada aqui).
  // lotes: [{ id, insumoNome, un, qtdAtual, validade, prazo:{texto,estado}, fornecedor }]. Emite on-descartar({ lote }).
  angular.module('taiste.estoque').component('tzLotesTabela', {
    bindings: { lotes: '<', podeEditar: '<', onDescartar: '&' },
    templateUrl: 'src/app/features/estoque/tz-lotes-tabela.component.html'
  });
})();
