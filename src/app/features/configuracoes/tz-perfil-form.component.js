(function () {
  'use strict';
  // Apresentação: dados da própria pessoa. Edita uma CÓPIA (nome e função) e só emite on-salvar({ dados: { nome, cargo } }) ao salvar.
  //   perfil: { nome, cargo, papel }   email: só leitura (o e-mail de login não muda por aqui)
  angular.module('taiste.configuracoes').component('tzPerfilForm', {
    bindings: { perfil: '<', email: '<', onSalvar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      function copiar() { var p = $ctrl.perfil || {}; $ctrl.d = { nome: p.nome || '', cargo: p.cargo || '' }; if ($ctrl.f) $ctrl.f.$setPristine(); }
      $ctrl.$onChanges = function (mudancas) { if (mudancas.perfil) copiar(); };
      $ctrl.descartar = copiar;
      $ctrl.dona = function () { return !!$ctrl.perfil && $ctrl.perfil.papel === 'dono'; };
      $ctrl.enviar = function () {
        if (!String($ctrl.d.nome || '').trim()) return $q.when(false);
        return $q.when($ctrl.onSalvar({ dados: angular.copy($ctrl.d) })).then(function (ok) { if (ok !== false && $ctrl.f) $ctrl.f.$setPristine(); return ok; });
      };
    },
    templateUrl: 'src/app/features/configuracoes/tz-perfil-form.component.html'
  });
})();
