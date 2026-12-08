const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('tz-cabecalho', () => {
  const html = '<tz-cabecalho nome="nome" papel="papel" on-sair="sair()"></tz-cabecalho>';
  test('mostra o nome e o papel (Dona/Funcionário)', () => {
    expect(montar(cria(['taiste.layout']), html, { nome: 'Ana', papel: 'dono' }).texto()).toContain('Ana · Dona');
    expect(montar(cria(['taiste.layout']), html, { nome: 'Bia', papel: 'func' }).texto()).toContain('Bia · Funcionário');
  });
  test('o botão Sair emite on-sair', () => {
    const sair = jest.fn(), m = montar(cria(['taiste.layout']), html, { nome: 'Ana', papel: 'dono', sair });
    m.clica('button'); expect(sair).toHaveBeenCalledTimes(1);
  });
});
