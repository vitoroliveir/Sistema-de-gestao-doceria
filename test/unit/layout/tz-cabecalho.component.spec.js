const { carrega, cria, montar } = require('../../helpers/injector');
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
