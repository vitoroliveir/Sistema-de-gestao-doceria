(function () {
  'use strict';
  // <tz-cartao titulo="Texto">conteúdo</tz-cartao> — bloco branco com título opcional
  angular.module('taiste.ui').component('tzCartao', {
    transclude: true,
    bindings: { titulo: '@' },
    templateUrl: 'src/app/ui/tz-cartao.component.html'
  });
})();
