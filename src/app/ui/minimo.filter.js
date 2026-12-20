(function () {
  'use strict';
  // {{ [valor, 100] | minimo }} → o menor número da lista (usado para limitar a largura de barras a 100%).
  angular.module('taiste.ui').filter('minimo', function () { return function (lista) { return Math.min.apply(null, lista); }; });
})();
