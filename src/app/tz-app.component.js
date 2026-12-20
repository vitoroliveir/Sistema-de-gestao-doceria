(function () {
  'use strict';
  // Componente raiz: cabeçalho + menu (por permissão) + aviso + área da rota atual.
  angular.module('taiste').component('tzApp', {
    controller: function ($location, $window, Auth, MENU, Data, Alertas, Aviso, $interval, $rootScope) {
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
      try { $ctrl.menuMin = $window.localStorage.getItem('taiste-menu') === 'min'; }
      catch (e) { $ctrl.menuMin = false; }
      function aplicarMenu() {
        var el = $window.document.documentElement;
        if ($ctrl.menuMin) el.setAttribute('data-menu', 'min'); else el.removeAttribute('data-menu');
      }
      aplicarMenu();
      // Menu em gaveta (hambúrguer) nas telas pequenas: abre, fecha ao navegar, ao tocar fora e com Esc.
      $ctrl.gavetaAberta = false;
      var rotaAnterior = $location.path();
      function aplicarGaveta() {
        var el = $window.document.documentElement;
        if ($ctrl.gavetaAberta) el.setAttribute('data-drawer', 'open'); else el.removeAttribute('data-drawer');
      }
      $ctrl.fecharGaveta = function () { $ctrl.gavetaAberta = false; aplicarGaveta(); };
      $ctrl.alternarGaveta = function () { $ctrl.gavetaAberta = !$ctrl.gavetaAberta; aplicarGaveta(); };
      function aoTeclar(ev) { if (ev.key === 'Escape' && $ctrl.gavetaAberta) $rootScope.$applyAsync($ctrl.fecharGaveta); }
      $window.document.addEventListener('keydown', aoTeclar);
      // Recalcula o menu só quando muda o conjunto de itens permitidos (evita novo array a cada digest)
      $ctrl.$doCheck = function () {
        var permitidos = MENU.filter(function (m) {
          return (!m.perm && !m.permAny) || (m.perm && Auth.can(m.perm)) || (m.permAny && m.permAny.some(function (p) { return Auth.can(p); }));
        });
        var s = permitidos.map(function (m) { return m.rota; }).join();
        if (s !== assinatura) { assinatura = s; $ctrl.itens = permitidos.map(function (m) { return { rota: m.rota, base: m.base || m.rota, rotulo: m.rotulo }; }); }
        var rota = $location.path();
        if (rota !== rotaAnterior) { rotaAnterior = rota; if ($ctrl.gavetaAberta) $ctrl.fecharGaveta(); }
        avisarEntregas();
      };
      var timer = $interval(avisarEntregas, 60000);
      $ctrl.$onDestroy = function () { $interval.cancel(timer); $window.document.removeEventListener('keydown', aoTeclar); };
      $ctrl.atual = function () { return $location.path(); };
      $ctrl.sair = function () { return Auth.sair(); };
      $ctrl.alternarMenu = function () {
        $ctrl.menuMin = !$ctrl.menuMin;
        aplicarMenu();
        try { $window.localStorage.setItem('taiste-menu', $ctrl.menuMin ? 'min' : 'max'); } catch (e) { /* preferência temporária */ }
      };
      $ctrl.alternarTema = function () {
        $ctrl.tema = $ctrl.tema === 'dark' ? 'light' : 'dark';
        aplicarTema();
        try { $window.localStorage.setItem('taiste-tema', $ctrl.tema); } catch (e) { /* preferência temporária */ }
      };
    },
    templateUrl: 'src/app/tz-app.component.html'
  });
})();
