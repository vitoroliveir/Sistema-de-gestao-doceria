(function () {
  'use strict';
  angular.module('taiste').run(function ($rootScope, $location, $route, $window, $timeout, Auth, Data, Guard) {
    $rootScope.$on('$routeChangeSuccess', function () {
      // Troca de seção sempre começa no topo, evitando herdar o scroll da tela anterior.
      $timeout(function () { if ($window && $window.scrollTo) $window.scrollTo(0, 0); }, 0);
    });
    $rootScope.$on('$routeChangeStart', function (ev, proxima) {
      var destino = Guard.destino(proxima && proxima.$$route);
      if (destino) $location.path(destino);
    });
    // Login/logout: (re)assina os dados permitidos e leva para a tela certa
    $rootScope.$on('auth', function () {
      if (Auth.user) Data.start(); else Data.clear();
      $location.path(Auth.user ? '/' : '/login');
      $route.reload();
    });
    Auth.init();
  });
})();
