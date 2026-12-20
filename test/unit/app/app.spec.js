require('angular-mocks'); // só o $browser simulado: isola cada teste do window compartilhado do jsdom
const { carrega, cria, settle } = require('../../helpers/injector');
carrega();

describe('App (rotas, navegação e componente raiz)', () => {
  const novo = () => cria(['ngRoute', 'taiste'], [['$provide', $p => { $p.provider('$browser', angular.mock.$BrowserProvider); }]]);
  const logar = async (t, perfil) => { t.fb.conta('u@t.com', 'segredo', 'u1'); t.fb.perfil('u1', Object.assign({ nome: 'Ana', lojaId: 'L1' }, perfil)); await settle(t); t.get('Auth').login('u@t.com', 'segredo'); await settle(t); };

  test('todas as rotas existem, apontam para a page certa e declaram a permissão', () => {
    const r = novo().get('$route').routes;
    const esperado = { '/login': ['<tz-login-page></tz-login-page>'], '/': ['<tz-inicio-page></tz-inicio-page>'],
      '/estoque': ['<tz-estoque-page secao="atual"></tz-estoque-page>', 'estoque'],
      '/estoque/entrada': ['<tz-estoque-page secao="entrada"></tz-estoque-page>', 'estoque'],
      '/estoque/saida': ['<tz-estoque-page secao="saida"></tz-estoque-page>', 'estoque'],
      '/estoque/cadastro': ['<tz-estoque-page secao="cadastro"></tz-estoque-page>', 'estoque'],
      '/estoque/atual': ['<tz-estoque-page secao="atual"></tz-estoque-page>', 'estoque'],
      '/estoque/validade': ['<tz-estoque-page secao="validade"></tz-estoque-page>', 'estoque'],
      '/produtos': ['<tz-produtos-page></tz-produtos-page>', 'produtos'],
      '/encomendas': ['<tz-encomendas-page></tz-encomendas-page>', 'encomendas'],
      '/encomendas/quadro': ['<tz-encomendas-page quadro="true"></tz-encomendas-page>', 'encomendas'],
      '/financeiro': ['<tz-financeiro-page secao="resumo"></tz-financeiro-page>'], '/financeiro/lancamentos': ['<tz-financeiro-page secao="lancamentos"></tz-financeiro-page>'],
      '/financeiro/receber': ['<tz-financeiro-page secao="receber"></tz-financeiro-page>'], '/financeiro/impostos': ['<tz-financeiro-page secao="impostos"></tz-financeiro-page>'],
      '/financeiro/anual': ['<tz-financeiro-page secao="anual"></tz-financeiro-page>'], '/equipe': ['<tz-equipe-page></tz-equipe-page>', 'dono'], '/configuracoes': ['<tz-configuracoes-page></tz-configuracoes-page>'] };
    Object.keys(esperado).forEach(k => { expect(r[k].template).toBe(esperado[k][0]); if (esperado[k][1]) expect(r[k].perm).toBe(esperado[k][1]); });
    expect(r['/configuracoes'].perm).toBeUndefined(); expect(r['/configuracoes'].permAny).toBeUndefined();   // qualquer pessoa logada edita a própria conta
    ['/financeiro', '/financeiro/lancamentos', '/financeiro/receber', '/financeiro/impostos', '/financeiro/anual'].forEach(k => expect(r[k].permAny).toEqual(['financeiro', 'custos']));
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
    loc.path('/configuracoes'); await settle(t); expect(loc.path()).toBe('/configuracoes');   // sem nenhuma permissão extra
  });
});
