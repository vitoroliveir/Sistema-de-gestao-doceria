// Avaliador de firestore.rules em JavaScript, para testar as regras SEM o emulador (que precisa baixar um .jar da internet).
// Cobre o subconjunto da linguagem usado neste projeto: match aninhado, function/let/return, allow por método,
// && || ! == != < <= > >= + - * / % in is ?:, listas/mapas/conjuntos, hasOnly/hasAll/hasAny, diff().affectedKeys(),
// get/exists/getAfter, matches, size, keys, get(chave, padrão).
// Semântica de erro igual à do Firestore: acessar campo inexistente é ERRO; erro em && / || só vale se o outro lado não decidir;
// uma regra só libera se o resultado final for exatamente `true`.
const ERR = { erro: true };
const ehErro = v => v === ERR;
class Conjunto { constructor(itens) { this.s = new Set(itens); } }
class DiffMapa { constructor(a, b) { this.a = a; this.b = b; } }

const igual = (a, b) => {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => k in b && igual(a[k], b[k]));
};
const temChave = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ehMapa = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Conjunto) && !(v instanceof DiffMapa);

// ---------------- Tokens ----------------
function tokenizar(src) {
  const t = []; let i = 0; const n = src.length;
  const terminaOperando = () => { const u = t[t.length - 1]; return u && ['id', 'num', 'str', 'path', ')', ']'].includes(u.t); };
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith('//', i)) { while (i < n && src[i] !== '\n') i++; continue; }
    if (/[A-Za-z_]/.test(c)) { let j = i; while (j < n && /\w/.test(src[j])) j++; t.push({ t: 'id', v: src.slice(i, j) }); i = j; continue; }
    if (/\d/.test(c)) { let j = i; while (j < n && /[\d.]/.test(src[j])) j++; t.push({ t: 'num', v: parseFloat(src.slice(i, j)) }); i = j; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1, s = '';
      while (j < n && src[j] !== c) { if (src[j] === '\\') { j++; } s += src[j]; j++; }
      t.push({ t: 'str', v: s }); i = j + 1; continue;
    }
    if (c === '/' && !terminaOperando()) {                    // caminho: /databases/$(db)/documents/usuarios/$(request.auth.uid)
      let j = i, prof = 0;
      while (j < n) {
        const ch = src[j];
        if (ch === '$' && src[j + 1] === '(') { prof++; j += 2; continue; }
        if (prof > 0 && ch === '(') prof++;
        if (ch === ')') { if (prof === 0) break; prof--; }
        else if (prof === 0 && /[\s,;\]]/.test(ch)) break;
        j++;
      }
      t.push({ t: 'path', v: src.slice(i, j) }); i = j; continue;
    }
    const dois = src.slice(i, i + 2);
    if (['&&', '||', '==', '!=', '<=', '>='].includes(dois)) { t.push({ t: dois }); i += 2; continue; }
    t.push({ t: c }); i++;
  }
  return t;
}

// ---------------- Parser (precedência: ?: < || < && < relacionais < + - < * / % < unários < pós-fixos) ----------------
function parseExpr(src) {
  const toks = tokenizar(src); let p = 0;
  const olha = () => toks[p], come = () => toks[p++];
  const espera = x => { const k = come(); if (!k || k.t !== x) throw new Error('esperava "' + x + '" em: ' + src); return k; };
  const ehId = v => olha() && olha().t === 'id' && olha().v === v;
  function ternario() {
    const c = ou();
    if (olha() && olha().t === '?') { come(); const a = ternario(); espera(':'); const b = ternario(); return { k: 'cond', c, a, b }; }
    return c;
  }
  function ou() { let l = e(); while (olha() && olha().t === '||') { come(); l = { k: 'or', l, r: e() }; } return l; }
  function e() { let l = rel(); while (olha() && olha().t === '&&') { come(); l = { k: 'and', l, r: rel() }; } return l; }
  function rel() {
    let l = soma();
    for (;;) {
      const k = olha();
      if (k && ['==', '!=', '<', '<=', '>', '>='].includes(k.t)) { come(); l = { k: 'bin', op: k.t, l, r: soma() }; }
      else if (ehId('in')) { come(); l = { k: 'in', l, r: soma() }; }
      else if (ehId('is')) { come(); l = { k: 'is', e: l, tipo: come().v }; }
      else return l;
    }
  }
  function soma() { let l = mult(); while (olha() && (olha().t === '+' || olha().t === '-')) { const op = come().t; l = { k: 'bin', op, l, r: mult() }; } return l; }
  function mult() { let l = unario(); while (olha() && ['*', '/', '%'].includes(olha().t)) { const op = come().t; l = { k: 'bin', op, l, r: unario() }; } return l; }
  function unario() {
    if (olha() && olha().t === '!') { come(); return { k: 'not', e: unario() }; }
    if (olha() && olha().t === '-') { come(); return { k: 'neg', e: unario() }; }
    return posfixo();
  }
  function args() { const a = []; espera('('); while (olha().t !== ')') { a.push(ternario()); if (olha().t === ',') come(); } espera(')'); return a; }
  function posfixo() {
    let x = primario();
    for (;;) {
      const k = olha();
      if (k && k.t === '.') { come(); const nome = come().v; x = olha() && olha().t === '(' ? { k: 'mcall', o: x, nome, args: args() } : { k: 'mem', o: x, nome }; }
      else if (k && k.t === '[') { come(); const i = ternario(); espera(']'); x = { k: 'idx', o: x, i }; }
      else return x;
    }
  }
  function primario() {
    const k = come();
    if (!k) throw new Error('expressão incompleta: ' + src);
    if (k.t === 'num') return { k: 'lit', v: k.v };
    if (k.t === 'str') return { k: 'lit', v: k.v };
    if (k.t === 'path') return { k: 'path', v: k.v };
    if (k.t === '(') { const x = ternario(); espera(')'); return x; }
    if (k.t === '[') { const itens = []; while (olha().t !== ']') { itens.push(ternario()); if (olha().t === ',') come(); } espera(']'); return { k: 'list', itens }; }
    if (k.t === 'id') {
      if (k.v === 'true') return { k: 'lit', v: true };
      if (k.v === 'false') return { k: 'lit', v: false };
      if (k.v === 'null') return { k: 'lit', v: null };
      if (olha() && olha().t === '(') return { k: 'fcall', nome: k.v, args: args() };
      return { k: 'var', nome: k.v };
    }
    throw new Error('token inesperado "' + k.t + '" em: ' + src);
  }
  const r = ternario();
  if (p < toks.length) throw new Error('sobrou "' + toks[p].t + '" em: ' + src);
  return r;
}

// ---------------- Avaliação ----------------
function ev(no, env) {
  const ctx = env.ctx;
  switch (no.k) {
    case 'lit': return no.v;
    case 'var': return temChave(env.vars, no.nome) ? env.vars[no.nome] : ERR;
    case 'list': { const r = no.itens.map(x => ev(x, env)); return r.some(ehErro) ? ERR : r; }
    case 'path': return interpolar(no.v, env);
    case 'cond': { const c = ev(no.c, env); return ehErro(c) || typeof c !== 'boolean' ? ERR : ev(c ? no.a : no.b, env); }
    case 'and': { const a = ev(no.l, env); if (a === false) return false; const b = ev(no.r, env); if (b === false) return false; return a === true && b === true ? true : ERR; }
    case 'or': { const a = ev(no.l, env); if (a === true) return true; const b = ev(no.r, env); if (b === true) return true; return a === false && b === false ? false : ERR; }
    case 'not': { const a = ev(no.e, env); return typeof a === 'boolean' ? !a : ERR; }
    case 'neg': { const a = ev(no.e, env); return typeof a === 'number' ? -a : ERR; }
    case 'is': return tipoDe(ev(no.e, env), no.tipo);
    case 'in': {
      const a = ev(no.l, env), b = ev(no.r, env);
      if (ehErro(a) || ehErro(b)) return ERR;
      if (Array.isArray(b)) return b.some(x => igual(x, a));
      if (b instanceof Conjunto) return [...b.s].some(x => igual(x, a));
      if (ehMapa(b)) return typeof a === 'string' && temChave(b, a);
      return ERR;
    }
    case 'bin': {
      const a = ev(no.l, env), b = ev(no.r, env);
      if (ehErro(a) || ehErro(b)) return ERR;
      if (no.op === '==') return igual(a, b);
      if (no.op === '!=') return !igual(a, b);
      if (no.op === '+') return typeof a === 'number' && typeof b === 'number' ? a + b : typeof a === 'string' && typeof b === 'string' ? a + b : Array.isArray(a) && Array.isArray(b) ? a.concat(b) : ERR;
      if (typeof a === 'number' && typeof b === 'number') {
        return { '<': a < b, '<=': a <= b, '>': a > b, '>=': a >= b, '-': a - b, '*': a * b, '/': b === 0 ? ERR : a / b, '%': b === 0 ? ERR : a % b }[no.op];
      }
      if (typeof a === 'string' && typeof b === 'string' && ['<', '<=', '>', '>='].includes(no.op)) return { '<': a < b, '<=': a <= b, '>': a > b, '>=': a >= b }[no.op];
      return ERR;
    }
    case 'mem': { const o = ev(no.o, env); return ehMapa(o) && temChave(o, no.nome) ? o[no.nome] : ERR; }
    case 'idx': {
      const o = ev(no.o, env), i = ev(no.i, env);
      if (ehErro(o) || ehErro(i)) return ERR;
      if (ehMapa(o)) return typeof i === 'string' && temChave(o, i) ? o[i] : ERR;
      if (Array.isArray(o)) return Number.isInteger(i) && i >= 0 && i < o.length ? o[i] : ERR;
      return ERR;
    }
    case 'mcall': return metodo(ev(no.o, env), no.nome, no.args.map(x => ev(x, env)));
    case 'fcall': {
      const a = no.args.map(x => ev(x, env));
      if (a.some(ehErro)) return ERR;
      if (['get', 'exists', 'getAfter'].includes(no.nome)) return acessoBanco(no.nome, a[0], ctx);
      const f = ctx.funcoes[no.nome];
      if (!f) throw new Error('função desconhecida nas regras: ' + no.nome);
      const vars = { request: env.vars.request, resource: env.vars.resource, db: env.vars.db };
      f.params.forEach((nome, i) => { vars[nome] = a[i]; });
      const local = { ctx, vars };
      for (const s of f.corpo) {
        const v = ev(s.expr, local);
        if (s.ret) return v;
        vars[s.nome] = v;
      }
      return ERR;
    }
    default: throw new Error('nó desconhecido ' + no.k);
  }
}
function tipoDe(v, tipo) {
  if (ehErro(v)) return ERR;
  switch (tipo) {
    case 'string': return typeof v === 'string';
    case 'number': return typeof v === 'number';
    case 'int': return Number.isInteger(v);
    case 'float': return typeof v === 'number' && !Number.isInteger(v);
    case 'bool': return typeof v === 'boolean';
    case 'list': return Array.isArray(v);
    case 'map': return ehMapa(v);
    case 'null': return v === null;
    default: throw new Error('tipo desconhecido em "is": ' + tipo);
  }
}
function interpolar(texto, env) {
  let saida = '', i = 0;
  while (i < texto.length) {
    if (texto[i] === '$' && texto[i + 1] === '(') {
      let j = i + 2, prof = 1;
      while (j < texto.length && prof > 0) { if (texto[j] === '(') prof++; if (texto[j] === ')') prof--; j++; }
      const v = ev(parseExpr(texto.slice(i + 2, j - 1)), env);
      if (ehErro(v)) return ERR;
      saida += String(v); i = j;
    } else saida += texto[i++];
  }
  return saida;
}
function acessoBanco(nome, caminho, ctx) {
  const m = /^\/databases\/[^/]+\/documents\/(.+)$/.exec(caminho);
  if (!m) return ERR;
  const base = nome === 'getAfter' && ctx.bancoDepois ? ctx.bancoDepois : ctx.banco;
  const existe = temChave(base, m[1]);
  if (nome === 'exists') return existe;
  return existe ? { data: JSON.parse(JSON.stringify(base[m[1]])), id: m[1].split('/').pop() } : ERR;
}
function metodo(o, nome, a) {
  if (ehErro(o) || a.some(ehErro)) return ERR;
  const lista = o instanceof Conjunto ? [...o.s] : Array.isArray(o) ? o : null;
  if (lista) {
    const dentro = x => lista.some(y => igual(x, y));
    if (nome === 'size') return lista.length;
    if (nome === 'hasOnly') return lista.every(x => (a[0] instanceof Conjunto ? [...a[0].s] : a[0]).some(y => igual(x, y)));
    if (nome === 'hasAll') return (a[0] instanceof Conjunto ? [...a[0].s] : a[0]).every(dentro);
    if (nome === 'hasAny') return (a[0] instanceof Conjunto ? [...a[0].s] : a[0]).some(dentro);
    if (nome === 'hasOne') return lista.length === 1;
    if (nome === 'toSet') return new Conjunto(lista);
  }
  if (typeof o === 'string') {
    if (nome === 'size') return o.length;
    if (nome === 'matches') return new RegExp('^(?:' + a[0] + ')$').test(o);
    if (nome === 'lower') return o.toLowerCase();
    if (nome === 'upper') return o.toUpperCase();
  }
  if (o instanceof DiffMapa) {
    const chaves = [...new Set([...Object.keys(o.a), ...Object.keys(o.b)])];
    if (nome === 'affectedKeys') return new Conjunto(chaves.filter(k => !(temChave(o.a, k) && temChave(o.b, k) && igual(o.a[k], o.b[k]))));
    if (nome === 'addedKeys') return new Conjunto(chaves.filter(k => temChave(o.a, k) && !temChave(o.b, k)));
    if (nome === 'removedKeys') return new Conjunto(chaves.filter(k => !temChave(o.a, k) && temChave(o.b, k)));
    if (nome === 'changedKeys') return new Conjunto(chaves.filter(k => temChave(o.a, k) && temChave(o.b, k) && !igual(o.a[k], o.b[k])));
  }
  if (ehMapa(o)) {
    if (nome === 'size') return Object.keys(o).length;
    if (nome === 'keys') return new Conjunto(Object.keys(o));
    if (nome === 'values') return Object.values(o);
    if (nome === 'get') return temChave(o, a[0]) ? o[a[0]] : (a.length > 1 ? a[1] : ERR);
    if (nome === 'diff') return ehMapa(a[0]) ? new DiffMapa(o, a[0]) : ERR;
  }
  throw new Error('método não suportado pelo avaliador: ' + nome + ' em ' + typeof o);
}

// ---------------- Estrutura do arquivo (service / match / function / allow) ----------------
function fechaBloco(src, i) {                          // i aponta para o '{' que abre; devolve o índice do '}' correspondente
  let prof = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === "'" || c === '"') { j++; while (src[j] !== c) { if (src[j] === '\\') j++; j++; } continue; }
    if (src.startsWith('//', j)) { while (j < src.length && src[j] !== '\n') j++; continue; }
    if (c === '{') prof++;
    if (c === '}') { prof--; if (prof === 0) return j; }
  }
  throw new Error('bloco sem fechamento');
}
function ateOPontoEVirgula(src, i) {                   // fim do statement: ';' fora de strings
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === "'" || c === '"') { j++; while (src[j] !== c) { if (src[j] === '\\') j++; j++; } continue; }
    if (src.startsWith('//', j)) { while (j < src.length && src[j] !== '\n') j++; continue; }
    if (c === ';') return j;
  }
  throw new Error('statement sem ";"');
}
function lerItens(src, pai, ctx) {
  let i = 0;
  while (i < src.length) {
    const resto = src.slice(i);
    let m;
    if (/^\s+/.test(resto)) { i += /^\s+/.exec(resto)[0].length; continue; }
    if (resto.startsWith('//')) { i += resto.indexOf('\n') < 0 ? resto.length : resto.indexOf('\n'); continue; }
    if ((m = /^match\s+(\/[^\s{]*(?:\{[^}]*\}[^\s{]*)*)\s*\{/.exec(resto))) {
      const ini = i + m[0].length - 1, fim = fechaBloco(src, ini);
      const bloco = { segmentos: pai.segmentos.concat(m[1].split('/').filter(Boolean)), allows: [] };
      ctx.blocos.push(bloco); lerItens(src.slice(ini + 1, fim), bloco, ctx); i = fim + 1; continue;
    }
    if ((m = /^function\s+(\w+)\s*\(([^)]*)\)\s*\{/.exec(resto))) {
      const ini = i + m[0].length - 1, fim = fechaBloco(src, ini), corpo = [], texto = src.slice(ini + 1, fim);
      let k = 0;
      while (k < texto.length) {
        if (/^\s/.test(texto[k])) { k++; continue; }
        if (texto.startsWith('//', k)) { while (k < texto.length && texto[k] !== '\n') k++; continue; }
        const fimStmt = ateOPontoEVirgula(texto, k), s = texto.slice(k, fimStmt);
        const l = /^let\s+(\w+)\s*=\s*([\s\S]*)$/.exec(s), r = /^return\s+([\s\S]*)$/.exec(s);
        corpo.push(l ? { nome: l[1], expr: parseExpr(l[2]) } : { ret: true, expr: parseExpr(r[1]) });
        k = fimStmt + 1;
      }
      ctx.funcoes[m[1]] = { params: m[2].split(',').map(s => s.trim()).filter(Boolean), corpo };
      i = fim + 1; continue;
    }
    if ((m = /^allow\s+([\w,\s]+?)\s*:\s*if\s+/.exec(resto))) {
      const ini = i + m[0].length, fim = ateOPontoEVirgula(src, ini);
      pai.allows.push({ ops: m[1].split(',').map(s => s.trim()), expr: parseExpr(src.slice(ini, fim)), texto: src.slice(ini, fim).replace(/\s+/g, ' ').slice(0, 90) });
      i = fim + 1; continue;
    }
    if (/^service\s+[\w.]+\s*\{/.test(resto)) {
      const ini = i + resto.indexOf('{'), fim = fechaBloco(src, ini); lerItens(src.slice(ini + 1, fim), pai, ctx); i = fim + 1; continue;
    }
    if (/^rules_version\s*=\s*'[^']*'\s*;/.test(resto)) { i += resto.indexOf(';') + 1; continue; }
    throw new Error('não entendi este trecho das regras: ' + resto.slice(0, 60));
  }
}
function casa(segmentos, partes) {                     // devolve as variáveis do caminho ou null
  const vars = {}; let i = 0;
  for (const seg of segmentos) {
    const v = /^\{(\w+)(=\*\*)?\}$/.exec(seg);
    if (v && v[2]) { vars[v[1]] = partes.slice(i).join('/'); return vars; }
    if (i >= partes.length) return null;
    if (v) vars[v[1]] = partes[i]; else if (seg !== partes[i]) return null;
    i++;
  }
  return i === partes.length ? vars : null;
}

function compilar(texto) {
  const ctx = { blocos: [], funcoes: {} };
  lerItens(texto, { segmentos: [], allows: [] }, ctx);
  const OPS = { get: ['read', 'get'], list: ['read', 'list'], create: ['write', 'create'], update: ['write', 'update'], delete: ['write', 'delete'] };
  // metodo: get | list | create | update | delete. antes/depois: dados do documento (null se não existe / vai deixar de existir).
  // banco: { 'colecao/id': dados } com TODOS os documentos (para get/exists). bancoDepois: estado após o lote (getAfter).
  function avaliar({ metodo, caminho, auth, antes, depois, banco, bancoDepois }) {
    const partes = ['databases', '(default)', 'documents'].concat(caminho.split('/'));
    const c = Object.assign({}, ctx, { banco: banco || {}, bancoDepois: bancoDepois || null });
    const request = { auth: auth ? { uid: auth.uid, token: auth.token || {} } : null, method: metodo, path: '/' + partes.join('/'),
      resource: depois === undefined || depois === null ? null : { data: depois } };
    const resource = antes === undefined || antes === null ? null : { data: antes, id: caminho.split('/').pop() };
    const motivos = []; let ok = false;
    for (const b of c.blocos) {
      const vars = casa(b.segmentos, partes);
      if (!vars) continue;
      for (const a of b.allows) {
        if (!a.ops.some(o => OPS[metodo].includes(o))) continue;
        const r = ev(a.expr, { ctx: c, vars: Object.assign({ request, resource }, vars) });
        motivos.push((r === true ? 'LIBEROU' : ehErro(r) ? 'erro' : 'negou') + ': ' + a.texto);
        if (r === true) ok = true;
      }
    }
    return { ok, motivos };
  }
  return { avaliar, funcoes: Object.keys(ctx.funcoes), blocos: ctx.blocos.length };
}

module.exports = { compilar, parseExpr, ev, ERR };
