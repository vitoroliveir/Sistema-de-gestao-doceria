(function () {
  'use strict';
  // Componente raiz: cabeçalho + menu (por permissão) + aviso + área da rota atual.
  angular.module('taiste').component('tzApp', {
    controller: function ($location, $window, Auth, MENU, Data, Alertas, Aviso, $interval) {
      var $ctrl = this, assinatura = '', lembretes = {};
      function avisarEntregas() {
        if (!Auth.user || !Auth.can('encomendas')) return;
        var novas = Alertas.entregasAmanha().filter(function (e) { var k = e.id + ':' + e.entrega.slice(0, 10); if (lembretes[k]) return false; lembretes[k] = true; return true; });
        if (novas.length) Aviso.dizer('Lembrete de entrega para amanhã: ' + novas.map(function (e) { return e.cliente; }).join(', ') + '.');
      }
      $ctrl.auth = Auth;
      $ctrl.anoAtual = new Date().getFullYear();
      try { $ctrl.tema = $window.localStorage.getItem('taiste-tema') === 'dark' ? 'dark' : 'light'; }
      catch (e) { $ctrl.tema = 'light'; }
      function aplicarTema() { $window.document.documentElement.setAttribute('data-theme', $ctrl.tema); }
      aplicarTema();
      // Recalcula o menu só quando muda o conjunto de itens permitidos (evita novo array a cada digest)
      $ctrl.$doCheck = function () {
        var permitidos = MENU.filter(function (m) {
          return (!m.perm && !m.permAny) || (m.perm && Auth.can(m.perm)) || (m.permAny && m.permAny.some(function (p) { return Auth.can(p); }));
        });
        var s = permitidos.map(function (m) { return m.rota; }).join();
        if (s !== assinatura) { assinatura = s; $ctrl.itens = permitidos.map(function (m) { return { rota: m.rota, rotulo: m.rotulo }; }); }
        avisarEntregas();
      };
      var timer = $interval(avisarEntregas, 60000);
      $ctrl.$onDestroy = function () { $interval.cancel(timer); };
      $ctrl.atual = function () { return $location.path(); };
      $ctrl.sair = function () { return Auth.sair(); };
      $ctrl.alternarTema = function () {
        $ctrl.tema = $ctrl.tema === 'dark' ? 'light' : 'dark';
        aplicarTema();
        try { $window.localStorage.setItem('taiste-tema', $ctrl.tema); } catch (e) { /* preferência temporária */ }
      };
    },
    templateUrl: 'src/app/tz-app.component.html'
  });
})();
