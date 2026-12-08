// Firebase em memória (Auth + Firestore) para testar sem internet nem emulador.
// Suporta: collection/doc/add/where/onSnapshot, get/set(merge)/update/delete, batch e FieldValue.increment.
function criarFirebase() {
  const dados = {};          // caminho do documento -> objeto
  const ouvintes = [];
  let seq = 0;
  const clone = o => JSON.parse(JSON.stringify(o));
  const increment = n => ({ __inc: n });
  const aplica = (atual, novo, merge) => {
    const r = merge ? Object.assign({}, atual) : {};
    Object.keys(novo).forEach(k => {
      const v = novo[k];
      r[k] = v && v.__inc !== undefined ? ((atual && atual[k]) || 0) + v.__inc : v;
    });
    return r;
  };
  const notifica = () => ouvintes.slice().forEach(f => f());
  const filhos = cp => Object.keys(dados).filter(p => p.startsWith(cp + '/') && p.slice(cp.length + 1).indexOf('/') < 0);
  const snap = p => ({ id: p.split('/').pop(), exists: p in dados, data: () => clone(dados[p]) });

  function doc(p) {
    return {
      id: p.split('/').pop(), path: p,
      get: () => Promise.resolve(snap(p)),
      set: (o, op) => { dados[p] = aplica(dados[p], clone(o), op && op.merge); notifica(); return Promise.resolve(); },
      update: o => {
        if (!(p in dados)) return Promise.reject({ code: 'not-found' });
        dados[p] = aplica(dados[p], clone(o), true); notifica(); return Promise.resolve();
      },
      delete: () => { delete dados[p]; notifica(); return Promise.resolve(); },
      collection: n => col(p + '/' + n)
    };
  }
  function col(cp, filtro) {
    const q = {
      doc: id => doc(cp + '/' + (id || 'auto' + (++seq))),
      add: o => { const d = q.doc(); return d.set(o).then(() => d); },
      where: (campo, op, v) => col(cp, x => x[campo] === v),
      onSnapshot: ok => {
        const run = () => ok({ docs: filhos(cp).map(snap).filter(d => !filtro || filtro(d.data())) });
        ouvintes.push(run); run();
        return () => { const i = ouvintes.indexOf(run); if (i >= 0) ouvintes.splice(i, 1); };
      }
    };
    return q;
  }
  const fs = {
    collection: n => col(n),
    batch: () => {
      const ops = [];
      return {
        set: (r, o, op) => ops.push(() => r.set(o, op)), update: (r, o) => ops.push(() => r.update(o)), delete: r => ops.push(() => r.delete()),
        commit: () => Promise.all(ops.map(f => f())).then(() => undefined)
      };
    }
  };

  // ----- Auth -----
  const contas = {}; let atual = null; const cbs = [];
  const novaConta = (e, s) => {
    if (contas[e]) return Promise.reject({ code: 'auth/email-already-in-use' });
    if (s.length < 6) return Promise.reject({ code: 'auth/weak-password' });
    contas[e] = { uid: 'u' + (++seq), senha: s };
    return Promise.resolve({ user: { uid: contas[e].uid, email: e } });
  };
  const auth = {
    onAuthStateChanged: cb => { cbs.push(cb); Promise.resolve().then(() => cb(atual)); return () => {}; },
    signInWithEmailAndPassword: (e, s) => {
      const c = contas[e];
      if (!c || c.senha !== s) return Promise.reject({ code: 'auth/invalid-credential' });
      atual = { uid: c.uid, email: e }; cbs.forEach(f => f(atual)); return Promise.resolve({ user: atual });
    },
    createUserWithEmailAndPassword: (e, s) => novaConta(e, s).then(r => { atual = r.user; cbs.forEach(f => f(atual)); return r; }),
    signOut: () => { atual = null; cbs.forEach(f => f(null)); return Promise.resolve(); }
  };
  const secundario = () => ({ createUserWithEmailAndPassword: novaConta, signOut: () => Promise.resolve() });

  return {
    Fb: { auth, fs, FV: { increment }, secundario },
    dados,
    usuarioLogado: () => atual,
    // atalhos para montar cenários
    conta: (email, senha, uid) => { contas[email] = { uid, senha }; },
    perfil: (uid, p) => { dados['usuarios/' + uid] = p; },
    semear: (caminho, obj) => { dados[caminho] = obj; notifica(); }
  };
}
module.exports = { criarFirebase };
