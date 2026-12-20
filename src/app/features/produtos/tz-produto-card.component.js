(function () {
  'use strict';
  // Apresentação: um produto com receita. vm vem de ProdutosVm.cards(); insumos: [{ id, rotulo }].
  // Mostra o essencial (preço, rendimento, custo e margem); o resto fica atrás do botão Saiba mais.
  // Emite: on-adicionar({insumoId,qtd}), on-remover({insumoId}), on-quantidade({insumoId,qtd}), on-excluir().
  angular.module('taiste.produtos').component('tzProdutoCard', {
    bindings: { vm: '<', insumos: '<', podeEditar: '<', verCustos: '<', onAdicionar: '&', onRemover: '&', onQuantidade: '&', onExcluir: '&', onEditar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.novo = {};
      $ctrl.editando = false;
      $ctrl.aberto = false;   // "Saiba mais": observação, ingredientes e quanto cada um custa na receita
      $ctrl.iniciarEdicao = function () { $ctrl.edicao = { nome: $ctrl.vm.nome, preco: $ctrl.vm.preco, rend: $ctrl.vm.rend, observacao: $ctrl.vm.observacao }; $ctrl.editando = true; };
      $ctrl.salvarEdicao = function () { return $q.when($ctrl.onEditar({ dados: angular.copy($ctrl.edicao) })).then(function (ok) { if (ok !== false) $ctrl.editando = false; }); };
      $ctrl.adicionar = function () {
        if (!$ctrl.novo.insumoId || !($ctrl.novo.qtd > 0)) return null;
        return $q.when($ctrl.onAdicionar({ insumoId: $ctrl.novo.insumoId, qtd: +$ctrl.novo.qtd })).then(function (ok) { if (ok !== false) $ctrl.novo = {}; });
      };
      $ctrl.alterar = function (f) { if (f.qtd > 0) return $ctrl.onQuantidade({ insumoId: f.insumoId, qtd: +f.qtd }); };
      $ctrl.remover = function (f) { return $ctrl.onRemover({ insumoId: f.insumoId }); };
    },
    templateUrl: 'src/app/features/produtos/tz-produto-card.component.html'
  });
})();
