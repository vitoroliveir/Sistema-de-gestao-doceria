(function () {
  'use strict';
  // Apresentação: dinheiro ainda a receber.
  //   dados: { fiado:[{ id, cliente, valor, data, dias }], totalFiado, abertos:[{ id, cliente, entrega, saldo }], totalAbertos }
  // Emite on-receber({ item }) quando alguém marca um fiado como recebido.
  angular.module('taiste.financeiro').component('tzFinReceber', {
    bindings: { dados: '<', podeReceber: '<', onReceber: '&' },
    templateUrl: 'src/app/features/financeiro/tz-fin-receber.component.html'
  });
})();
