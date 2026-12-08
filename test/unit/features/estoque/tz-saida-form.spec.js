const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-saida-form', () => {
  const html = '<tz-saida-form opcoes="op" on-salvar="salvar(dados)"></tz-saida-form>';
  const monta = (salvar = jest.fn(() => true)) => { const t = cria(['taiste.estoque']); return { t, m: montar(t, html, { op: [{ id: 'f', rotulo: 'Farinha (500 g)' }], salvar }), salvar }; };
  test('não envia sem item e quantidade', () => { const { m, salvar } = monta(); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); expect(m.$('button').disabled).toBe(true); });
  test('envia insumo e quantidade e depois limpa', async () => {
    const { t, m, salvar } = monta(); m.escolhe('[name=insumo]', 'Farinha (500 g)'); m.digita('[name=qtd]', '100'); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ insumoId: 'f', qtd: 100 }); await settle(t); expect(m.$('[name=qtd]').value).toBe('');
  });
  test('quantidade zero ou negativa é recusada', () => { const { m, salvar } = monta(); m.escolhe('[name=insumo]', 'Farinha (500 g)'); m.digita('[name=qtd]', '0'); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); });
});
