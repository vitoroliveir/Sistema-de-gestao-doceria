const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-encomenda-lista', () => {
  const html = '<tz-encomenda-lista linhas="linhas" status="status" pode-editar="editar" on-status="st(linha, status)" on-excluir="exc(linha)" on-editar="edit(linha)"></tz-encomenda-lista>';
  const linhas = () => [{ id: 'e1', entrega: '2026-12-20T14:30', cliente: 'Maria', tel: '(61) 99999-0000', zap: 'https://wa.me/5561999990000', itens: [{ qtd: 12, nome: 'Brownie' }], total: 60, sinal: 10, status: 'pedido' }];
  const STATUS = { pedido: 'Pedido', em_producao: 'Pedido sendo feito', pronta: 'Pedido pronto', entregue: 'Pedido entregue', cancelada: 'Cancelada' };
  const monta = (v = {}) => montar(cria(['taiste.encomendas']), html, Object.assign({ linhas: linhas(), status: STATUS, editar: true, st: jest.fn(), exc: jest.fn(), edit: jest.fn() }, v));

  test('mostra data/hora, cliente, itens, total e sinal', () => { const t = monta().texto(); ['20/12/2026 14:30', 'Maria', '12,00× Brownie', 'R$ 60,00', 'sinal R$ 10,00'].forEach(x => expect(t).toContain(x)); });
  test('agrupa ações de edição e cancelamento em uma área própria', () => { const m = monta(); expect(m.$('.order-actions')).not.toBeNull(); expect(m.$$('.order-actions button')).toHaveLength(2); expect(m.texto()).toContain('Cancelar pedido'); });
  test('o telefone vira link do WhatsApp', () => { const a = monta().$('a'); expect(a.getAttribute('href')).toBe('https://wa.me/5561999990000'); expect(a.textContent).toBe('(61) 99999-0000'); });
  test('sem encomendas mostra a mensagem', () => expect(monta({ linhas: [] }).texto()).toContain('Nenhuma encomenda ainda.'));
  test('o seletor mostra o status atual e todos os rótulos', () => {
    const m = monta(); expect(m.$$('select option').map(o => o.text)).toEqual(['Pedido', 'Pedido sendo feito', 'Pedido pronto', 'Pedido entregue', 'Cancelada']); expect(m.$('select').selectedOptions[0].text).toBe('Pedido');
  });
  test('trocar o status emite a encomenda e o novo status', () => { const m = monta(); m.escolhe('select', 'Pedido sendo feito'); expect(m.scope.st).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }), 'em_producao'); });
  test('editar encomenda ativa emite a linha selecionada', () => { const m = monta(); m.clica('article[data-order-id="e1"] .order-actions button:not(.danger)'); expect(m.scope.edit).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' })); });
  test('cancelar emite a linha; sem permissão o botão não existe', () => {
    const m = monta(); m.clica('button.danger'); expect(m.scope.exc.mock.calls[0][0].id).toBe('e1'); expect(monta({ editar: false }).$$('button.danger')).toHaveLength(0);
  });
  test('pedido cancelado aparece no arquivo e não oferece exclusão permanente', () => {
    const m = monta({ linhas: linhas().concat([{ id: 'e2', cliente: 'Ana', entrega: '2026-12-21T10:00', itens: [], status: 'cancelada' }]) });
    m.clica('.archive-heading');
    expect(m.$$('.cancelled-item')).toHaveLength(1); expect(m.$$('.cancelled-item button.danger')).toHaveLength(0);
  });
});
