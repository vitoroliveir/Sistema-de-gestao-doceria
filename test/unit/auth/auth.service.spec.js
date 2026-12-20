const { carrega, cria, settle } = require('../../helpers/injector');
carrega('core', 'auth');

describe('Auth', () => {
  let t, Auth;
  beforeEach(() => { t = cria(['taiste.auth']); Auth = t.get('Auth'); t.fb.semear('cadastro/aberto', { ativo: true }); });

  test('registrar cria o usuário, a loja e o perfil de dona', async () => {
    Auth.registrar({ nome: 'Ana', loja: 'Taiste', email: 'ana@t.com', senha: 'segredo123' });
    await settle(t);
    expect(Auth.user.email).toBe('ana@t.com');
    expect(Auth.perfil).toMatchObject({ papel: 'dono', nome: 'Ana' });
    expect(t.fb.dados['lojas/' + Auth.loja]).toMatchObject({ nome: 'Taiste', donoUid: Auth.user.uid });
    expect(Auth.registrando).toBe(false);
    expect(Auth.can('qualquer-coisa')).toBe(true);
  });
  test('registrar com e-mail já usado rejeita com o código do Firebase', async () => {
    t.fb.conta('a@t.com', 'segredo123', 'u9'); let erro;
    Auth.registrar({ nome: 'A', loja: 'L', email: 'a@t.com', senha: 'segredo123' }).catch(e => { erro = e; });
    await settle(t);
    expect(erro.code).toBe('auth/email-already-in-use'); expect(Auth.user).toBeNull(); expect(Auth.registrando).toBe(false);
  });
  test('cadastroAberto reflete o documento cadastro/aberto', async () => {
    let a, b; Auth.cadastroAberto().then(v => { a = v; }); await settle(t); delete t.fb.dados['cadastro/aberto']; Auth.cadastroAberto().then(v => { b = v; }); await settle(t);
    expect([a, b]).toEqual([true, false]);
  });
  test('com o cadastro fechado não cria nem a conta de login', async () => {
    delete t.fb.dados['cadastro/aberto']; let erro;
    Auth.registrar({ nome: 'Ana', loja: 'T', email: 'ana@t.com', senha: 'segredo123' }).catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('cadastro de novas lojas está fechado'); expect(t.fb.contaExiste('ana@t.com')).toBe(false); expect(Auth.registrando).toBe(false);
  });
  test.each(['curta1', 'somenteletras', '123456789'])('senha fraca (%s) é recusada ao registrar e ao criar funcionário', async senha => {
    let e1, e2; Auth.registrar({ nome: 'A', loja: 'L', email: 'a@t.com', senha }).catch(e => { e1 = e; });
    Auth.loja = 'L1'; Auth.criarFunc({ nome: 'F', email: 'f@t.com', senha, perms: {} }).catch(e => { e2 = e; }); await settle(t);
    expect(e1.message).toContain('pelo menos 8 caracteres'); expect(e2.message).toContain('pelo menos 8 caracteres'); expect(t.fb.contaExiste('a@t.com')).toBe(false);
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
    Auth.criarFunc({ nome: 'Bia', email: 'bia@t.com', senha: 'segredo123', cargo: 'atendente', perms: { encomendas: true } }); await settle(t);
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

describe('Auth: configurações da própria conta', () => {
  let t, Auth;
  const entrar = async (papel = 'func') => {
    t = cria(['taiste.auth']); Auth = t.get('Auth');
    t.fb.conta('b@t.com', 'segredo123', 'uB'); t.fb.perfil('uB', { nome: 'Bia', email: 'b@t.com', cargo: 'atendente', lojaId: 'L1', papel, perms: { encomendas: true } });
    Auth.init(); Auth.login('b@t.com', 'segredo123'); await settle(t);
  };
  const roda = async p => { let r, erro; p.then(x => { r = x; }, e => { erro = e; }); await settle(t); return { r, erro }; };

  describe('atualizarPerfil', () => {
    test('grava só nome e função no próprio perfil e atualiza o nome em memória (cabeçalho)', async () => {
      await entrar(); const { erro } = await roda(Auth.atualizarPerfil({ nome: '  Bia Silva ', cargo: ' Confeiteira ' }));
      expect(erro).toBeUndefined();
      expect(t.fb.dados['usuarios/uB']).toMatchObject({ nome: 'Bia Silva', cargo: 'Confeiteira', email: 'b@t.com', papel: 'func', lojaId: 'L1', perms: { encomendas: true } });
      expect(Auth.perfil).toMatchObject({ nome: 'Bia Silva', cargo: 'Confeiteira', papel: 'func' });
    });
    test('a gravação é um update de apenas nome e função', async () => {
      await entrar(); t.fb.escritas.length = 0; await roda(Auth.atualizarPerfil({ nome: 'Bia S.', cargo: '' }));
      expect(t.fb.escritas).toHaveLength(1);
      const e = t.fb.escritas[0]; expect(e).toMatchObject({ metodo: 'update', caminho: 'usuarios/uB' });
      expect(Object.keys(e.depois).filter(k => JSON.stringify(e.depois[k]) !== JSON.stringify(e.antes[k])).sort()).toEqual(['cargo', 'nome']);   // só nome e função mudaram
    });
    test('a dona também pode (perfil sem o campo função ganha o campo)', async () => {
      t = cria(['taiste.auth']); Auth = t.get('Auth'); t.fb.conta('d@t.com', 'segredo123', 'uD'); t.fb.perfil('uD', { nome: 'Dona', email: 'd@t.com', lojaId: 'L1', papel: 'dono', perms: {} });
      Auth.init(); Auth.login('d@t.com', 'segredo123'); await settle(t);
      await roda(Auth.atualizarPerfil({ nome: 'Ana', cargo: 'Sócia' })); expect(t.fb.dados['usuarios/uD']).toMatchObject({ nome: 'Ana', cargo: 'Sócia', papel: 'dono' });
    });
    test.each([[{ nome: '   ', cargo: 'x' }, 'Informe o seu nome.'], [{ cargo: 'x' }, 'Informe o seu nome.'], [{ nome: 'x'.repeat(121) }, 'grande demais'], [{ nome: 'Bia', cargo: 'x'.repeat(61) }, 'grande demais']])('recusa dados inválidos %#', async (dados, msg) => {
      await entrar(); const antes = JSON.stringify(t.fb.dados['usuarios/uB']); const { erro } = await roda(Auth.atualizarPerfil(dados));
      expect(erro.message).toContain(msg); expect(JSON.stringify(t.fb.dados['usuarios/uB'])).toBe(antes); expect(Auth.perfil.nome).toBe('Bia');
    });
    test('sem sessão não grava nada', async () => {
      t = cria(['taiste.auth']); Auth = t.get('Auth'); const { erro } = await roda(Auth.atualizarPerfil({ nome: 'X' })); expect(erro.message).toContain('Entre no sistema'); expect(t.fb.escritas).toHaveLength(0);
    });
    test('se o banco recusar, o perfil em memória não muda', async () => {
      await entrar(); t.fb.proibir(/^usuarios\/uB$/); const { erro } = await roda(Auth.atualizarPerfil({ nome: 'Novo', cargo: '' }));
      expect(erro.code).toBe('permission-denied'); expect(Auth.perfil.nome).toBe('Bia');
    });
  });

  describe('alterarSenha', () => {
    test('confirma a senha atual e troca para a nova (o login passa a valer com a nova)', async () => {
      await entrar(); const { erro } = await roda(Auth.alterarSenha('segredo123', 'NovaSenha2026')); expect(erro).toBeUndefined();
      Auth.sair(); await settle(t);
      const velha = await roda(Auth.login('b@t.com', 'segredo123')); expect(velha.erro.code).toBe('auth/invalid-credential');
      const nova = await roda(Auth.login('b@t.com', 'NovaSenha2026')); expect(nova.erro).toBeUndefined(); expect(Auth.user.uid).toBe('uB');
    });
    test('senha atual errada: mensagem clara e a senha não muda', async () => {
      await entrar(); const { erro } = await roda(Auth.alterarSenha('errada123', 'NovaSenha2026'));
      expect(erro.message).toBe('A senha atual está incorreta.'); expect(t.get('Util').msgErro(erro)).toBe('A senha atual está incorreta.');   // e não a mensagem genérica de login
      Auth.sair(); await settle(t); expect((await roda(Auth.login('b@t.com', 'segredo123'))).erro).toBeUndefined();
    });
    test.each([['curta1', 'pelo menos 8'], ['somenteletras', 'pelo menos 8'], ['123456789', 'pelo menos 8'], ['', 'pelo menos 8']])('senha nova fraca (%j) é recusada antes de chamar o Firebase', async (nova, msg) => {
      await entrar(); const u = t.fb.usuarioLogado(); const spy = jest.spyOn(u, 'reauthenticateWithCredential');
      const { erro } = await roda(Auth.alterarSenha('segredo123', nova)); expect(erro.message).toContain(msg); expect(spy).not.toHaveBeenCalled();
    });
    test('exige a senha atual e uma nova diferente da atual', async () => {
      await entrar(); expect((await roda(Auth.alterarSenha('', 'NovaSenha2026'))).erro.message).toBe('Informe a senha atual.');
      expect((await roda(Auth.alterarSenha('segredo123', 'segredo123'))).erro.message).toBe('A nova senha precisa ser diferente da atual.');
    });
    test('sem sessão não faz nada', async () => {
      t = cria(['taiste.auth']); Auth = t.get('Auth'); expect((await roda(Auth.alterarSenha('segredo123', 'NovaSenha2026'))).erro.message).toContain('Entre no sistema');
    });
    test('outros erros do Firebase (ex.: muitas tentativas) seguem para a tela com o código original', async () => {
      await entrar(); jest.spyOn(t.fb.usuarioLogado(), 'reauthenticateWithCredential').mockRejectedValue({ code: 'auth/too-many-requests' });
      const { erro } = await roda(Auth.alterarSenha('segredo123', 'NovaSenha2026')); expect(erro.code).toBe('auth/too-many-requests'); expect(t.get('Util').msgErro(erro)).toContain('Muitas tentativas');
    });
  });
  afterEach(() => jest.restoreAllMocks());
});
