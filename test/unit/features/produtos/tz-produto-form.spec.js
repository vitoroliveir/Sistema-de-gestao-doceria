const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-produto-form', () => {
  const html = '<tz-produto-form on-salvar="salvar(dados)"></tz-produto-form>';
  const monta = (salvar = jest.fn(() => true)) => { const t = cria(['taiste.produtos']); return { t, m: montar(t, html, { salvar }), salvar }; };
  test('nome e preço são obrigatórios', () => { const { m, salvar } = monta(); m.digita('[name=nome]', 'Brownie'); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); });
  test('envia nome, preço e rendimento e limpa', async () => {
    const { t, m, salvar } = monta(); m.digita('[name=nome]', 'Brownie'); m.digita('[name=preco]', '30'); m.digita('[name=rend]', '6'); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ nome: 'Brownie', preco: 30, rend: 6 }); await settle(t); expect(m.$('[name=nome]').value).toBe('');
  });
  test('preço negativo é recusado', () => { const { m, salvar } = monta(); m.digita('[name=nome]', 'X'); m.digita('[name=preco]', '-1'); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); });
});
