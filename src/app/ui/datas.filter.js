(function () {
  'use strict';
  // Filtros de data para as telas. Toda a lógica está em Util (uma única fonte da verdade):
  //   {{ x | dataBr }}      → 13/12/2026
  //   {{ x | dataHoraBr }}  → 13/12/2026 15:30
  angular.module('taiste.ui')
    .filter('dataBr', function (Util) { return Util.dataBr; })
    .filter('dataHoraBr', function (Util) { return Util.dataHoraBr; })
    // Hora de um lançamento: aceita milissegundos (Date.now()) ou texto "aaaa-mm-ddThh:mm".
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
