const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-proximas-encomendas', () => {
  const html = '<tz-proximas-encomendas encomendas="e"></tz-proximas-encomendas>';
  test('sem encomendas avisa que não há abertas', () => expect(montar(cria(['taiste.inicio']), html, { e: [] }).texto()).toContain('Nenhuma encomenda aberta'));
  test('mostra data/hora, cliente e status', () => {
    const t = montar(cria(['taiste.inicio']), html, { e: [{ id: 1, cliente: 'Maria', entrega: '2026-12-20T14:30', status: 'Pedido' }] }).texto();
    expect(t).toContain('20/12/2026 14:30'); expect(t).toContain('Maria'); expect(t).toContain('Pedido');
  });
});
