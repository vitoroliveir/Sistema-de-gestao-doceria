const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-funcionario-form', () => {
  const html = '<tz-funcionario-form perms="perms" on-salvar="salvar(dados)"></tz-funcionario-form>';
  const PERMS = [['estoque', 'Estoque'], ['custos', 'Ver custos e margens']];
  const monta = (salvar = jest.fn(() => true)) => { const t = cria(['taiste.equipe']); return { t, m: montar(t, html, { perms: PERMS, salvar }), salvar }; };
  const preenche = m => { m.digita('[name=nome]', 'Bia'); m.digita('[name=cargo]', 'atendente'); m.digita('[name=email]', 'bia@t.com'); m.digita('[name=senha]', '123456'); };

  test('lista uma caixa por permissão; estoque/produtos/encomendas vêm marcadas por padrão', () => {
    const { m } = monta(); expect(m.$$('input[type=checkbox]')).toHaveLength(2); expect(m.$$('input[type=checkbox]')[0].checked).toBe(true); expect(m.$$('input[type=checkbox]')[1].checked).toBe(false);
  });
  test('exige nome, e-mail e senha de 6+ caracteres', () => {
    const { m, salvar } = monta(); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); preenche(m); m.digita('[name=senha]', '123'); m.envia('form'); expect(salvar).not.toHaveBeenCalled();
  });
  test('envia os dados com as permissões marcadas e depois limpa', async () => {
    const { t, m, salvar } = monta(); preenche(m); m.marca('input[type=checkbox]', true, 1); m.envia('form');
    expect(salvar.mock.calls[0][0]).toMatchObject({ nome: 'Bia', cargo: 'atendente', email: 'bia@t.com', senha: '123456' });
    expect(salvar.mock.calls[0][0].perms.custos).toBe(true); await settle(t); expect(m.$('[name=nome]').value).toBe('');
  });
  test('se o container recusar (e-mail já usado), mantém o formulário', async () => {
    const { t, m } = monta(jest.fn(() => false)); preenche(m); m.envia('form'); await settle(t); expect(m.$('[name=email]').value).toBe('bia@t.com');
  });
});
