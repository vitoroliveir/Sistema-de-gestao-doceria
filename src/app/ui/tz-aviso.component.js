(function () {
  'use strict';
  // Mostra a mensagem corrente do serviço Aviso (some sozinha).
  angular.module('taiste.ui').component('tzAviso', {
    controller: function (Aviso) { this.aviso = Aviso; },
    templateUrl: 'src/app/ui/tz-aviso.component.html'
  });
})();
