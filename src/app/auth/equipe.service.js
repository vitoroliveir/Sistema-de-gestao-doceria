(function () {
  'use strict';
  // Funcionários da loja da dona (perfis em /usuarios)
  angular.module('taiste.auth').factory('Equipe', function ($q, Fb, Auth) {
    var perfil = function (id) { return Fb.fs.collection('usuarios').doc(id); };
    return {
      observar: function (cb) {
        return Fb.fs.collection('usuarios').where('lojaId', '==', Auth.loja).onSnapshot(function (s) {
          cb(s.docs.map(function (d) { return angular.extend({ id: d.id }, d.data()); }).filter(function (x) { return x.papel === 'func'; }));
        });
      },
      atualizar: function (id, dados) { return $q.when(perfil(id).update(dados)); },
      remover: function (id) { return $q.when(perfil(id).delete()); }
    };
  });
})();
