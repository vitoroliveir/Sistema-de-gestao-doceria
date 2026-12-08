(function () {
  'use strict';
  angular.module('taiste.core').factory('Util', function ($filter) {
    var ERROS = {
      'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.',
      'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/email-already-in-use': 'Este e-mail já está em uso.',
      'auth/weak-password': 'A senha precisa de ao menos 6 caracteres.', 'permission-denied': 'Você não tem permissão para isso.'
    };
    function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    return {
      iso: iso,
      hoje: function () { return iso(new Date()); },
      daquiADias: function (n) { return iso(new Date(Date.now() + n * 864e5)); },
      numero: function (n) { return $filter('number')(+n || 0, 2); },
      msgErro: function (e) { return (e && ERROS[e.code]) || (e && e.message) || 'Erro inesperado.'; }
    };
  });
})();
