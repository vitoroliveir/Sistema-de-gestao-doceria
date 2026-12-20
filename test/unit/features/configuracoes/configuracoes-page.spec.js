const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-configuracoes-page', () => {
  async function monta(papel = 'func') {
    const t = cria(['taiste.configuracoes']); const Auth = t.get('Auth');
    t.fb.conta('b@t.com', 'segredo123', 'uB'); t.fb.perfil('uB', { nome: 'Bia', email: 'b@t.com', cargo: 'atendente', lojaId: 'L1', papel, perms: { encomendas: true } });
    Auth.init(); Auth.login('b@t.com', 'segredo123'); await settle(t);
    const m = montar(t, '<tz-configuracoes-page></tz-configuracoes-page>');
    return { t, m, Auth, c: m.ctrl('tz-configuracoes-page', 'tzConfiguracoesPage'), Aviso: t.get('Aviso') };
  }

  test('mostra os dois cartões: dados da pessoa logada e troca de senha', async () => {
    const { m } = await monta(); expect(m.texto()).toContain('Configurações'); expect(m.$('tz-perfil-form')).not.toBeNull(); expect(m.$('tz-senha-form')).not.toBeNull();
    expect(m.$('tz-perfil-form [name=nome]').value).toBe('Bia'); expect(m.$('tz-perfil-form [name=email]').value).toBe('b@t.com');
  });
  test('salvar os dados grava no próprio perfil, avisa e atualiza o resumo na tela', async () => {
    const { t, m, c, Aviso } = await monta(); const r = []; c.salvarPerfil({ nome: 'Bia Silva', cargo: 'Confeiteira' }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([true]); expect(t.fb.dados['usuarios/uB']).toMatchObject({ nome: 'Bia Silva', cargo: 'Confeiteira', papel: 'func', lojaId: 'L1' });
    expect(Aviso.msg).toBe('Seus dados foram atualizados.'); expect(m.$('.config-resumo-texto').textContent).toContain('Bia Silva'); expect(m.$('.config-resumo-texto').textContent).toContain('Confeiteira');
  });
  test('dados inválidos devolvem false, mostram o erro e não gravam', async () => {
    const { t, c, Aviso } = await monta(); const r = []; c.salvarPerfil({ nome: '  ', cargo: '' }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('Informe o seu nome.'); expect(t.fb.dados['usuarios/uB'].nome).toBe('Bia');
  });
  test('o banco recusar mostra "sem permissão" e mantém o perfil', async () => {
    const { t, c, Aviso, Auth } = await monta(); t.fb.proibir(/^usuarios\/uB$/); const r = []; c.salvarPerfil({ nome: 'Outro', cargo: '' }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('Você não tem permissão para isso.'); expect(Auth.perfil.nome).toBe('Bia');
  });
  test('alterar a senha confirma a atual, avisa e passa a valer a nova no login', async () => {
    const { t, c, Aviso, Auth } = await monta(); const r = []; c.alterarSenha({ atual: 'segredo123', nova: 'NovaSenha2026' }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([true]); expect(Aviso.msg).toBe('Senha alterada com sucesso.');
    Auth.sair(); await settle(t); Auth.login('b@t.com', 'NovaSenha2026'); await settle(t); expect(Auth.user.uid).toBe('uB');
  });
  test('senha atual errada devolve false com a mensagem certa', async () => {
    const { t, c, Aviso } = await monta(); const r = []; c.alterarSenha({ atual: 'errada123', nova: 'NovaSenha2026' }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('A senha atual está incorreta.');
  });
  test('senha nova fraca devolve false com a regra da política de senhas', async () => {
    const { t, c, Aviso } = await monta(); const r = []; c.alterarSenha({ atual: 'segredo123', nova: 'curta' }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('A senha precisa ter pelo menos 8 caracteres, com letras e números.');
  });
  test('funciona de ponta a ponta pela tela: digitar, salvar e ver o novo nome', async () => {
    const { t, m, Aviso } = await monta(); m.digita('tz-perfil-form [name=nome]', 'Bia Souza'); m.envia('tz-perfil-form form'); await settle(t);
    expect(t.fb.dados['usuarios/uB'].nome).toBe('Bia Souza'); expect(Aviso.msg).toBe('Seus dados foram atualizados.'); expect(m.$('.config-resumo-texto').textContent).toContain('Bia Souza');
    expect(m.$('tz-perfil-form .config-acoes .p').disabled).toBe(true);
  });
  test('a dona usa a mesma tela e continua Proprietária', async () => {
    const { t, m, c } = await monta('dono'); c.salvarPerfil({ nome: 'Ana', cargo: 'Sócia' }); await settle(t);
    expect(t.fb.dados['usuarios/uB']).toMatchObject({ nome: 'Ana', papel: 'dono' }); expect(m.$('.config-resumo-texto').textContent).toContain('Proprietária');
  });
});
