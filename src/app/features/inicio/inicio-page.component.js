(function () {
  'use strict';
  // Container: monta os alertas (só do que o perfil pode ver) e repassa aos componentes de apresentação.
  angular.module('taiste.inicio').component('tzInicioPage', {
    controller: function ($scope, Auth, Data, Alertas, Util) {
      var $ctrl = this;
      $ctrl.$onInit = function () {
        $ctrl.verEstoque = Auth.can('estoque'); $ctrl.verEncomendas = Auth.can('encomendas');
        $ctrl.verProdutos = Auth.can('produtos'); $ctrl.verFinanceiro = Auth.can('financeiro') || Auth.can('custos');
        var hora = new Date().getHours(); $ctrl.saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
        $ctrl.nome = Auth.perfil && Auth.perfil.nome ? Auth.perfil.nome.split(' ')[0] : '';
        $ctrl.hoje = new Date();
      };
      function atualizarResumo() {
        $ctrl.vencendo = Alertas.vencendo(14); $ctrl.acabando = Alertas.acabando(); $ctrl.proximas = Alertas.proximasEncomendas(8); $ctrl.entregasAmanha = Alertas.entregasAmanha();
        $ctrl.erroEncomendas = Data.erros.encomendas || '';
        var hoje = Util.hoje(), pedidosAbertos = Data.encomendas.filter(function (e) { return e.status !== 'entregue' && e.status !== 'cancelada'; });
        $ctrl.resumo = {
          pedidosAbertos: pedidosAbertos.length,
          emProducao: pedidosAbertos.filter(function (e) { return e.status === 'em_producao'; }).length,
          prontos: pedidosAbertos.filter(function (e) { return e.status === 'pronta'; }).length,
          entregasHoje: pedidosAbertos.filter(function (e) { return (e.entrega || '').slice(0, 10) === hoje; }).length,
          estoqueBaixo: $ctrl.acabando.length,
          vencendo: $ctrl.vencendo.length,
          produtos: Data.produtos.length
        };
      }
      $scope.$watch(function () { return Data.versao; }, atualizarResumo);
    },
    templateUrl: 'src/app/features/inicio/inicio-page.component.html'
  });
})();
