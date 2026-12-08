const { carrega, cria, settle } = require('../../helpers/injector');
carrega('core', 'auth');

describe('Auth', () => {
  let t, Auth;
  beforeEach(() => { t = cria(['taiste.auth']); Auth = t.get('Auth'); });

  test('registrar cria o usuário, a loja e o perfil de dona', async () => {
    Auth.registrar({ nome: 'Ana', loja: 'Taiste', email: 'ana@t.com', senha: '123456' });
    await settle(t);
    expect(Auth.user.email).toBe('ana@t.com');
    expect(Auth.perfil).toMatchObject({ papel: 'dono', nome: 'Ana' });
    expect(t.fb.dados['lojas/' + Auth.loja]).toMatchObject({ nome: 'Taiste', donoUid: Auth.user.uid });
    expect(Auth.registrando).toBe(false);
    expect(Auth.can('qualquer-coisa')).toBe(true);
  });
  test('registrar com e-mail já usado rejeita com o código do Firebase', async () => {
    t.fb.conta('a@t.com', '123456', 'u9'); let erro;
    Auth.registrar({ nome: 'A', loja: 'L', email: 'a@t.com', senha: '123456' }).catch(e => { erro = e; });
    await settle(t);
    expect(erro.code).toBe('auth/email-already-in-use'); expect(Auth.user).toBeNull(); expect(Auth.registrando).toBe(false);
  });
  test('login com senha errada rejeita; com senha certa carrega o perfil', async () => {
    t.fb.conta('f@t.com', 'segredo', 'uF'); t.fb.perfil('uF', { nome: 'Fê', lojaId: 'L1', papel: 'func', perms: { estoque: true } });
    Auth.init(); await settle(t);
    let erro; Auth.login('f@t.com', 'errada').catch(e => { erro = e; }); await settle(t);
    expect(erro.code).toBe('auth/invalid-credential'); expect(Auth.user).toBeNull();
    Auth.login('f@t.com', 'segredo'); await settle(t);
    expect(Auth.user.uid).toBe('uF'); expect(Auth.loja).toBe('L1');
  });
  test('can() respeita o papel e as permissões', async () => {
    t.fb.conta('f@t.com', 'segredo', 'uF'); t.fb.perfil('uF', { lojaId: 'L1', papel: 'func', perms: { estoque: true } });
    Auth.init(); Auth.login('f@t.com', 'segredo'); await settle(t);
    expect(Auth.can('estoque')).toBe(true); expect(Auth.can('custos')).toBe(false); expect(Auth.can('dono')).toBe(false);
  });
  test('conta sem perfil é desconectada com mensagem', async () => {
    t.fb.conta('x@t.com', 'segredo', 'uX'); Auth.init(); Auth.login('x@t.com', 'segredo'); await settle(t);
    expect(Auth.user).toBeNull(); expect(Auth.erro).toMatch(/não está vinculada/); expect(t.fb.usuarioLogado()).toBeNull();
  });
  test('emite o evento "auth" quando o estado muda', async () => {
    const ev = jest.fn(); t.root.$on('auth', ev); Auth.init(); await settle(t);
    expect(ev).toHaveBeenCalled(); expect(Auth.ready).toBe(true);
  });
  test('criarFunc grava o perfil na loja da dona sem trocar a sessão', async () => {
    t.fb.conta('d@t.com', 'segredo', 'uD'); t.fb.perfil('uD', { nome: 'Dona', lojaId: 'L1', papel: 'dono', perms: {} });
    Auth.init(); Auth.login('d@t.com', 'segredo'); await settle(t);
    Auth.criarFunc({ nome: 'Bia', email: 'bia@t.com', senha: '123456', cargo: 'atendente', perms: { encomendas: true } }); await settle(t);
    const perfis = Object.keys(t.fb.dados).filter(k => k.startsWith('usuarios/') && t.fb.dados[k].papel === 'func');
    expect(perfis).toHaveLength(1);
    expect(t.fb.dados[perfis[0]]).toMatchObject({ nome: 'Bia', lojaId: 'L1', papel: 'func', perms: { encomendas: true } });
    expect(Auth.user.uid).toBe('uD'); expect(t.fb.usuarioLogado().uid).toBe('uD');
  });
  test('sair encerra a sessão', async () => {
    t.fb.conta('d@t.com', 'segredo', 'uD'); t.fb.perfil('uD', { lojaId: 'L1', papel: 'dono', perms: {} });
    Auth.init(); Auth.login('d@t.com', 'segredo'); await settle(t);
    Auth.sair(); await settle(t); expect(Auth.user).toBeNull(); expect(Auth.loja).toBeNull();
  });
});
