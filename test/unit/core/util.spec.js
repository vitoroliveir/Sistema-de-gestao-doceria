const { carrega, cria } = require('../../helpers/injector');
carrega('core');

describe('Util', () => {
  const Util = cria(['taiste.core']).get('Util');
  test('iso formata a data local como aaaa-mm-dd', () => expect(Util.iso(new Date(2026, 11, 5))).toBe('2026-12-05'));
  test('daquiADias soma dias', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 4, 12));
    expect(Util.hoje()).toBe('2026-12-04');
    expect(Util.daquiADias(14)).toBe('2026-12-18');
    jest.useRealTimers();
  });
  test('msgErro traduz códigos conhecidos', () => {
    expect(Util.msgErro({ code: 'auth/invalid-credential' })).toBe('E-mail ou senha incorretos.');
    expect(Util.msgErro({ code: 'permission-denied' })).toBe('Você não tem permissão para isso.');
  });
  test('msgErro usa a mensagem original ou um texto padrão', () => {
    expect(Util.msgErro({ message: 'falhou' })).toBe('falhou');
    expect(Util.msgErro(undefined)).toBe('Erro inesperado.');
  });
});
