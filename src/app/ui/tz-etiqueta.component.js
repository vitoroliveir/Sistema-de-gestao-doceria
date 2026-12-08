(function () {
  'use strict';
  // <tz-etiqueta tipo="alerta">texto</tz-etiqueta> — pílula de status (tipo: padrao | alerta)
  angular.module('taiste.ui').component('tzEtiqueta', {
    transclude: true,
    bindings: { tipo: '@' },
    templateUrl: 'src/app/ui/tz-etiqueta.component.html'
  });
})();
