const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-perfil-form', () => {
  const html = '<tz-perfil-form perfil="perfil" email="email" on-salvar="salvar(dados)"></tz-perfil-form>';
  const monta = (v = {}) => {
    const salvar = v.salvar || jest.fn(() => true), t = cria(['taiste.configuracoes']);
    const m = montar(t, html, Object.assign({ perfil: { nome: 'Bia', cargo: 'atendente', papel: 'func' }, email: 'bia@t.com' }, v, { salvar }));
    return { t, m, salvar };
  };

  test('mostra os dados atuais, o resumo e o e-mail somente leitura', () => {
    const { m } = monta();
    expect(m.$('[name=nome]').value).toBe('Bia'); expect(m.$('[name=cargo]').value).toBe('atendente');
    expect(m.$('[name=email]').value).toBe('bia@t.com'); expect(m.$('[name=email]').readOnly).toBe(true);
    expect(m.$('.config-avatar').textContent).toBe('B'); expect(m.$('.config-resumo-texto').textContent.replace(/\s+/g, ' ')).toContain('atendente');
    expect(m.texto()).toContain('permissões são definidas pela proprietária');
  });
  test('a dona aparece como Proprietária e não depende de permissões', () => {
    const { m } = monta({ perfil: { nome: 'Ana', papel: 'dono' } });
    expect(m.$('.config-resumo-texto').textContent).toContain('Proprietária'); expect(m.texto()).toContain('sempre tem acesso a tudo');
  });
  test('funcionário sem função cadastrada aparece como Funcionário', () => {
    const { m } = monta({ perfil: { nome: 'Bia', papel: 'func' } }); expect(m.$('.config-resumo-texto').textContent).toContain('Funcionário');
  });
  test('o botão Salvar só habilita depois de alterar algo; Descartar volta ao original', () => {
    const { m } = monta(); const salvar = () => m.$('.config-acoes .p'), descartar = () => m.$('.config-acoes .s');
    expect(salvar().disabled).toBe(true); expect(descartar().disabled).toBe(true);
    m.digita('[name=nome]', 'Bia Silva'); expect(salvar().disabled).toBe(false); expect(descartar().disabled).toBe(false);
    m.clica('.config-acoes .s'); expect(m.$('[name=nome]').value).toBe('Bia'); expect(salvar().disabled).toBe(true);
  });
  test('o nome é obrigatório: apagado, não envia e avisa', () => {
    const { m, salvar } = monta(); m.digita('[name=nome]', ''); expect(m.$('.config-acoes .p').disabled).toBe(true); m.envia('form');
    expect(salvar).not.toHaveBeenCalled(); expect(m.texto()).toContain('Informe o seu nome.');
  });
  test('envia só nome e função (sem e-mail, papel nem permissões)', async () => {
    const { t, m, salvar } = monta(); m.digita('[name=nome]', 'Bia Silva'); m.digita('[name=cargo]', 'Confeiteira'); m.envia('form'); await settle(t);
    expect(salvar).toHaveBeenCalledWith({ nome: 'Bia Silva', cargo: 'Confeiteira' });
  });
  test('depois de salvar com sucesso volta a ficar sem alterações pendentes', async () => {
    const { t, m } = monta(); m.digita('[name=nome]', 'Bia Silva'); m.envia('form'); await settle(t); expect(m.$('.config-acoes .p').disabled).toBe(true);
  });
  test('se o salvamento falhar, mantém o que a pessoa digitou para tentar de novo', async () => {
    const { t, m } = monta({ salvar: jest.fn(() => false) }); m.digita('[name=nome]', 'Bia Silva'); m.envia('form'); await settle(t);
    expect(m.$('[name=nome]').value).toBe('Bia Silva'); expect(m.$('.config-acoes .p').disabled).toBe(false);
  });
  test('quando o perfil muda por fora (ex.: nome salvo), o formulário mostra o novo valor', () => {
    const { m } = monta(); m.scope.perfil = { nome: 'Bia Souza', cargo: 'gerente', papel: 'func' }; m.scope.$digest();
    expect(m.$('[name=nome]').value).toBe('Bia Souza'); expect(m.$('[name=cargo]').value).toBe('gerente');
  });
  test('limites de tamanho dos campos acompanham as regras do banco (nome 120, função 60)', () => {
    const { m } = monta(); expect(m.$('[name=nome]').getAttribute('maxlength')).toBe('120'); expect(m.$('[name=cargo]').getAttribute('maxlength')).toBe('60');
  });
});
