(function () {
  'use strict';
  // Apresentação: estimativa de imposto do mês e configurações fiscais.
  //   imp: resultado de Analise.impostos();  config: { regime, taxaCartao, inicioAtividade };  regimes: opções do seletor
  // Emite on-salvar({ cfg }) com as configurações editadas (só a dona vê o formulário).
  angular.module('taiste.financeiro').component('tzFinImpostos', {
    bindings: { imp: '<', config: '<', regimes: '<', podeConfigurar: '<', onSalvar: '&' },
    controller: function () {
      var $ctrl = this;
      // O formulário trabalha numa cópia: só vale quando a dona clica em salvar.
      $ctrl.$onChanges = function (c) { if (c.config && $ctrl.config) $ctrl.form = angular.copy($ctrl.config); };
      $ctrl.salvar = function () { return $ctrl.onSalvar({ cfg: $ctrl.form }); };
      $ctrl.nomeRegime = function () {
        var r = ($ctrl.regimes || []).filter(function (x) { return x.chave === ($ctrl.imp && $ctrl.imp.regime); })[0];
        return r ? r.nome : '';
      };
    },
    templateUrl: 'src/app/features/financeiro/tz-fin-impostos.component.html'
  });
})();
