// O avaliador é a base de todos os testes de segurança das regras: ele mesmo precisa se comportar como o Firestore.
const { compilar } = require('../../helpers/rules-engine');

const roda = (corpo, ctx = {}) => {
  const regras = compilar(`rules_version = '2'; service cloud.firestore { match /databases/{db}/documents {
    function dono() { return get(/databases/$(db)/documents/usuarios/$(request.auth.uid)).data.papel == 'dono'; }
    function pode(k) { return dono() || get(/databases/$(db)/documents/usuarios/$(request.auth.uid)).data.perms[k] == true; }
    match /x/{id} { allow read: if ${corpo}; allow create: if ${corpo}; allow update: if ${corpo}; allow delete: if ${corpo}; }
  } }`);
  return regras.avaliar(Object.assign({ metodo: 'create', caminho: 'x/1', auth: { uid: 'u' }, antes: null, depois: {}, banco: {} }, ctx)).ok;
};

describe('avaliador de regras: semântica da linguagem', () => {
  test('literais, comparações e operadores lógicos', () => {
    expect(roda('1 < 2 && 2 <= 2 && 3 > 2 && 3 >= 3 && 1 != 2 && !(1 == 2)')).toBe(true);
    expect(roda("'a' == 'a' && 'a' < 'b'")).toBe(true);
    expect(roda('1 + 2 == 3 && 6 / 3 == 2 && 7 % 4 == 3 && 2 * 3 == 6 && -1 < 0')).toBe(true);
  });
  test('campo inexistente é ERRO e o erro só some se o outro lado decidir (&& e || comutativos)', () => {
    const d = { depois: { a: 1 } };
    expect(roda('request.resource.data.b == 1', d)).toBe(false);                       // erro => nega
    expect(roda('request.resource.data.b == 1 || true', d)).toBe(true);
    expect(roda('true || request.resource.data.b == 1', d)).toBe(true);
    expect(roda('request.resource.data.b == 1 && false', d)).toBe(false);
    expect(roda('!(request.resource.data.b == 1)', d)).toBe(false);                    // !erro continua erro
    expect(roda("!('b' in request.resource.data) && true", d)).toBe(true);
  });
  test('in, is, size, keys().hasOnly, hasAll, hasAny', () => {
    const d = { depois: { nome: 'x', n: 3, f: 1.5, l: [1, 2], m: { k: 1 }, b: true, nulo: null } };
    expect(roda("request.resource.data.nome is string && request.resource.data.n is number && request.resource.data.b is bool && request.resource.data.l is list && request.resource.data.m is map && request.resource.data.nulo is null", d)).toBe(true);
    expect(roda("request.resource.data.keys().hasOnly(['nome','n','f','l','m','b','nulo'])", d)).toBe(true);
    expect(roda("request.resource.data.keys().hasOnly(['nome'])", d)).toBe(false);
    expect(roda("request.resource.data.keys().hasAll(['nome','n']) && request.resource.data.keys().hasAny(['zzz','n'])", d)).toBe(true);
    expect(roda("'pix' in ['pix','cartao'] && !('boleto' in ['pix']) && 'm' in request.resource.data", d)).toBe(true);
    expect(roda('request.resource.data.l.size() == 2 && request.resource.data.nome.size() == 1', d)).toBe(true);
  });
  test('diff().affectedKeys() vê campos novos, removidos e alterados', () => {
    const e = { metodo: 'update', antes: { a: 1, b: 2, c: 3 }, depois: { a: 1, b: 9, d: 4 } };
    expect(roda("request.resource.data.diff(resource.data).affectedKeys().hasOnly(['b','c','d'])", e)).toBe(true);
    expect(roda("request.resource.data.diff(resource.data).affectedKeys().hasOnly(['b','d'])", e)).toBe(false);
    expect(roda('request.resource.data.diff(resource.data).affectedKeys().size() == 3', e)).toBe(true);
  });
  test('get/exists com dados de outro documento e permissão por papel', () => {
    const banco = { 'usuarios/u': { papel: 'func', perms: { estoque: true } } };
    expect(roda("pode('estoque')", { banco })).toBe(true);
    expect(roda("pode('financeiro')", { banco })).toBe(false);          // perms.financeiro não existe => erro => nega
    expect(roda("pode('financeiro') || pode('estoque')", { banco })).toBe(true);
    expect(roda("exists(/databases/$(db)/documents/usuarios/$(request.auth.uid)) && dono()", { banco })).toBe(false);
    expect(roda('dono()', { banco: { 'usuarios/u': { papel: 'dono' } } })).toBe(true);
    expect(roda('dono()', { banco: {} })).toBe(false);                  // get de documento inexistente => erro
    expect(roda('dono()', { auth: null, banco: { 'usuarios/u': { papel: 'dono' } } })).toBe(false);
  });
  test('resource é null na criação e request.resource é null na exclusão', () => {
    expect(roda('resource == null', { metodo: 'create' })).toBe(true);
    expect(roda('request.resource == null', { metodo: 'delete', antes: { a: 1 }, depois: null })).toBe(true);
    expect(roda('resource.data.a == 1', { metodo: 'delete', antes: { a: 1 }, depois: null })).toBe(true);
  });
  test('matches, get com padrão e ternário', () => {
    expect(roda("request.resource.data.d.matches('^\\\\d{4}-\\\\d{2}-\\\\d{2}$')", { depois: { d: '2026-12-15' } })).toBe(true);
    expect(roda("request.resource.data.d.matches('^\\\\d{4}-\\\\d{2}-\\\\d{2}$')", { depois: { d: '15/12/2026' } })).toBe(false);
    expect(roda("request.resource.data.get('q', 7) == 7 && request.resource.data.get('a', 7) == 1", { depois: { a: 1 } })).toBe(true);
    expect(roda('(1 < 2 ? true : false) && (1 > 2 ? false : true)')).toBe(true);
  });
  test('o arquivo real do projeto compila e tem todos os blocos esperados', () => {
    const r = compilar(require('fs').readFileSync(require('path').join(__dirname, '../../../firestore.rules'), 'utf8'));
    expect(r.blocos).toBeGreaterThanOrEqual(10); ['logado', 'eu', 'daLoja', 'dono', 'pode', 'permsValidas', 'camposDeEncomendaValidos'].forEach(f => expect(r.funcoes).toContain(f));
  });
});
