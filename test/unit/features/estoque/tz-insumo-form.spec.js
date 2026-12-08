const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-insumo-form', () => {
  const html = '<tz-insumo-form on-salvar="salvar(dados)"></tz-insumo-form>';
  const monta = (salvar = jest.fn(() => true)) => { const t = cria(['taiste.estoque']); return { t, m: montar(t, html, { salvar }), salvar }; };
  test('só o nome é obrigatório', () => { const { m, salvar } = monta(); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); m.digita('[name=nome]', 'Sal'); m.envia('form'); expect(salvar).toHaveBeenCalled(); });
  test('valores padrão: ingrediente, em gramas, vegano, mínimo 0', () => {
    const { m, salvar } = monta(); m.digita('[name=nome]', 'Sal'); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ nome: 'Sal', un: 'g', tipo: 'Ingrediente', vegano: true, min: 0 });
  });
  test('envia todos os campos preenchidos', async () => {
    const { t, m, salvar } = monta();
    m.digita('[name=nome]', 'Cacau'); m.digita('[name=marca]', 'Nestlé'); m.escolhe('[name=tipo]', 'Embalagem'); m.escolhe('[name=un]', 'un');
    m.digita('[name=min]', '10'); m.digita('[name=alerg]', 'soja, glúten'); m.digita('[name=qini]', '2000'); m.digita('[name=vini]', '20'); m.digita('[name=vlini]', '01012027'); await settle(t);
    m.marca('[name=vegano]', false); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ nome: 'Cacau', marca: 'Nestlé', tipo: 'Embalagem', un: 'un', min: 10, alerg: 'soja, glúten', qini: 2000, vini: 20, vlini: '2027-01-01', vegano: false });
  });
  test('volta ao estado inicial depois de salvar', async () => {
    const { t, m } = monta(); m.digita('[name=nome]', 'Sal'); m.envia('form'); await settle(t); expect(m.$('[name=nome]').value).toBe('');
  });
});
