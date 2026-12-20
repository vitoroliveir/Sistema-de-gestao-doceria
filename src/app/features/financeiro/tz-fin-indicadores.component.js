(function () {
  'use strict';
  // Apresentação: indicadores do período. Tudo chega pronto do container (Analise); aqui só se desenha.
  //   ind: { pedidos, ticketMedio, custoProdutos, margemBruta, taxaCartao, lucro }   (null se não pode ver pedidos)
  //   pagamentos: [{ nome, valor, pedidos, pct }]   produtos: [{ nome, qtd, receita, lucro }]   categorias: [{ nome, valor, pct }]
  //   verCustos: só quem tem a permissão "custos" vê custo, margem e lucro.
  angular.module('taiste.financeiro').component('tzFinIndicadores', {
    bindings: { ind: '<', pagamentos: '<', produtos: '<', categorias: '<', verCustos: '<' },
    templateUrl: 'src/app/features/financeiro/tz-fin-indicadores.component.html'
  });
})();
