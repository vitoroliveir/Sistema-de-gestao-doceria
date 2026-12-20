(function () {
  'use strict';
  // Container de produtos e receitas (ficha técnica).
  angular.module('taiste.produtos').component('tzProdutosPage', {
    controller: function (Auth, Data, Db, Aviso, Util, ProdutosVm, Confirmacao) {
      var $ctrl = this, versao = -1;
      function falhou(e) { Aviso.dizer(Util.msgErro(e)); return false; }
      // Regra única para criar e editar: nome, preço ≥ 0 e rendimento ≥ 1 (vazio vale 1).
      function validar(d) {
        var rend = d.rend == null || d.rend === '' ? 1 : +d.rend;
        if (!String(d.nome || '').trim() || !isFinite(+d.preco) || d.preco === '' || d.preco == null || +d.preco < 0 || !isFinite(rend) || rend < 1) {
          Aviso.dizer('Confira o nome, o preço (zero ou mais) e as unidades por receita (1 ou mais).'); return null;
        }
        return { nome: String(d.nome).trim(), preco: +d.preco, rend: rend, observacao: String(d.observacao || '').trim() };
      }
      // Ingredientes informados ao cadastrar: linha totalmente em branco é ignorada; as demais precisam de ingrediente existente,
      // quantidade maior que zero e não podem repetir o ingrediente. Devolve a ficha ou null (com aviso).
      function montarFicha(linhas) {
        var ficha = [], vistos = {};
        for (var n = 0; n < (linhas || []).length; n++) {
          var l = linhas[n];
          if (!l.insumoId && !l.qtd) continue;
          if (!Data.temInsumo(l.insumoId) || !(+l.qtd > 0) || vistos[l.insumoId]) {
            Aviso.dizer('Confira os ingredientes: escolha o item, informe a quantidade e não repita o mesmo ingrediente.'); return null;
          }
          vistos[l.insumoId] = true; ficha.push({ insumoId: l.insumoId, qtd: +l.qtd });
        }
        return ficha;
      }
      function gravarFicha(produtoId, ficha) { return Db.set('produtos', produtoId, { ficha: ficha }).then(function () { return true; }).catch(falhou); }

      $ctrl.$onInit = function () { $ctrl.podeEditar = Auth.can('editar'); $ctrl.verCustos = Auth.can('custos'); };
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao; $ctrl.cards = ProdutosVm.cards(); $ctrl.opcoes = ProdutosVm.opcoes();
      };
      $ctrl.criar = function (d) {
        var dados = validar(d), ficha = dados && montarFicha(d.ficha);
        if (!ficha) return false;
        return Db.add('produtos', angular.extend(dados, { ficha: ficha })).then(function () { return true; }).catch(falhou);
      };
      $ctrl.atualizarProduto = function (id, dados) {
        var campos = validar(dados); if (!campos) return false;
        return Db.set('produtos', id, campos).then(function () { Aviso.dizer('Produto atualizado.'); return true; }).catch(falhou);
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
