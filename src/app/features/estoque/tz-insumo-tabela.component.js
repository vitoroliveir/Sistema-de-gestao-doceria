(function () {
  'use strict';
  // Apresentação: itens = view-models de EstoqueVm.insumos() (cada um com seus lotes).
  // Editar = dados do item. Ajustar estoque = corrigir cada lote (quantidade, validade e valor pago): emite on-ajustar-lote({ lote, dados }).
  angular.module('taiste.estoque').component('tzInsumoTabela', {
    bindings: { itens: '<', podeEditar: '<', verCustos: '<', onMinimo: '&', onExcluir: '&', onEditar: '&', onAjustarLote: '&' },
    controller: function ($q) {
      var $ctrl = this;
      // O estado do painel de lotes fica aqui (por id), e não nos itens, porque a lista é refeita a cada atualização do banco.
      $ctrl.ajustando = {};   // idDoItem → painel aberto
      $ctrl.edicoes = {};     // idDoLote → { qtdAtual, validade, valor } (cópia editável)
      function copiarLotes(item) {
        item.lotes.forEach(function (l) { $ctrl.edicoes[l.id] = $ctrl.edicoes[l.id] || { qtdAtual: l.qtdAtual, validade: l.validade, valor: l.valor }; });
      }
      $ctrl.$onChanges = function () { ($ctrl.itens || []).forEach(function (i) { if ($ctrl.ajustando[i.id]) copiarLotes(i); }); };
      $ctrl.alternarAjuste = function (item) {
        $ctrl.ajustando[item.id] = !$ctrl.ajustando[item.id];
        if ($ctrl.ajustando[item.id]) copiarLotes(item);
        else item.lotes.forEach(function (l) { delete $ctrl.edicoes[l.id]; });   // fechar descarta o que não foi salvo
      };
      $ctrl.salvarLote = function (lote) { return $q.when($ctrl.onAjustarLote({ lote: lote, dados: angular.copy($ctrl.edicoes[lote.id]) })); };

      $ctrl.iniciarEdicao = function (i) { i.edicao = angular.copy(i); i.editando = true; };
      $ctrl.cancelarEdicao = function (i) { i.editando = false; delete i.edicao; };
      $ctrl.salvarEdicao = function (i) { return $q.when($ctrl.onEditar({ item: i, dados: angular.copy(i.edicao) })).then(function (ok) { if (ok !== false) $ctrl.cancelarEdicao(i); }); };
    },
    templateUrl: 'src/app/features/estoque/tz-insumo-tabela.component.html'
  });
})();
