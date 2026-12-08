(function () {
  'use strict';
  // Mensagem curta exibida no topo da tela (some sozinha em 6 s).
  angular.module('taiste.core').factory('Aviso', function ($timeout) {
    var A = { msg: null, t: null };
    A.dizer = function (texto) {
      A.msg = texto;
      if (A.t) $timeout.cancel(A.t);
      A.t = $timeout(function () { A.msg = null; A.t = null; }, 6000);
    };
    return A;
  });
})();
