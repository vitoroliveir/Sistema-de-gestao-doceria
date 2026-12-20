const { carrega, cria } = require('../../helpers/injector');
carrega('core', 'ui');

describe('filtro percent', () => {
  const f = cria(['taiste.ui']).get('$filter')('percent');
  test('formata em porcentagem com vírgula decimal', () => { expect(f(0.5667, 1)).toBe('56,7%'); expect(f(0.04, 2)).toBe('4,00%'); expect(f(0.5)).toBe('50%'); expect(f(1.234)).toBe('123%'); });
  test('valor inválido vira traço', () => { expect(f('abc')).toBe('—'); expect(f(undefined)).toBe('—'); });
});
