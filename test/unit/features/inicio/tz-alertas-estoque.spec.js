const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-alertas-estoque', () => {
  const html = '<tz-alertas-estoque vencendo="v" acabando="a"></tz-alertas-estoque>';
  const monta = vars => montar(cria(['taiste.inicio']), html, vars);
  test('sem alertas mostra "tudo em ordem"', () => expect(monta({ v: [], a: [] }).texto()).toContain('Tudo em ordem'));
  test('lista lotes vencendo com data brasileira', () => {
    const t = monta({ v: [{ id: 1, nome: 'Farinha', un: 'g', qtdAtual: 400, validade: '2026-12-10', prazo: { texto: 'Falta 6 dias para vencer', estado: 'alerta' } }], a: [] }).texto();
    expect(t).toContain('Farinha: 400,00 g — 10/12/2026 · Falta 6 dias para vencer'); expect(t).not.toContain('Tudo em ordem');
  });
  test('lista itens acabando', () => expect(monta({ v: [], a: [{ id: 1, nome: 'Cacau', un: 'g', min: 100, saldo: 50 }] }).texto()).toContain('Cacau: 50,00 de 100,00 g'));
});
