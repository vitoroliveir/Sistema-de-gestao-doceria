(function () {
  'use strict';
  // Container de encomendas: cria, muda status (com efeito no estoque) e exclui.
  angular.module('taiste.encomendas').component('tzEncomendasPage', {
    bindings: { quadro: '@' },
    controller: function ($location, $timeout, $window, Auth, Data, Db, Aviso, Util, STATUS, EncomendasVm, Producao, Confirmacao) {
      var $ctrl = this, versao = -1, edicaoDaRotaTratada = '';
      function falhou(e) { Aviso.dizer(Util.msgErro(e)); return false; }

      $ctrl.status = STATUS;
      $ctrl.$onInit = function () { $ctrl.podeEditar = Auth.can('editar'); };
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao; $ctrl.linhas = EncomendasVm.linhas(); $ctrl.produtos = EncomendasVm.produtos(); $ctrl.erroEncomendas = Data.erros.encomendas;
        var editarId = $location.search().editar;
        if (editarId && editarId !== edicaoDaRotaTratada) {
          var pedidoDaRota = Data.encomendas.filter(function (e) { return e.id === editarId; })[0];
          if (pedidoDaRota) { edicaoDaRotaTratada = editarId; abrirEdicao(pedidoDaRota); }
        }
      };
      function levarAteEdicao() {
        $timeout(function () {
          var ancora = $window.document.getElementById('form-encomenda-edicao');
          if (!ancora) return;
          if (ancora.scrollIntoView) ancora.scrollIntoView({ behavior: 'smooth', block: 'start' });
          var campo = ancora.querySelector('input[name="cliente"]'); if (campo && campo.focus) campo.focus({ preventScroll: true });
        }, 0);
      }
      function abrirEdicao(pedido) { $ctrl.pedidoEditando = angular.copy(pedido); levarAteEdicao(); }
      $ctrl.criar = function (d) {
        return Producao.criar(d).then(function (r) {
          Aviso.dizer('Encomenda salva.');
          return true;
        }).catch(falhou);
      };
      $ctrl.iniciarEdicao = function (linha) {
        var pedido = Data.encomendas.filter(function (e) { return e.id === linha.id; })[0];
        if (!pedido || pedido.status === 'entregue') return;
        if ($ctrl.quadro) { $location.path('/encomendas').search('editar', pedido.id); return; }
        abrirEdicao(pedido);
      };
      $ctrl.cancelarEdicao = function () { $ctrl.pedidoEditando = null; };
      $ctrl.salvarEdicao = function (d) {
        if (!$ctrl.pedidoEditando) return false;
        return Producao.editar($ctrl.pedidoEditando.id, d).then(function () { $ctrl.pedidoEditando = null; Aviso.dizer('Encomenda atualizada.'); return true; }).catch(falhou);
      };
      $ctrl.comentar = function (id, texto) {
        texto = (texto || '').trim(); if (!texto) return false;
        var e = Data.encomendas.filter(function (x) { return x.id === id; })[0];
        if (!e) return falhou({ message: 'Encomenda não encontrada. Atualize a página.' });
        var comentarios = (e.comentarios || []).concat([{ texto: texto, criadoEm: Date.now(), autor: Auth.perfil && Auth.perfil.nome || 'Equipe' }]);
        return Db.set('encomendas', id, { comentarios: comentarios }).then(function () { Aviso.dizer('Comentário salvo.'); return true; }).catch(falhou);
      };
      $ctrl.mudarStatus = function (linha, status) {
        var id = typeof linha === 'string' ? linha : linha.id;
        var cartao = typeof linha === 'string' ? $ctrl.linhas.filter(function (x) { return x.id === id; })[0] : linha;
        return Producao.mudarStatus(id, status).then(function (r) {
          if (r.falta.length) Aviso.dizer('Estoque insuficiente para: ' + r.falta.join(', ') + '.');
          else if (r.financeiroPendente) Aviso.dizer('Etapa atualizada. Para sincronizar a receita, publique as regras atualizadas do Firestore.');
        }).catch(function (e) { var salvo = Data.encomendas.filter(function (x) { return x.id === id; })[0]; if (salvo && cartao) cartao.status = salvo.status; return falhou(e); });
      };
      $ctrl.mudarStatusPorId = function (id, status) {
        var linha = ($ctrl.linhas || []).filter(function (x) { return x.id === id; })[0];
        if (linha) return $ctrl.mudarStatus(linha, status);
      };
      $ctrl.excluir = function (linha) {
        return Confirmacao.perguntar({ titulo: 'Cancelar encomenda', mensagem: 'O pedido de ' + (linha.cliente || 'este cliente') + ' será movido para Pedidos cancelados e continuará salvo no histórico.', acao: 'Cancelar pedido', perigosa: true }).then(function (ok) {
          if (!ok) return null;
          return Producao.excluir(linha.id).then(function () {
            if ($ctrl.pedidoEditando && $ctrl.pedidoEditando.id === linha.id) $ctrl.cancelarEdicao();
            Aviso.dizer('Pedido movido para cancelados.');
            return true;
          }).catch(falhou);
        });
      };
    },
      templateUrl: 'src/app/features/encomendas/encomendas-page.component.html'
  });
})();
