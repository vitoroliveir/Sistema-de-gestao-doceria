(function () {
  'use strict';
  // Sessão (Firebase Auth) + perfil em /usuarios/{uid}: { lojaId, papel: 'dono'|'func', perms }
  angular.module('taiste.auth').factory('Auth', function ($rootScope, $q, Fb) {
    var A = { user: null, perfil: null, loja: null, ready: false, registrando: false, erro: '' };

    function fim(u, d) {
      A.ready = true;
      if (u && d && d.exists) { A.user = u; A.perfil = d.data(); A.loja = A.perfil.lojaId; }
      else {
        if (u) { A.erro = 'Sua conta não está vinculada a nenhuma loja.'; Fb.auth.signOut(); }
        A.user = A.perfil = A.loja = null;
      }
      $rootScope.$broadcast('auth');
    }
    function carregar(u) { return $q.when(Fb.fs.collection('usuarios').doc(u.uid).get()).then(function (d) { fim(u, d); }); }

    A.init = function () {
      return Fb.auth.onAuthStateChanged(function (u) {
        if (A.registrando) return;
        if (u) carregar(u); else $q.when().then(function () { fim(null); });
      });
    };
    A.can = function (k) { return !!A.perfil && (A.perfil.papel === 'dono' || !!(A.perfil.perms && A.perfil.perms[k])); };
    A.login = function (email, senha) { A.erro = ''; return $q.when(Fb.auth.signInWithEmailAndPassword(email, senha)); };
    A.sair = function () { return $q.when(Fb.auth.signOut()); };

    // Primeiro acesso: cria usuário no Auth, a loja e o perfil de dona (num único batch)
    A.registrar = function (r) {
      A.erro = ''; A.registrando = true;
      return $q.when(Fb.auth.createUserWithEmailAndPassword(r.email, r.senha)).then(function (c) {
        var lojaId = Fb.fs.collection('lojas').doc().id, b = Fb.fs.batch();
        b.set(Fb.fs.collection('lojas').doc(lojaId), { nome: r.loja, donoUid: c.user.uid, criadoEm: Date.now() });
        b.set(Fb.fs.collection('usuarios').doc(c.user.uid), { nome: r.nome, email: r.email, lojaId: lojaId, papel: 'dono', perms: {} });
        return $q.when(b.commit()).then(function () { return carregar(c.user); });
      }).finally(function () { A.registrando = false; });
    };

    // A dona cria a conta de um funcionário (Auth no 2º app + perfil gravado com a sessão da dona)
    A.criarFunc = function (f) {
      var sec = Fb.secundario();
      return $q.when(sec.createUserWithEmailAndPassword(f.email, f.senha)).then(function (c) {
        return $q.when(sec.signOut()).then(function () {
          return Fb.fs.collection('usuarios').doc(c.user.uid).set({ nome: f.nome, email: f.email, cargo: f.cargo || '', lojaId: A.loja, papel: 'func', perms: f.perms });
        });
      });
    };
    return A;
  });
})();
