const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-fin-receber', () => {
  const html = '<tz-fin-receber dados="dados" pode-receber="pode" on-receber="rec(item)"></tz-fin-receber>';
  const dados = () => ({ fiado: [{ id: 'e3', cliente: 'Lu', valor: 50, data: '2026-10-20', dias: 54 }], totalFiado: 50, abertos: [{ id: 'e4', cliente: 'Zé', entrega: '2026-12-20T10:00', saldo: 15 }], totalAbertos: 15 });
  const monta = v => montar(cria(['taiste.financeiro']), html, Object.assign({ dados: dados(), pode: true, rec: jest.fn() }, v));

  test('não aparece quando não há nada a receber', () => expect(monta({ dados: { fiado: [], abertos: [], totalFiado: 0, totalAbertos: 0 } }).$('section')).toBeNull());
  test('mostra totais, cliente, data brasileira e há quantos dias', () => {
    const t = monta().texto(); expect(t).toContain('R$ 50,00'); expect(t).toContain('R$ 15,00'); expect(t).toContain('Lu'); expect(t).toContain('20/10/2026'); expect(t).toContain('54 dia(s)');
  });
  test('fiado antigo (mais de 30 dias) fica em destaque', () => expect(monta().$$('td')[2].className).toContain('warn'));
  test('Marcar como recebido emite o item', () => { const m = monta(); m.clica('button'); expect(m.scope.rec.mock.calls[0][0].id).toBe('e3'); });
  test('sem permissão não há botão', () => expect(monta({ pode: false }).$$('button')).toHaveLength(0));
});
