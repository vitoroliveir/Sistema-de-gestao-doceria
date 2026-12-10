(function () {
  'use strict';
  angular.module('taiste.ui')
    .filter('dataBr', function () { return function (v) { return v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—'; }; })
    .filter('dataHoraBr', function () {
      return function (v) { return v ? String(v).slice(0, 10).split('-').reverse().join('/') + ' ' + String(v).slice(11, 16) : '—'; };
    })
    .filter('horaLancamento', function () {
      return function (v) {
        if (typeof v === 'number' && isFinite(v)) {
          var d = new Date(v);
          return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
        }
        if (typeof v === 'string' && v.indexOf('T') !== -1) return v.slice(11, 16) || '—';
        return '—';
      };
    });
})();
