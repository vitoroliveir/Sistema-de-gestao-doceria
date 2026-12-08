const { carrega, cria } = require('../../helpers/injector');
carrega('core', 'auth');

describe('Guard (regras de navegação)', () => {
  let Auth, Guard;
  beforeEach(() => { const t = cria(['taiste.auth']); Auth = t.get('Auth'); Guard = t.get('Guard'); });
  const rota = (originalPath, perm) => ({ originalPath, perm });

  test('não interfere antes da sessão ser carregada', () => expect(Guard.destino(rota('/estoque', 'estoque'))).toBeNull());
  test('sem usuário, tudo manda para o login (menos o próprio login)', () => {
    Auth.ready = true;
    expect(Guard.destino(rota('/estoque', 'estoque'))).toBe('/login');
    expect(Guard.destino(rota('/login'))).toBeNull();
  });
  test('usuário logado não volta ao login', () => {
    Auth.ready = true; Auth.user = {}; Auth.perfil = { papel: 'func', perms: {} };
    expect(Guard.destino(rota('/login'))).toBe('/');
  });
  test('rota com permissão: libera quem tem e bloqueia quem não tem', () => {
    Auth.ready = true; Auth.user = {}; Auth.perfil = { papel: 'func', perms: { estoque: true } };
    expect(Guard.destino(rota('/estoque', 'estoque'))).toBeNull();
    expect(Guard.destino(rota('/produtos', 'produtos'))).toBe('/');
    expect(Guard.destino(rota('/equipe', 'dono'))).toBe('/');
  });
  test('dona acessa tudo, inclusive Equipe', () => {
    Auth.ready = true; Auth.user = {}; Auth.perfil = { papel: 'dono' };
    expect(Guard.destino(rota('/equipe', 'dono'))).toBeNull();
  });
});
