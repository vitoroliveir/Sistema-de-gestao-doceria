(function () {
  'use strict';
  // Container de produtos e receitas (ficha técnica).
  angular.module('taiste.produtos').component('tzProdutosPage', {
    controller: function (Auth, Data, Db, Aviso, Util, ProdutosVm, Confirmacao) {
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
      $ctrl.atualizarProduto = function (id, dados) {
        if (!String(dados.nome || '').trim() || !isFinite(+dados.preco) || +dados.preco < 0 || !(+dados.rend > 0)) return false;
        return Db.set('produtos', id, { nome: String(dados.nome).trim(), preco: +dados.preco, rend: +dados.rend, observacao: String(dados.observacao || '').trim() }).then(function () { Aviso.dizer('Produto atualizado.'); return true; }).catch(falhou);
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
      $ctrl.excluir = function (card) { return Confirmacao.perguntar({ titulo: 'Excluir produto', mensagem: 'Excluir ' + card.nome + '? Os pedidos já registrados manterão os dados salvos.', acao: 'Excluir produto', perigosa: true }).then(function (ok) { return ok ? Db.del('produtos', card.id) : null; }).catch(falhou); };
    },
    templateUrl: 'src/app/features/produtos/produtos-page.component.html'
  });
})();
