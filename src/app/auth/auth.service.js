(function () {
  'use strict';
  // Sessão (Firebase Auth) + perfil em /usuarios/{uid}: { lojaId, papel: 'dono'|'func', perms }
  angular.module('taiste.auth').factory('Auth', function ($rootScope, $q, Fb, Util) {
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

    // O cadastro de novas lojas só funciona quando existe o documento cadastro/aberto (ver firestore.rules).
    // Qualquer pessoa pode consultar isso: a tela de login usa para esconder o "Criar minha loja".
    A.cadastroAberto = function () {
      return $q.when(Fb.fs.collection('cadastro').doc('aberto').get()).then(function (d) { return !!d.exists; }, function () { return false; });
    };

    // Primeiro acesso: cria usuário no Auth, a loja e o perfil de dona (num único batch)
    A.registrar = function (r) {
      var erroSenha = Util.erroDeSenha(r.senha);
      if (erroSenha) return $q.reject({ message: erroSenha });
      A.erro = ''; A.registrando = true;
      // Confere ANTES de criar a conta de login, para não deixar contas soltas quando o cadastro está fechado
      return A.cadastroAberto().then(function (aberto) {
        return aberto ? Fb.auth.createUserWithEmailAndPassword(r.email, r.senha) : $q.reject({ message: 'O cadastro de novas lojas está fechado. Peça para a dona da loja criar o seu acesso.' });
      }).then(function (c) {
        var lojaId = Fb.fs.collection('lojas').doc().id, b = Fb.fs.batch();
        b.set(Fb.fs.collection('lojas').doc(lojaId), { nome: r.loja, donoUid: c.user.uid, criadoEm: Date.now() });
        b.set(Fb.fs.collection('usuarios').doc(c.user.uid), { nome: r.nome, email: r.email, lojaId: lojaId, papel: 'dono', perms: {} });
        return $q.when(b.commit()).then(function () { return carregar(c.user); }, function (erro) {
          // Sem a loja gravada a conta ficaria órfã e o e-mail "em uso": desfaz para o cadastro poder ser repetido.
          return $q.when(c.user.delete()).catch(angular.noop).then(function () { return $q.reject(erro); });
        });
      }).finally(function () { A.registrando = false; });
    };

    // Configurações da própria conta: a pessoa altera só o NOME e a FUNÇÃO (papel, loja, e-mail e permissões o banco recusa).
    // Atualiza também o perfil em memória, para o nome aparecer na hora no cabeçalho.
    A.atualizarPerfil = function (d) {
      var nome = String((d && d.nome) || '').trim(), cargo = String((d && d.cargo) || '').trim();
      if (!A.user) return $q.reject({ message: 'Entre no sistema para alterar seus dados.' });
      if (!nome) return $q.reject({ message: 'Informe o seu nome.' });
      if (nome.length > 120 || cargo.length > 60) return $q.reject({ message: 'Nome (até 120 letras) ou função (até 60 letras) grande demais.' });
      return $q.when(Fb.fs.collection('usuarios').doc(A.user.uid).update({ nome: nome, cargo: cargo })).then(function () {
        A.perfil = angular.extend({}, A.perfil, { nome: nome, cargo: cargo });
        return A.perfil;
      });
    };

    // Troca a senha de quem está logado. Confirma a senha atual (reautenticação) e aplica a mesma política das contas novas (RN-45).
    A.alterarSenha = function (atual, nova) {
      var u = Fb.auth.currentUser, erroSenha = Util.erroDeSenha(nova);
      if (!u) return $q.reject({ message: 'Entre no sistema para trocar a senha.' });
      if (!atual) return $q.reject({ message: 'Informe a senha atual.' });
      if (erroSenha) return $q.reject({ message: erroSenha });
      if (nova === atual) return $q.reject({ message: 'A nova senha precisa ser diferente da atual.' });
      return $q.when(u.reauthenticateWithCredential(Fb.credencial(u.email, atual)))
        .catch(function (erro) {
          var errada = erro && (erro.code === 'auth/invalid-credential' || erro.code === 'auth/wrong-password');
          return $q.reject(errada ? { code: 'senha-atual-incorreta', message: 'A senha atual está incorreta.' } : erro);
        })
        .then(function () { return $q.when(u.updatePassword(nova)); });
    };

    // A dona cria a conta de um funcionário (Auth no 2º app + perfil gravado com a sessão da dona)
    A.criarFunc = function (f) {
      var erroSenha = Util.erroDeSenha(f.senha);
      if (erroSenha) return $q.reject({ message: erroSenha });
      var sec = Fb.secundario();
      return $q.when(sec.createUserWithEmailAndPassword(f.email, f.senha)).then(function (c) {
        var perfil = { nome: f.nome, email: f.email, cargo: f.cargo || '', lojaId: A.loja, papel: 'func', perms: f.perms };
        return $q.when(Fb.fs.collection('usuarios').doc(c.user.uid).set(perfil))
          // Perfil recusado: apaga a conta recém-criada, senão o e-mail ficaria preso numa conta sem loja.
          .catch(function (erro) { return $q.when(c.user.delete()).catch(angular.noop).then(function () { return $q.reject(erro); }); })
          .finally(function () { return $q.when(sec.signOut()).catch(angular.noop); });
      });
    };
    return A;
  });
})();
