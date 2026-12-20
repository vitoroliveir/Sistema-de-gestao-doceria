(function () {
  'use strict';
  // {{ 0.5667 | percent:1 }} → "56,7%"  (o AngularJS não traz filtro de porcentagem; usa o formato numérico brasileiro)
  angular.module('taiste.ui').filter('percent', function ($filter) {
    return function (valor, casas) {
      var n = +valor;
      return isFinite(n) ? $filter('number')(n * 100, casas || 0) + '%' : '—';
    };
  });
})();
