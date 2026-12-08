(function () {
  'use strict';
  angular.module('taiste.ui')
    .filter('dataBr', function () { return function (v) { return v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—'; }; })
    .filter('dataHoraBr', function () {
      return function (v) { return v ? String(v).slice(0, 10).split('-').reverse().join('/') + ' ' + String(v).slice(11, 16) : '—'; };
    });
})();
