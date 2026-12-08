(function () {
  'use strict';
  // Acesso ao Firestore em lojas/{lojaId}/{coleção}. Retorna promises do $q (disparam o digest).
  angular.module('taiste.data').factory('Db', function ($q, Fb, Auth) {
    function col(n) { return Fb.fs.collection('lojas').doc(Auth.loja).collection(n); }
    return {
      watch: function (n, cb, erro) {
        return col(n).onSnapshot(function (s) {
          cb(s.docs.map(function (d) { return angular.extend({ id: d.id }, d.data()); }));
        }, function (e) { console.error(n, e.message); if (erro) erro(e); });
      },
      add: function (n, o) { return $q.when(col(n).add(o)); },
      set: function (n, id, o) { return $q.when(col(n).doc(id).set(o, { merge: true })); },
      del: function (n, id) { return $q.when(col(n).doc(id).delete()); },
      batch: function (f) {
        var b = Fb.fs.batch();
        f(b, function (n, id) { return id ? col(n).doc(id) : col(n).doc(); });
        return $q.when(b.commit());
      }
    };
  });
})();
