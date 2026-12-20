(function () {
  'use strict';
  // <input br-time ng-model="x">: máscara de hora hh:mm (24 h). O modelo guarda o texto "hh:mm"; hora inválida marca o campo como inválido.
  angular.module('taiste.ui').directive('brTime', function () {
    var FORMATO = /^([01]\d|2[0-3]):[0-5]\d$/;
    function mascara(valor) {
      var digitos = String(valor || '').replace(/\D/g, '').slice(0, 4);
      return digitos.length > 2 ? digitos.slice(0, 2) + ':' + digitos.slice(2) : digitos;
    }
    return {
      restrict: 'A', require: 'ngModel',
      link: function (scope, element, attrs, ngModel) {
        ngModel.$parsers.unshift(function (valor) {
          var formatado = mascara(valor);
          if (formatado !== valor) { ngModel.$viewValue = formatado; ngModel.$render(); }
          return formatado;
        });
        ngModel.$formatters.push(function (valor) { return mascara(valor); });
        ngModel.$validators.brTime = function (model, view) { return !view || FORMATO.test(mascara(view)); };
      }
    };
  });
})();
