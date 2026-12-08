const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('tz-aviso', () => {
  test('aparece só quando há mensagem', () => {
    const t = cria(['taiste.ui']), m = montar(t, '<tz-aviso></tz-aviso>');
    expect(m.$('.aviso')).toBeNull();
    t.get('Aviso').dizer('Salvo!'); t.root.$digest();
    expect(m.$('.aviso').textContent).toBe('Salvo!'); expect(m.$('.aviso').getAttribute('role')).toBe('alert');
  });
});
