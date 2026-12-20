const { carrega, cria, montar, settle } = require('../../helpers/injector');
carrega();

describe('tz-cabecalho', () => {
  const html = '<tz-cabecalho nome="nome" papel="papel" on-sair="sair()"></tz-cabecalho>';
  test('mostra nome e cargo em campos separados', () => {
    const dona = montar(cria(['taiste.layout']), html, { nome: 'Ana', papel: 'dono' }).texto();
    const func = montar(cria(['taiste.layout']), html, { nome: 'Bia', papel: 'func' }).texto();
    expect(dona).toContain('Ana'); expect(dona).toContain('Proprietária');
    expect(func).toContain('Bia'); expect(func).toContain('Funcionário');
  });
  test('o botão Sair emite on-sair', () => {
    const sair = jest.fn(), m = montar(cria(['taiste.layout']), html, { nome: 'Ana', papel: 'dono', sair });
    m.clica('button.sair'); expect(sair).toHaveBeenCalledTimes(1);
  });
});

describe('tz-cabecalho: mini-menu do usuário (clique no avatar/nome)', () => {
  const html = '<tz-cabecalho nome="nome" papel="papel" cargo="cargo" on-sair="sair()"></tz-cabecalho>';
  const monta = (v = {}) => { const t = cria(['taiste.layout']); return { t, m: montar(t, html, Object.assign({ nome: 'Bia', papel: 'func', cargo: 'Confeiteira' }, v)) }; };

  test('o avatar e o nome formam um botão que começa com o menu fechado', () => {
    const { m } = monta(); const b = m.$('button.user-badge');
    expect(b).not.toBeNull(); expect(b.textContent).toContain('Bia'); expect(b.textContent).toContain('Confeiteira');
    expect(b.getAttribute('aria-expanded')).toBe('false'); expect(m.$('.user-menu')).toBeNull();
  });
  test('clicar abre o menu com o link Configurações; clicar de novo fecha', () => {
    const { m } = monta(); m.clica('button.user-badge');
    expect(m.$('button.user-badge').getAttribute('aria-expanded')).toBe('true'); expect(m.$('.user-menu')).not.toBeNull();
    expect(m.$('.user-menu a').textContent.trim()).toBe('Configurações'); expect(m.$('.user-menu a').getAttribute('href')).toBe('#!/configuracoes');
    m.clica('button.user-badge'); expect(m.$('.user-menu')).toBeNull();
  });
  test('o menu mostra quem está logado (dona aparece como Proprietária)', () => {
    const { m } = monta({ nome: 'Ana', papel: 'dono' }); m.clica('button.user-badge'); expect(m.$('.user-menu-id').textContent).toContain('Ana'); expect(m.$('.user-menu-id').textContent).toContain('Proprietária');
  });
  test('escolher Configurações fecha o menu', () => {
    const { m } = monta(); m.clica('button.user-badge'); m.clica('.user-menu a'); expect(m.$('.user-menu')).toBeNull();
  });
  test('clicar fora fecha o menu', async () => {
    const { t, m } = monta(); m.clica('button.user-badge'); document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); await settle(t); expect(m.$('.user-menu')).toBeNull();
  });
  test('a tecla Esc fecha o menu (e outras teclas não)', async () => {
    const { t, m } = monta(); m.clica('button.user-badge');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); await settle(t); expect(m.$('.user-menu')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await settle(t); expect(m.$('.user-menu')).toBeNull();
  });
  test('ao sair da tela os ouvintes do documento são removidos', () => {
    const rem = jest.spyOn(document, 'removeEventListener'); const { m } = monta(); m.scope.$destroy();
    expect(rem.mock.calls.map(c => c[0])).toEqual(expect.arrayContaining(['click', 'keydown'])); rem.mockRestore();
  });
  test('os botões de tema e Sair continuam no cabeçalho', () => {
    const { m } = monta(); expect(m.$('button.sair')).not.toBeNull(); expect(m.$('button.theme-toggle')).not.toBeNull();
  });
});
