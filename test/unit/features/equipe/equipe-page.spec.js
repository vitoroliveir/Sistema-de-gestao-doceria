const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-equipe-page', () => {
  function monta() {
    const t = cria(['taiste.equipe']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' }; jest.spyOn(t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    t.fb.perfil('d', { nome: 'Dona', lojaId: 'L1', papel: 'dono' });
    t.fb.perfil('f1', { nome: 'Bia', cargo: 'atendente', email: 'bia@t.com', lojaId: 'L1', papel: 'func', perms: { encomendas: true } });
    t.fb.perfil('x', { nome: 'Outra', lojaId: 'L2', papel: 'func', perms: {} });
    const m = montar(t, '<tz-equipe-page></tz-equipe-page>'); return { t, m, c: m.ctrl('tz-equipe-page', 'tzEquipePage'), Aviso: t.get('Aviso') };
  }
  test('lista só os funcionários da loja (sem a dona e sem outra loja)', () => { const { m } = monta(); expect(m.$$('tz-funcionario-card')).toHaveLength(1); expect(m.texto()).toContain('1pessoa com acesso'); expect(m.texto()).toContain('Bia'); expect(m.texto()).not.toContain('Outra'); });
  test('criar cadastra o funcionário na loja, avisa e aparece na lista', async () => {
    const { t, c, m, Aviso } = monta(); const r = []; c.criar({ nome: 'Cris', email: 'cris@t.com', senha: 'segredo123', cargo: 'cozinha', perms: { estoque: true } }).then(x => r.push(x)); await settle(t);
    const k = Object.keys(t.fb.dados).find(x => x.startsWith('usuarios/u') && t.fb.dados[x].nome === 'Cris');
    expect(t.fb.dados[k]).toMatchObject({ papel: 'func', lojaId: 'L1', perms: { estoque: true } }); expect(Aviso.msg).toBe('Funcionário criado.'); expect(r).toEqual([true]); expect(m.texto()).toContain('Cris');
  });
  test('criar com senha curta devolve false e mostra o erro', async () => {
    const { t, c, Aviso } = monta(); const r = []; c.criar({ nome: 'X', email: 'x@t.com', senha: '123', perms: {} }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('A senha precisa ter pelo menos 8 caracteres, com letras e números.');
  });
  test('salvar grava permissões e cargo', async () => {
    const { t, c, Aviso } = monta(); c.salvar({ id: 'f1', nome: ' Bia Silva ', perms: { custos: true }, cargo: 'gerente' }); await settle(t);
    expect(t.fb.dados['usuarios/f1']).toMatchObject({ nome: 'Bia Silva', perms: { custos: true }, cargo: 'gerente', email: 'bia@t.com', papel: 'func', lojaId: 'L1' });
    expect(Aviso.msg).toBe('Dados de Bia Silva atualizados.');
  });
  test('salvar sem nome não grava nada', async () => {
    const { t, c, Aviso } = monta(); expect(c.salvar({ id: 'f1', nome: '  ', perms: {}, cargo: 'x' })).toBe(false); await settle(t);
    expect(t.fb.dados['usuarios/f1'].nome).toBe('Bia'); expect(Aviso.msg).toBe('Informe o nome do funcionário.');
  });
  test('o formulário de novo funcionário abre e fecha; ao criar com sucesso ele fecha sozinho', async () => {
    const { t, c, m } = monta(); expect(m.$('tz-funcionario-form')).toBeNull();
    m.clica('.equipe-barra .p'); expect(c.mostrarForm).toBe(true); expect(m.$('tz-funcionario-form')).not.toBeNull(); expect(m.$('.equipe-barra .p').textContent).toBe('Fechar cadastro');
    await c.criar({ nome: 'Cris', email: 'cris@t.com', senha: 'segredo123', cargo: 'cozinha', perms: { estoque: true } }); await settle(t);
    expect(c.mostrarForm).toBe(false); expect(m.$('tz-funcionario-form')).toBeNull();
  });
  test('falha ao criar mantém o formulário aberto', async () => {
    const { t, c } = monta(); c.mostrarForm = true; expect(await c.criar({ nome: 'X', email: 'x@t.com', senha: 'curta', perms: {} })).toBe(false); await settle(t); expect(c.mostrarForm).toBe(true);
  });
  test('sem funcionários mostra o estado vazio com o botão de cadastrar o primeiro', () => {
    const t = cria(['taiste.equipe']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const m = montar(t, '<tz-equipe-page></tz-equipe-page>'); expect(m.texto()).toContain('Nenhum funcionário cadastrado ainda'); expect(m.texto()).toContain('Cadastrar o primeiro funcionário'); expect(m.$('.equipe-lista')).toBeNull();
  });
  test('o guia de acessos explica cada permissão', () => {
    const { m } = monta(); expect(m.texto()).toContain('Entenda os acessos'); expect(m.texto()).toContain('Entradas, saídas, validades e cadastro de itens'); expect(m.$$('.equipe-guia li')).toHaveLength(6);
  });
  test('remover pede confirmação e apaga o perfil', async () => {
    const { t, c } = monta(); t.get('Confirmacao').perguntar.mockResolvedValueOnce(false); c.remover({ id: 'f1', nome: 'Bia' }); await settle(t); expect(t.fb.dados['usuarios/f1']).toBeDefined();
    c.remover({ id: 'f1', nome: 'Bia' }); await settle(t); expect(t.fb.dados['usuarios/f1']).toBeUndefined();
  });
  test('para de observar ao sair da tela', () => {
    const { t, m } = monta(); m.scope.$destroy(); t.fb.semear('usuarios/f9', { nome: 'Nova', lojaId: 'L1', papel: 'func', perms: {} }); t.root.$digest(); expect(m.texto()).not.toContain('Nova');
  });
  afterEach(() => jest.restoreAllMocks());
});
