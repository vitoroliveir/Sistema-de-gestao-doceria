(function () {
  'use strict';
  // Regras de navegação: devolve para onde redirecionar (ou null se a rota está liberada).
  angular.module('taiste.auth').factory('Guard', function (Auth) {
    return {
      destino: function (rota) {
        if (!rota || !Auth.ready) return null;
        if (!Auth.user && rota.originalPath !== '/login') return '/login';
        if (Auth.user && rota.originalPath === '/login') return '/';
        if (rota.perm && !Auth.can(rota.perm)) return '/';
        if (rota.permAny && !rota.permAny.some(function (p) { return Auth.can(p); })) return '/';
        return null;
      }
    };
  });
})();
