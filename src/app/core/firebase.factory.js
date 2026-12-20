(function () {
  'use strict';
  // Único ponto do app que toca o SDK global do Firebase. Nos testes, este serviço é substituído por um mock.
  angular.module('taiste.core').factory('Fb', function (FIREBASE_CONFIG) {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    return {
      auth: firebase.auth(),
      fs: firebase.firestore(),
      FV: firebase.firestore.FieldValue,
      // Credencial e-mail/senha: usada para confirmar a senha atual antes de trocá-la (reautenticação)
      credencial: function (email, senha) { return firebase.auth.EmailAuthProvider.credential(email, senha); },
      // Auth de um 2º app: permite à dona criar contas de funcionários sem sair da própria sessão
      secundario: function () {
        var a = firebase.apps.filter(function (x) { return x.name === 'sec'; })[0] || firebase.initializeApp(FIREBASE_CONFIG, 'sec');
        return a.auth();
      }
    };
  });
})();
