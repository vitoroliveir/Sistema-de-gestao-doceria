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

describe('Util: datas em formato brasileiro e prazo de validade', () => {
  let U; beforeEach(() => { U = cria(['taiste.core']).get('Util'); });
  const HOJE = '2026-12-13';

  test('dataBr e dataHoraBr formatam dd/mm/aaaa e recusam o que não é data', () => {
    expect(U.dataBr('2026-12-05')).toBe('05/12/2026'); expect(U.dataBr('2026-12-05T10:30')).toBe('05/12/2026');
    expect(U.dataHoraBr('2026-12-05T10:30')).toBe('05/12/2026 10:30'); expect(U.dataHoraBr('2026-12-05')).toBe('05/12/2026');
    ['', null, undefined, 'abc', '05/12/2026'].forEach(v => { expect(U.dataBr(v)).toBe('—'); expect(U.dataHoraBr(v)).toBe('—'); });
  });

  test.each([
    ['2028-03-04', 'Falta 1 ano, 2 meses e 20 dias para vencer', 'ok'],
    ['2028-03-03', 'Falta 1 ano, 2 meses e 19 dias para vencer', 'ok'],
    ['2027-01-31', 'Falta 1 mês e 18 dias para vencer', 'ok'],
    ['2027-12-13', 'Falta 1 ano para vencer', 'ok'],
    ['2026-12-27', 'Falta 14 dias para vencer', 'alerta'],
    ['2026-12-14', 'Falta 1 dia para vencer', 'alerta'],
    ['2026-12-13', 'Vence hoje', 'hoje'],
    ['2026-12-12', 'Vencido há 1 dia', 'vencido'],
    ['2026-10-01', 'Vencido há 2 meses e 12 dias', 'vencido'],
    ['2024-12-13', 'Vencido há 2 anos', 'vencido']
  ])('tempoAte(%s) → %s', (validade, texto, estado) => expect(U.tempoAte(validade, HOJE)).toMatchObject({ texto, estado }));

  test('mês curto não "empresta" dias: 31/01 + 1 mês cai em 28/02', () => {
    expect(U.tempoAte('2026-03-01', '2026-01-31').texto).toBe('Falta 1 mês e 1 dia para vencer');
  });
  test('virada de ano bissexto conta 29 dias em fevereiro', () => {
    expect(U.tempoAte('2028-03-01', '2028-02-01').texto).toBe('Falta 1 mês para vencer');
    expect(U.tempoAte('2028-03-01', '2028-02-10').texto).toBe('Falta 20 dias para vencer');
  });
  test('sem validade ou data inválida não gera prazo', () => {
    expect(U.tempoAte('', HOJE)).toEqual({ dias: null, texto: '—', estado: 'sem' }); expect(U.tempoAte('xx', HOJE).estado).toBe('sem');
  });
  test('sem informar a data de referência usa o dia de hoje', () => {
    expect(U.tempoAte(U.hoje()).estado).toBe('hoje');
    expect(U.tempoAte(U.daquiADias(400)).estado).toBe('ok');
  });
});
