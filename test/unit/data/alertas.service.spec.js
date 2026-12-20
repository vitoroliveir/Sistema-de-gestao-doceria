const { carrega, cria } = require('../../helpers/injector');
carrega();

describe('Alertas', () => {
  let Alertas;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'nextTick', 'setImmediate'] }).setSystemTime(new Date(2026, 11, 4, 12));
    const t = cria(['taiste.data']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 500 }); s('insumos', 'c', { nome: 'Cacau', un: 'g', min: 0 });
    s('lotes', 'a', { insumoId: 'f', qtdAtual: 400, validade: '2026-12-10' }); s('lotes', 'b', { insumoId: 'c', qtdAtual: 900, validade: '2027-03-01' });
    s('lotes', 'c', { insumoId: 'c', qtdAtual: 0, validade: '2026-12-01' }); s('lotes', 'd', { insumoId: 'c', qtdAtual: 5, validade: '2026-12-05' });
    s('lotes', 'apagado', { insumoId: 'ingrediente-apagado', qtdAtual: 200, validade: '2026-12-05' });
    s('encomendas', 'e1', { cliente: 'Zé', entrega: '2026-12-20T10:00', status: 'pedido', itens: [] });
    s('encomendas', 'e2', { cliente: 'Ana', entrega: '2026-12-06T09:00', status: 'em_producao', itens: [] });
    s('encomendas', 'e3', { cliente: 'Lu', entrega: '2026-12-05T09:00', status: 'entregue', itens: [] });
    t.get('Data').start(); t.root.$digest(); Alertas = t.get('Alertas');
  });
  afterEach(() => jest.useRealTimers());

  test('vencendo: só lotes com saldo dentro do prazo, do mais urgente ao menos, com nome do item', () => {
    expect(Alertas.vencendo(14).map(l => l.id)).toEqual(['d', 'a']);
    expect(Alertas.vencendo(14)[1]).toEqual({ id: 'a', nome: 'Farinha', un: 'g', qtdAtual: 400, validade: '2026-12-10', prazo: { dias: 6, texto: 'Falta 6 dias para vencer', estado: 'alerta' } });
  });
  test('vencendo respeita o número de dias', () => expect(Alertas.vencendo(2).map(l => l.id)).toEqual(['d']));
  test('vencimentos de ingrediente excluído não aparecem nos avisos', () => {
    expect(Alertas.vencendo(14).map(l => l.id)).not.toContain('apagado');
  });
  test('acabando: saldo no mínimo ou abaixo (ignora mínimo 0)', () => expect(Alertas.acabando()).toEqual([{ id: 'f', nome: 'Farinha', un: 'g', min: 500, saldo: 400 }]));
  test('proximasEncomendas: abertas, por data, com rótulo do status e limite', () => {
    expect(Alertas.proximasEncomendas().map(e => [e.cliente, e.status])).toEqual([['Ana', 'Pedido sendo feito'], ['Zé', 'Pedido']]);
    expect(Alertas.proximasEncomendas(1)).toHaveLength(1);
  });
});
