const { carrega, cria } = require('../../helpers/injector');
carrega('core', 'ui');

describe('filtro minimo', () => {
  const f = cria(['taiste.ui']).get('$filter')('minimo');
  test('devolve o menor valor da lista', () => { expect(f([250, 100])).toBe(100); expect(f([30, 100])).toBe(30); });
});
