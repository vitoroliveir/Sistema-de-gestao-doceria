const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('tz-confirmacao', () => {
  test('mostra diálogo acessível e permite cancelar', () => {
    const t = cria(['taiste.ui']); const c = t.get('Confirmacao');
    c.perguntar({ titulo: 'Excluir compra', mensagem: 'O custo será removido.', acao: 'Excluir', perigosa: true });
    const m = montar(t, '<tz-confirmacao></tz-confirmacao>');
    expect(m.$('[role=dialog]').getAttribute('aria-modal')).toBe('true');
    expect(m.texto()).toContain('Excluir compra'); expect(m.texto()).toContain('O custo será removido.');
    m.clica('.confirm-actions button.s'); expect(c.estado.aberta).toBe(false);
  });
  test('fecha ao pressionar Escape', () => {
    const t = cria(['taiste.ui']); const c = t.get('Confirmacao'); c.perguntar({ mensagem: 'Cancelar?' });
    montar(t, '<tz-confirmacao></tz-confirmacao>'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); t.root.$digest();
    expect(c.estado.aberta).toBe(false);
  });
});
