const { carrega } = require('../../helpers/injector');
carrega('ui');

describe('filtros de data', () => {
  const f = angular.injector(['ng', 'taiste.ui']).get('$filter');
  test('dataBr converte aaaa-mm-dd em dd/mm/aaaa', () => expect(f('dataBr')('2026-12-25')).toBe('25/12/2026'));
  test('dataBr ignora o horário se vier junto', () => expect(f('dataBr')('2026-12-25T14:30')).toBe('25/12/2026'));
  test('dataBr mostra traço quando vazio', () => { expect(f('dataBr')('')).toBe('—'); expect(f('dataBr')(undefined)).toBe('—'); });
  test('dataHoraBr mostra data e hora', () => expect(f('dataHoraBr')('2026-12-25T14:30')).toBe('25/12/2026 14:30'));
  test('dataHoraBr mostra traço quando vazio', () => expect(f('dataHoraBr')(null)).toBe('—'));
  test('horaLancamento formata o horário de criação', () => expect(f('horaLancamento')(new Date(2026, 11, 10, 9, 7).getTime())).toBe('09:07'));
  test('horaLancamento mantém hora de data ISO e omite hora desconhecida', () => { expect(f('horaLancamento')('2026-12-25T14:30')).toBe('14:30'); expect(f('horaLancamento')('2026-12-25')).toBe('—'); });
});
