const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-inicio-page', () => {
  function monta(perfil) {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'nextTick', 'setImmediate'] }).setSystemTime(new Date(2026, 11, 4, 12));
    const t = cria(['taiste.inicio']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 500 }); s('lotes', 'a', { insumoId: 'f', qtdAtual: 400, validade: '2026-12-10' });
    s('encomendas', 'e1', { cliente: 'Maria', entrega: '2026-12-20T14:30', status: 'pedido', itens: [] });
    t.get('Data').start(); const m = montar(t, '<tz-inicio-page></tz-inicio-page>'); m.t = t; m.fb = t.fb; return m;
  }
  afterEach(() => jest.useRealTimers());

  test('dona vê encomendas e alertas de estoque', () => {
    const t = monta({ papel: 'dono' }).texto();
    expect(t).toContain('Maria'); expect(t).toContain('Farinha: 400,00 g — 10/12/2026 · Falta 6 dias para vencer'); expect(t).toContain('Farinha: 400,00 de 500,00 g');
  });
  test('funcionário só de encomendas não vê o bloco de estoque', () => {
    const t = monta({ papel: 'func', perms: { encomendas: true } }).texto(); expect(t).toContain('Maria'); expect(t).not.toContain('Atenção no estoque');
  });
  test('funcionário só de estoque não vê encomendas', () => {
    const t = monta({ papel: 'func', perms: { estoque: true } }).texto(); expect(t).not.toContain('Próximas encomendas'); expect(t).toContain('Atenção no estoque');
  });
  test('atualiza sozinho quando o banco muda', () => {
    const m = monta({ papel: 'dono' }); expect(m.texto()).not.toContain('Zé');
    m.fb.semear('lojas/L1/encomendas/e2', { cliente: 'Zé', entrega: '2026-12-22T10:00', status: 'pedido', itens: [] }); m.t.root.$digest();
    expect(m.texto()).toContain('Zé');
  });
});
