(function () {
  'use strict';
  // Apresentação: linhas = EncomendasVm.linhas(); status = mapa { chave: rótulo }.
  // Emite on-status({ id, status }) e on-excluir({ linha }).
  angular.module('taiste.encomendas').component('tzEncomendaLista', {
    bindings: { linhas: '<', status: '<', podeEditar: '<', onStatus: '&', onExcluir: '&', onComentario: '&', onMover: '&', onEditar: '&' },
    controller: function ($q) {
      var $ctrl = this;
      $ctrl.colunas = ['pedido', 'em_producao', 'pronta', 'entregue'];
      $ctrl.limiteEntregues = 5; $ctrl.limiteCanceladas = 5;
      $ctrl.mostrarEntregues = false; $ctrl.mostrarCanceladas = false;
      function instanteHistorico(pedido) { return (+pedido.canceladaEm || +pedido.finalizadoEm || +pedido.criadoEm || Date.parse(pedido.entrega || '') || 0); }
      function recente(a, b) { return instanteHistorico(b) - instanteHistorico(a) || String(b.id || '').localeCompare(String(a.id || '')); }
      $ctrl.$onChanges = function () { $ctrl.atualizar(); };
      $ctrl.atualizar = function () {
        var linhas = $ctrl.linhas || [];
        $ctrl.contagens = {};
        $ctrl.visiveis = {};
        $ctrl.colunas.forEach(function (k) {
          var lista = linhas.filter(function (l) { return l.status === k; });
          $ctrl.contagens[k] = lista.length;
          if (k === 'entregue') {
            lista.sort(recente);
            $ctrl.entreguesVisiveis = $ctrl.mostrarEntregues ? lista.slice(0, $ctrl.limiteEntregues) : [];
          } else $ctrl.visiveis[k] = lista;
        });
        $ctrl.canceladas = linhas.filter(function (l) { return l.status === 'cancelada'; }).sort(recente);
        $ctrl.canceladasVisiveis = $ctrl.mostrarCanceladas ? $ctrl.canceladas.slice(0, $ctrl.limiteCanceladas) : [];
      };
      $ctrl.alternarEntregues = function () { $ctrl.mostrarEntregues = !$ctrl.mostrarEntregues; $ctrl.atualizar(); };
      $ctrl.alternarCanceladas = function () { $ctrl.mostrarCanceladas = !$ctrl.mostrarCanceladas; $ctrl.atualizar(); };
      $ctrl.maisEntregues = function () { $ctrl.limiteEntregues += 5; $ctrl.atualizar(); };
      $ctrl.maisCanceladas = function () { $ctrl.limiteCanceladas += 5; $ctrl.atualizar(); };
      $ctrl.adicionarComentario = function (l) {
        var texto = l.novoComentario;
        return $q.when($ctrl.onComentario({ id: l.id, texto: texto })).then(function (ok) { if (ok !== false) l.novoComentario = ''; });
      };
    },
    templateUrl: 'src/app/features/encomendas/tz-encomenda-lista.component.html'
  });
})();
