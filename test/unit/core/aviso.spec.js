const { carrega, cria } = require('../../helpers/injector');
carrega('core');

describe('Aviso', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  test('mostra a mensagem e some depois de 6 s', () => {
    const t = cria(['taiste.core']), Aviso = t.get('Aviso');
    Aviso.dizer('Oi'); expect(Aviso.msg).toBe('Oi');
    jest.advanceTimersByTime(5999); t.root.$digest(); expect(Aviso.msg).toBe('Oi');
    jest.advanceTimersByTime(2); t.root.$digest(); expect(Aviso.msg).toBeNull();
  });
  test('uma nova mensagem reinicia a contagem', () => {
    const t = cria(['taiste.core']), Aviso = t.get('Aviso');
    Aviso.dizer('A'); jest.advanceTimersByTime(4000); Aviso.dizer('B'); jest.advanceTimersByTime(4000); t.root.$digest();
    expect(Aviso.msg).toBe('B');
  });
});
