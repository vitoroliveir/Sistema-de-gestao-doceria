(function () {
  'use strict';
  // Apresentação: novo produto, já com os ingredientes da receita (opcional).
  //   insumos: [{ id, rotulo, un, custo }]  ver-custos: mostra quanto cada ingrediente e a receita custam.
  // Emite on-salvar({ dados: { nome, preco, rend, observacao, ficha: [{ insumoId, qtd }] } }).
  angular.module('taiste.produtos').component('tzProdutoForm', {
    bindings: { insumos: '<', verCustos: '<', onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function vazio() { return { ficha: [] }; }
      $ctrl.p = vazio();
      $ctrl.adicionar = function () { $ctrl.p.ficha.push({}); };
      $ctrl.remover = function (indice) { $ctrl.p.ficha.splice(indice, 1); };
      // Custo de uma linha da receita = quantidade × custo médio atual do ingrediente (0 sem estoque)
      $ctrl.custoDe = function (linha) {
        var o = ($ctrl.insumos || []).filter(function (x) { return x.id === linha.insumoId; })[0];
        return o && linha.qtd > 0 ? linha.qtd * o.custo : 0;
      };
      $ctrl.total = function () { return $ctrl.p.ficha.reduce(function (soma, l) { return soma + $ctrl.custoDe(l); }, 0); };
      $ctrl.enviar = function () {
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.p) })).then(function (ok) {
          if (ok !== false) { $ctrl.p = vazio(); if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/produtos/tz-produto-form.component.html'
  });
})();
