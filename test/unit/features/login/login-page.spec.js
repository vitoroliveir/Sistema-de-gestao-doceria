const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-login-page', () => {
  function monta() { const t = cria(['taiste.login']); const m = montar(t, '<tz-login-page></tz-login-page>'); return { t, m, c: m.ctrl('tz-login-page', 'tzLoginPage'), Auth: t.get('Auth') }; }

  test('começa no modo entrar e alterna', () => {
    const { c } = monta(); expect(c.modo).toBe('entrar'); c.alternar(); expect(c.modo).toBe('novo'); c.alternar(); expect(c.modo).toBe('entrar');
  });
  test('entrar com credenciais certas autentica', async () => {
    const { t, c, Auth } = monta(); t.fb.conta('a@t.com', 'segredo', 'u1'); t.fb.perfil('u1', { lojaId: 'L1', papel: 'dono', perms: {} }); Auth.init();
    c.enviar({ email: 'a@t.com', senha: 'segredo' }); await settle(t);
    expect(Auth.user.uid).toBe('u1'); expect(c.erro).toBe(''); expect(c.ocupado).toBe(false);
  });
  test('senha errada vira mensagem amigável', async () => {
    const { t, c } = monta(); t.fb.conta('a@t.com', 'segredo', 'u1'); c.enviar({ email: 'a@t.com', senha: 'errada' }); await settle(t);
    expect(c.erro).toBe('E-mail ou senha incorretos.'); expect(c.ocupado).toBe(false);
  });
  test('modo novo cria a loja e a dona', async () => {
    const { t, c, Auth } = monta(); t.fb.semear('cadastro/aberto', {}); c.alternar(); c.enviar({ nome: 'Ana', loja: 'Taiste', email: 'ana@t.com', senha: 'segredo123' }); await settle(t);
    expect(Auth.perfil.papel).toBe('dono'); expect(t.fb.dados['lojas/' + Auth.loja].nome).toBe('Taiste');
  });
  test('e-mail já usado informa o erro', async () => {
    const { t, c } = monta(); t.fb.semear('cadastro/aberto', {}); t.fb.conta('ana@t.com', 'segredo123', 'u2'); c.alternar();
    c.enviar({ nome: 'A', loja: 'L', email: 'ana@t.com', senha: 'segredo123' }); await settle(t); expect(c.erro).toBe('Este e-mail já está em uso.');
  });
  test('na tela, mostra o erro de conta sem loja vindo do Auth', () => {
    const { t, m, Auth } = monta(); Auth.erro = 'Sua conta não está vinculada a nenhuma loja.'; t.root.$digest();
    expect(m.texto()).toContain('não está vinculada');
  });
  test('o link de criar loja só aparece quando o cadastro está aberto', async () => {
    const { t, c } = monta(); c.$onInit(); await settle(t); expect(c.cadastroAberto).toBe(false);
    t.fb.semear('cadastro/aberto', {}); c.$onInit(); await settle(t); expect(c.cadastroAberto).toBe(true);
  });
});
