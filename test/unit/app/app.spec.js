require('angular-mocks'); // só o $browser simulado: isola cada teste do window compartilhado do jsdom
const { carrega, cria, settle } = require('../../helpers/injector');
carrega();

describe('App (rotas, navegação e componente raiz)', () => {
  const novo = () => cria(['ngRoute', 'taiste'], [['$provide', $p => { $p.provider('$browser', angular.mock.$BrowserProvider); }]]);
  const logar = async (t, perfil) => { t.fb.conta('u@t.com', 'segredo', 'u1'); t.fb.perfil('u1', Object.assign({ nome: 'Ana', lojaId: 'L1' }, perfil)); await settle(t); t.get('Auth').login('u@t.com', 'segredo'); await settle(t); };

  test('todas as rotas existem, apontam para a page certa e declaram a permissão', () => {
    const r = novo().get('$route').routes;
    const esperado = { '/login': ['tz-login-page'], '/': ['tz-inicio-page'], '/estoque': ['tz-estoque-page', 'estoque'], '/produtos': ['tz-produtos-page', 'produtos'], '/encomendas': ['tz-encomendas-page', 'encomendas'], '/equipe': ['tz-equipe-page', 'dono'] };
    Object.keys(esperado).forEach(k => { expect(r[k].template).toBe(`<${esperado[k][0]}></${esperado[k][0]}>`); expect(r[k].perm).toBe(esperado[k][1]); });
  });
  test('sem sessão, vai para o login', async () => { const t = novo(); await settle(t); expect(t.get('Auth').ready).toBe(true); expect(t.get('$location').path()).toBe('/login'); });
  test('login da dona leva ao início e carrega os dados da loja', async () => {
    const t = novo(); t.fb.semear('lojas/L1/insumos/i1', { nome: 'Farinha' }); await logar(t, { papel: 'dono', perms: {} });
    expect(t.get('$location').path()).toBe('/'); expect(t.get('Data').insumos).toHaveLength(1);
  });
  test('sair limpa os dados e volta ao login', async () => {
    const t = novo(); t.fb.semear('lojas/L1/insumos/i1', { nome: 'Farinha' }); await logar(t, { papel: 'dono', perms: {} }); t.get('Auth').sair(); await settle(t);
    expect(t.get('Data').insumos).toEqual([]); expect(t.get('$location').path()).toBe('/login');
  });
  test('funcionário é barrado em rota sem permissão e entra na permitida', async () => {
    const t = novo(); await logar(t, { papel: 'func', perms: { estoque: true } }); const loc = t.get('$location');
    loc.path('/equipe'); await settle(t); expect(loc.path()).toBe('/'); loc.path('/estoque'); await settle(t); expect(loc.path()).toBe('/estoque');
  });
});
