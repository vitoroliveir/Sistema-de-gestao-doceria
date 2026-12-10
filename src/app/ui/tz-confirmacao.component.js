(function () {
  'use strict';
  angular.module('taiste.ui').component('tzConfirmacao', {
    controller: function ($document, Confirmacao) {
      this.confirmacao = Confirmacao;
      function teclado(evento) { if (evento.key === 'Escape' && Confirmacao.estado.aberta) Confirmacao.cancelar(); }
      $document.on('keydown', teclado);
      this.$onDestroy = function () { $document.off('keydown', teclado); };
    },
    templateUrl: 'src/app/ui/tz-confirmacao.component.html'
  });
})();
