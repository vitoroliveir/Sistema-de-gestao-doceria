const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-equipe-page', () => {
  let confirma;
  beforeEach(() => { confirma = jest.spyOn(window, 'confirm').mockReturnValue(true); });
  afterEach(() => confirma.mockRestore());
  function monta() {
    const t = cria(['taiste.equipe']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    t.fb.perfil('d', { nome: 'Dona', lojaId: 'L1', papel: 'dono' });
    t.fb.perfil('f1', { nome: 'Bia', cargo: 'atendente', email: 'bia@t.com', lojaId: 'L1', papel: 'func', perms: { encomendas: true } });
    t.fb.perfil('x', { nome: 'Outra', lojaId: 'L2', papel: 'func', perms: {} });
    const m = montar(t, '<tz-equipe-page></tz-equipe-page>'); return { t, m, c: m.ctrl('tz-equipe-page', 'tzEquipePage'), Aviso: t.get('Aviso') };
  }
  test('lista só os funcionários da loja (sem a dona e sem outra loja)', () => { const { m } = monta(); expect(m.$$('tz-funcionario-card')).toHaveLength(1); expect(m.texto()).toContain('Funcionários (1)'); expect(m.texto()).toContain('Bia'); expect(m.texto()).not.toContain('Outra'); });
  test('criar cadastra o funcionário na loja, avisa e aparece na lista', async () => {
    const { t, c, m, Aviso } = monta(); const r = []; c.criar({ nome: 'Cris', email: 'cris@t.com', senha: '123456', cargo: 'cozinha', perms: { estoque: true } }).then(x => r.push(x)); await settle(t);
    const k = Object.keys(t.fb.dados).find(x => x.startsWith('usuarios/u') && t.fb.dados[x].nome === 'Cris');
    expect(t.fb.dados[k]).toMatchObject({ papel: 'func', lojaId: 'L1', perms: { estoque: true } }); expect(Aviso.msg).toBe('Funcionário criado.'); expect(r).toEqual([true]); expect(m.texto()).toContain('Cris');
  });
  test('criar com senha curta devolve false e mostra o erro', async () => {
    const { t, c, Aviso } = monta(); const r = []; c.criar({ nome: 'X', email: 'x@t.com', senha: '123', perms: {} }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('A senha precisa de ao menos 6 caracteres.');
  });
  test('salvar grava permissões e cargo', async () => {
    const { t, c, Aviso } = monta(); c.salvar({ id: 'f1', perms: { custos: true }, cargo: 'gerente' }); await settle(t);
    expect(t.fb.dados['usuarios/f1']).toMatchObject({ perms: { custos: true }, cargo: 'gerente' }); expect(Aviso.msg).toBe('Permissões salvas.');
  });
  test('remover pede confirmação e apaga o perfil', async () => {
    const { t, c } = monta(); confirma.mockReturnValueOnce(false); c.remover({ id: 'f1', nome: 'Bia' }); await settle(t); expect(t.fb.dados['usuarios/f1']).toBeDefined();
    c.remover({ id: 'f1', nome: 'Bia' }); await settle(t); expect(t.fb.dados['usuarios/f1']).toBeUndefined();
  });
  test('para de observar ao sair da tela', () => {
    const { t, m } = monta(); m.scope.$destroy(); t.fb.semear('usuarios/f9', { nome: 'Nova', lojaId: 'L1', papel: 'func', perms: {} }); t.root.$digest(); expect(m.texto()).not.toContain('Nova');
  });
});
