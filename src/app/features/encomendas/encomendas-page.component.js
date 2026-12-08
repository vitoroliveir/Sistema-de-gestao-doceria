(function () {
  'use strict';
  // Container de encomendas: cria, muda status (com efeito no estoque) e exclui.
  angular.module('taiste.encomendas').component('tzEncomendasPage', {
    bindings: { quadro: '@' },
    controller: function ($window, Auth, Data, Db, Aviso, Util, STATUS, EncomendasVm, Producao) {
      var $ctrl = this, versao = -1;
      function falhou(e) { Aviso.dizer(Util.msgErro(e)); return false; }

      $ctrl.status = STATUS;
      $ctrl.$onInit = function () { $ctrl.podeEditar = Auth.can('editar'); };
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao; $ctrl.linhas = EncomendasVm.linhas(); $ctrl.produtos = EncomendasVm.produtos(); $ctrl.erroEncomendas = Data.erros.encomendas;
      };
      $ctrl.criar = function (d) {
        return Producao.criar(d).then(function (r) {
          Aviso.dizer('Pedido salvo. Os ingredientes serão baixados quando a produção começar. Código: ' + r.id);
          return true;
        }).catch(falhou);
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
      $ctrl.excluir = function (linha) { return $window.confirm('Excluir esta encomenda?') ? Producao.excluir(linha.id) : null; };
    },
      templateUrl: 'src/app/features/encomendas/encomendas-page.component.html'
  });
})();
