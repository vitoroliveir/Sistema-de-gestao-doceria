(function () {
  'use strict';
  // Apresentação: nova encomenda. produtos: [{ id, nome, preco }].
  // Emite on-salvar({ dados: { cliente, tel, entrega:'aaaa-mm-ddThh:mm', sinal, forma, itens } }).
  angular.module('taiste.encomendas').component('tzEncomendaForm', {
    bindings: { produtos: '<', onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function zera() { $ctrl.e = { forma: 'pix', itens: [], sinal: 0 }; $ctrl.it = { qtd: 1 }; $ctrl.semItens = false; }
      zera();
      $ctrl.nomeDe = function (id) { var p = ($ctrl.produtos || []).filter(function (x) { return x.id === id; })[0]; return p ? p.nome : ''; };
      $ctrl.total = function () {
        return $ctrl.e.itens.reduce(function (a, i) {
          var p = ($ctrl.produtos || []).filter(function (x) { return x.id === i.prodId; })[0];
          return a + i.qtd * (p ? p.preco : 0);
        }, 0);
      };
      $ctrl.addItem = function () {
        var produto = ($ctrl.produtos || []).filter(function (p) { return p.id === $ctrl.it.prodId; })[0];
        if (produto && +$ctrl.it.qtd > 0) {
          var existente = $ctrl.e.itens.filter(function (i) { return i.prodId === produto.id; })[0];
          if (existente) existente.qtd += +$ctrl.it.qtd;
          else $ctrl.e.itens.push({ prodId: produto.id, qtd: +$ctrl.it.qtd });
          $ctrl.it = { qtd: 1 }; $ctrl.semItens = false;
        }
      };
      $ctrl.removerItem = function (i) { $ctrl.e.itens.splice(i, 1); };
      $ctrl.enviar = function () {
        var e = $ctrl.e;
        // Se o produto ainda estiver selecionado, inclui esse item também ao salvar.
        if ($ctrl.it.prodId && +$ctrl.it.qtd > 0) $ctrl.addItem();
        if (!e.itens.length) { $ctrl.semItens = true; return null; }
        var dados = { cliente: e.cliente, tel: e.tel || '', entrega: e.data + 'T' + e.hora, sinal: +e.sinal || 0, forma: e.forma,
          observacoes: (e.observacoes || '').trim(), comentarioInicial: (e.comentarioInicial || '').trim(),
          itens: angular.copy(e.itens) };
        return $q.when($ctrl.onSalvar({ dados: dados })).then(function (ok) {
          if (ok !== false) { zera(); if ($ctrl.f) $ctrl.f.$setPristine(); }
        });
      };
    },
    templateUrl: 'src/app/features/encomendas/tz-encomenda-form.component.html'
  });
})();
