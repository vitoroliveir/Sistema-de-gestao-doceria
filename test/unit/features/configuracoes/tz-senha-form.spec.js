const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-senha-form', () => {
  const html = '<tz-senha-form on-salvar="salvar(dados)"></tz-senha-form>';
  const monta = (v = {}) => { const salvar = v.salvar || jest.fn(() => true), t = cria(['taiste.configuracoes']); return { t, salvar, m: montar(t, html, { salvar }) }; };
  const preenche = (m, atual, nova, conf) => { m.digita('[name=atual]', atual); m.digita('[name=nova]', nova); m.digita('[name=confirmar]', conf); };

  test('começa vazio, com campos de senha e o botão travado', () => {
    const { m } = monta(); ['atual', 'nova', 'confirmar'].forEach(n => { expect(m.$('[name=' + n + ']').type).toBe('password'); expect(m.$('[name=' + n + ']').value).toBe(''); });
    expect(m.$('.config-acoes .p').disabled).toBe(true); expect(m.texto()).toContain('pelo menos 8 caracteres, com letras e números');
  });
  test('usa os atributos que deixam o navegador oferecer o gerenciador de senhas', () => {
    const { m } = monta(); expect(m.$('[name=atual]').getAttribute('autocomplete')).toBe('current-password'); expect(m.$('[name=nova]').getAttribute('autocomplete')).toBe('new-password');
  });
  test('confirmação diferente da nova senha: avisa, trava o botão e não envia', () => {
    const { m, salvar } = monta(); preenche(m, 'segredo123', 'NovaSenha2026', 'NovaSenha2025');
    expect(m.texto()).toContain('As duas senhas novas precisam ser iguais.'); expect(m.$('.config-acoes .p').disabled).toBe(true); m.envia('form'); expect(salvar).not.toHaveBeenCalled();
  });
  test('senha nova com menos de 8 caracteres não envia', () => {
    const { m, salvar } = monta(); preenche(m, 'segredo123', 'curta1', 'curta1'); expect(m.$('.config-acoes .p').disabled).toBe(true); m.envia('form'); expect(salvar).not.toHaveBeenCalled();
  });
  test('sem a senha atual não envia', () => {
    const { m, salvar } = monta(); preenche(m, '', 'NovaSenha2026', 'NovaSenha2026'); m.envia('form'); expect(salvar).not.toHaveBeenCalled();
  });
  test('envia só a senha atual e a nova (a confirmação não sai da tela) e limpa os campos', async () => {
    const { t, m, salvar } = monta(); preenche(m, 'segredo123', 'NovaSenha2026', 'NovaSenha2026'); expect(m.$('.config-acoes .p').disabled).toBe(false); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ atual: 'segredo123', nova: 'NovaSenha2026' }); await settle(t);
    ['atual', 'nova', 'confirmar'].forEach(n => expect(m.$('[name=' + n + ']').value).toBe(''));
  });
  test('se falhar (ex.: senha atual errada), os campos continuam preenchidos', async () => {
    const { t, m } = monta({ salvar: jest.fn(() => false) }); preenche(m, 'errada', 'NovaSenha2026', 'NovaSenha2026'); m.envia('form'); await settle(t);
    expect(m.$('[name=atual]').value).toBe('errada'); expect(m.$('[name=nova]').value).toBe('NovaSenha2026');
  });
});
