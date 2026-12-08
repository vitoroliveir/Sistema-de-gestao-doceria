const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-encomenda-lista', () => {
  const html = '<tz-encomenda-lista linhas="linhas" status="status" pode-editar="editar" on-status="st(id, status)" on-excluir="exc(linha)"></tz-encomenda-lista>';
  const linhas = () => [{ id: 'e1', entrega: '2026-12-20T14:30', cliente: 'Maria', tel: '(61) 99999-0000', zap: 'https://wa.me/5561999990000', itens: [{ qtd: 12, nome: 'Brownie' }], total: 60, sinal: 10, status: 'pedido' }];
  const STATUS = { pedido: 'Pedido', em_producao: 'Em produção', entregue: 'Entregue' };
  const monta = (v = {}) => montar(cria(['taiste.encomendas']), html, Object.assign({ linhas: linhas(), status: STATUS, editar: true, st: jest.fn(), exc: jest.fn() }, v));

  test('mostra data/hora, cliente, itens, total e sinal', () => { const t = monta().texto(); ['20/12/2026 14:30', 'Maria', '12× Brownie', 'R$ 60,00', 'sinal R$ 10,00'].forEach(x => expect(t).toContain(x)); });
  test('o telefone vira link do WhatsApp', () => { const a = monta().$('a'); expect(a.getAttribute('href')).toBe('https://wa.me/5561999990000'); expect(a.textContent).toBe('(61) 99999-0000'); });
  test('sem encomendas mostra a mensagem', () => expect(monta({ linhas: [] }).texto()).toContain('Nenhuma encomenda ainda.'));
  test('o seletor mostra o status atual e todos os rótulos', () => {
    const m = monta(); expect(m.$$('select option').map(o => o.text)).toEqual(['Pedido', 'Em produção', 'Entregue']); expect(m.$('select').selectedOptions[0].text).toBe('Pedido');
  });
  test('trocar o status emite on-status com id e novo status', () => { const m = monta(); m.escolhe('select', 'Em produção'); expect(m.scope.st).toHaveBeenCalledWith('e1', 'em_producao'); });
  test('Excluir emite a linha; sem permissão o botão não existe', () => {
    const m = monta(); m.clica('button'); expect(m.scope.exc.mock.calls[0][0].id).toBe('e1'); expect(monta({ editar: false }).$$('button')).toHaveLength(0);
  });
});
