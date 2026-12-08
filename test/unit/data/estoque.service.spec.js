const { carrega, cria, settle } = require('../../helpers/injector');
carrega('core', 'auth', 'data');

function cenario() {
  const t = cria(['taiste.data']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
  const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
  s('insumos', 'farinha', { nome: 'Farinha', un: 'g' }); s('insumos', 'cacau', { nome: 'Cacau', un: 'g' });
  s('lotes', 'tarde', { insumoId: 'farinha', qtdAtual: 1000, validade: '2026-12-20' });
  s('lotes', 'cedo', { insumoId: 'farinha', qtdAtual: 500, validade: '2026-12-10' });
  s('lotes', 'semval', { insumoId: 'farinha', qtdAtual: 200, validade: '' });
  s('lotes', 'cacau1', { insumoId: 'cacau', qtdAtual: 1000, validade: '2027-01-01' });
  s('produtos', 'brownie', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'farinha', qtd: 300 }, { insumoId: 'cacau', qtd: 200 }] });
  t.get('Data').start(); t.root.$digest();
  return { t, Est: t.get('Est'), dados: t.fb.dados };
}

describe('Est (estoque)', () => {
  test('FEFO consome primeiro o lote que vence antes e deixa o sem validade por último', () => {
    const { Est } = cenario(); const r = Est.fefo('farinha', 1600, {});
    expect(r.cons).toEqual([{ loteId: 'cedo', qtd: 500 }, { loteId: 'tarde', qtd: 1000 }, { loteId: 'semval', qtd: 100 }]); expect(r.falta).toBe(0);
  });
  test('fefo informa o que faltou', () => {
    const { Est } = cenario(); expect(Est.fefo('farinha', 2000, {}).falta).toBe(300);
  });
  test('usar desconta dos lotes certos no banco', async () => {
    const { t, Est, dados } = cenario(); let r; Est.usar('farinha', 700).then(x => { r = x; }); await settle(t);
    expect(dados['lojas/L1/lotes/cedo'].qtdAtual).toBe(0); expect(dados['lojas/L1/lotes/tarde'].qtdAtual).toBe(800);
    expect(dados['lojas/L1/lotes/semval'].qtdAtual).toBe(200); expect(r.falta).toBe(0);
  });
  test('usar mais do que existe zera os lotes e informa a falta', async () => {
    const { t, Est, dados } = cenario(); let r; Est.usar('farinha', 2000).then(x => { r = x; }); await settle(t);
    expect(r.falta).toBe(300); ['cedo', 'tarde', 'semval'].forEach(l => expect(dados['lojas/L1/lotes/' + l].qtdAtual).toBe(0));
  });
  test('comprar cria o lote e o custo unitário (valor total ÷ quantidade)', async () => {
    const { t, Est, dados } = cenario(); jest.useFakeTimers({ doNotFake: ['setTimeout', 'nextTick', 'setImmediate'] }).setSystemTime(new Date(2026, 11, 4, 12));
    Est.comprar({ insumoId: 'cacau', qtd: 500, total: 15, validade: '2027-06-01', forn: 'Mercado' }); await settle(t); jest.useRealTimers();
    const novo = Object.keys(dados).find(k => k.startsWith('lojas/L1/lotes/auto'));
    expect(dados[novo]).toMatchObject({ insumoId: 'cacau', qtd: 500, qtdAtual: 500, validade: '2027-06-01', fornecedor: 'Mercado', data: '2026-12-04' });
    expect(dados['lojas/L1/custos/' + novo.split('/').pop()].custo).toBeCloseTo(0.03, 6);
  });
  test('baixa de encomenda é proporcional ao rendimento da receita', () => {
    const { Est } = cenario(); const r = Est.baixa({ itens: [{ prodId: 'brownie', qtd: 12 }] });
    const soma = id => r.cons.filter(c => c.loteId === id).reduce((a, c) => a + c.qtd, 0);
    expect(soma('cedo')).toBe(500); expect(soma('tarde')).toBe(100); expect(soma('cacau1')).toBe(400); expect(r.falta).toEqual([]);
  });
  test('baixa de várias encomendas do mesmo ingrediente não usa o mesmo saldo duas vezes', () => {
    const { Est } = cenario(); const r = Est.baixa({ itens: [{ prodId: 'brownie', qtd: 6 }, { prodId: 'brownie', qtd: 6 }] });
    expect(r.cons.filter(c => c.loteId === 'cedo').reduce((a, c) => a + c.qtd, 0)).toBe(500);
  });
  test('baixa informa os insumos que não têm saldo suficiente', () => {
    const { Est } = cenario(); expect(Est.baixa({ itens: [{ prodId: 'brownie', qtd: 60 }] }).falta).toEqual(['farinha', 'cacau']);
  });
});
