(function () {
  'use strict';
  angular.module('taiste.core').factory('Confirmacao', function ($q) {
    var resolver = null;
    var estado = { aberta: false, titulo: '', mensagem: '', acao: 'Confirmar', perigosa: false };
    function concluir(valor) {
      if (!resolver) return;
      var fechar = resolver; resolver = null; estado.aberta = false; fechar(valor);
    }
    return {
      estado: estado,
      perguntar: function (opcoes) {
        if (resolver) concluir(false);
        opcoes = opcoes || {};
        estado.titulo = opcoes.titulo || 'Confirmar ação';
        estado.mensagem = opcoes.mensagem || 'Deseja continuar?';
        estado.acao = opcoes.acao || 'Confirmar'; estado.perigosa = !!opcoes.perigosa; estado.aberta = true;
        return $q(function (resolve) { resolver = resolve; });
      },
      confirmar: function () { concluir(true); },
      cancelar: function () { concluir(false); }
    };
  });
})();
