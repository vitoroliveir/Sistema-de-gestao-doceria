// Firebase em memória (Auth + Firestore) para testar sem internet nem emulador.
// Suporta: collection/doc/add/where/onSnapshot, get/set(merge)/update/delete, batch e FieldValue.increment.
function criarFirebase() {
  const dados = {};          // caminho do documento -> objeto
  const ouvintes = [];
  let seq = 0;
  const clone = o => JSON.parse(JSON.stringify(o));
  const increment = n => ({ __inc: n });
  const arrayUnion = (...v) => ({ __union: v });
  const aplica = (atual, novo, merge) => {
    const r = merge ? Object.assign({}, atual) : {};
    Object.keys(novo).forEach(k => {
      const v = novo[k];
      r[k] = v && v.__inc !== undefined ? ((atual && atual[k]) || 0) + v.__inc
        : v && v.__union ? ((atual && atual[k]) || []).concat(v.__union) : v;
    });
    return r;
  };
  const notifica = () => ouvintes.slice().forEach(f => f());
  // Simula o "permission-denied" das regras do Firestore: escritas em caminhos bloqueados são recusadas.
  const bloqueios = [];
  const negado = p => bloqueios.some(re => re.test(p));
  const recusa = () => Promise.reject({ code: 'permission-denied', message: 'Missing or insufficient permissions.' });
  // Registro de TODA escrita (para conferir, depois, se as regras do Firestore a liberariam): { metodo, caminho, antes, depois, banco }.
  // "banco" é o estado do banco antes do lote (é o que get()/exists() veem nas regras).
  const escritas = []; let fotoDoLote = null;
  const registrar = (metodo, p, antes, depois) => escritas.push({ metodo, caminho: p, antes: antes === undefined ? null : clone(antes), depois: depois == null ? null : clone(depois), banco: fotoDoLote || clone(dados) });
  const filhos = cp => Object.keys(dados).filter(p => p.startsWith(cp + '/') && p.slice(cp.length + 1).indexOf('/') < 0);
  const snap = p => ({ id: p.split('/').pop(), exists: p in dados, data: () => clone(dados[p]) });

  function doc(p) {
    return {
      id: p.split('/').pop(), path: p,
      get: () => Promise.resolve(snap(p)),
      set: (o, op) => {
        if (negado(p)) return recusa();
        const novo = aplica(dados[p], clone(o), op && op.merge);
        registrar(p in dados ? 'update' : 'create', p, dados[p], novo);
        dados[p] = novo; notifica(); return Promise.resolve();
      },
      update: o => {
        if (negado(p)) return recusa();
        if (!(p in dados)) return Promise.reject({ code: 'not-found' });
        const novo = aplica(dados[p], clone(o), true); registrar('update', p, dados[p], novo);
        dados[p] = novo; notifica(); return Promise.resolve();
      },
      delete: () => { if (negado(p)) return recusa(); registrar('delete', p, dados[p], null); delete dados[p]; notifica(); return Promise.resolve(); },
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
        set: (r, o, op) => ops.push({ r, f: () => r.set(o, op) }), update: (r, o) => ops.push({ r, f: () => r.update(o) }), delete: r => ops.push({ r, f: () => r.delete() }),
        // Como no Firestore, o lote é atômico: se qualquer escrita for negada, nenhuma é aplicada.
        commit: () => {
          if (ops.some(x => negado(x.r.path))) return recusa();
          fotoDoLote = clone(dados);                                   // as regras de cada escrita do lote veem o banco de antes do lote
          const inicio = escritas.length, feitos = ops.map(x => x.f()); fotoDoLote = null;
          const depois = clone(dados); escritas.slice(inicio).forEach(e => { e.bancoDepois = depois; });   // getAfter() vê o banco depois do lote
          return Promise.all(feitos).then(() => undefined);
        }
      };
    }
  };

  // ----- Auth -----
  const contas = {}; let atual = null; const cbs = [];
  // Métodos do usuário logado (como o SDK): confirmar a senha atual e trocá-la
  const comMetodos = u => {
    Object.defineProperty(u, 'reauthenticateWithCredential', { enumerable: false, writable: true, configurable: true, value: c => (contas[u.email] && contas[u.email].senha === c.senha ? Promise.resolve() : Promise.reject({ code: 'auth/invalid-credential' })) });
    Object.defineProperty(u, 'updatePassword', { enumerable: false, writable: true, configurable: true, value: s => (s.length < 6 ? Promise.reject({ code: 'auth/weak-password' }) : (contas[u.email].senha = s, Promise.resolve())) });
    return u;
  };
  const novaConta = (e, s) => {
    if (contas[e]) return Promise.reject({ code: 'auth/email-already-in-use' });
    if (s.length < 6) return Promise.reject({ code: 'auth/weak-password' });
    contas[e] = { uid: 'u' + (++seq), senha: s };
    const uid = contas[e].uid;
    const user = { uid, email: e, delete: () => { delete contas[e]; if (atual && atual.uid === uid) { atual = null; cbs.forEach(f => f(null)); } return Promise.resolve(); } };
    return Promise.resolve({ user: comMetodos(user) });
  };
  const auth = {
    get currentUser() { return atual; },
    onAuthStateChanged: cb => { cbs.push(cb); Promise.resolve().then(() => cb(atual)); return () => {}; },
    signInWithEmailAndPassword: (e, s) => {
      const c = contas[e];
      if (!c || c.senha !== s) return Promise.reject({ code: 'auth/invalid-credential' });
      atual = comMetodos({ uid: c.uid, email: e }); cbs.forEach(f => f(atual)); return Promise.resolve({ user: atual });
    },
    createUserWithEmailAndPassword: (e, s) => novaConta(e, s).then(r => { atual = r.user; cbs.forEach(f => f(atual)); return r; }),
    signOut: () => { atual = null; cbs.forEach(f => f(null)); return Promise.resolve(); }
  };
  const secundario = () => ({ createUserWithEmailAndPassword: novaConta, signOut: () => Promise.resolve() });

  return {
    Fb: { auth, fs, FV: { increment, arrayUnion }, secundario, credencial: (email, senha) => ({ email, senha }) },
    dados, escritas,
    usuarioLogado: () => atual,
    contaExiste: email => !!contas[email],
    proibir: re => { bloqueios.push(re); },
    // atalhos para montar cenários
    conta: (email, senha, uid) => { contas[email] = { uid, senha }; },
    perfil: (uid, p) => { dados['usuarios/' + uid] = p; },
    semear: (caminho, obj) => { dados[caminho] = obj; notifica(); }
  };
}
module.exports = { criarFirebase };
