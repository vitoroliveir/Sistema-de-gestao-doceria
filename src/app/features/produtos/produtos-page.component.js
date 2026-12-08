(function () {
  'use strict';
  // Container de produtos e receitas (ficha técnica).
  angular.module('taiste.produtos').component('tzProdutosPage', {
    controller: function ($window, Auth, Data, Db, Aviso, Util, ProdutosVm) {
      var $ctrl = this, versao = -1;
      function falhou(e) { Aviso.dizer(Util.msgErro(e)); return false; }
      function gravarFicha(produtoId, ficha) { return Db.set('produtos', produtoId, { ficha: ficha }).then(function () { return true; }).catch(falhou); }

      $ctrl.$onInit = function () { $ctrl.podeEditar = Auth.can('editar'); $ctrl.verCustos = Auth.can('custos'); };
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao; $ctrl.cards = ProdutosVm.cards(); $ctrl.opcoes = ProdutosVm.opcoes();
      };
      $ctrl.criar = function (d) {
        return Db.add('produtos', { nome: d.nome, preco: +d.preco, rend: +d.rend || 1, observacao: (d.observacao || '').trim(), ficha: [] }).then(function () { return true; }).catch(falhou);
      };
      // Adiciona o ingrediente (ou troca a quantidade se ele já está na receita)
      $ctrl.adicionarIngrediente = function (produtoId, insumoId, qtd) {
        var ficha = (Data.produto(produtoId).ficha || []).filter(function (x) { return x.insumoId !== insumoId; }).concat([{ insumoId: insumoId, qtd: +qtd }]);
        return gravarFicha(produtoId, ficha);
      };
      $ctrl.removerIngrediente = function (produtoId, insumoId) {
        return gravarFicha(produtoId, (Data.produto(produtoId).ficha || []).filter(function (x) { return x.insumoId !== insumoId; }));
      };
      $ctrl.alterarQuantidade = function (produtoId, insumoId, qtd) {
        return gravarFicha(produtoId, (Data.produto(produtoId).ficha || []).map(function (x) { return x.insumoId === insumoId ? { insumoId: insumoId, qtd: +qtd } : x; }));
      };
      $ctrl.excluir = function (card) { return $window.confirm('Excluir ' + card.nome + '?') ? Db.del('produtos', card.id) : null; };
    },
    templateUrl: 'src/app/features/produtos/produtos-page.component.html'
  });
})();
