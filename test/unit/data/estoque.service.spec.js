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
  test('editar saída recalcula consumo dos lotes e atualiza histórico', async () => {
    const { t, Est, dados } = cenario(); let movimento, id;
    Est.usar('farinha', 700, { receitaId: 'brownie', receitaNome: 'Brownie' }).then(r => { id = r.id; movimento = Object.assign({ id: r.id }, dados['lojas/L1/movimentos/' + r.id]); }); await settle(t);
    await Est.editarUso(movimento, { quantidade: 900, receitaId: 'brownie', receitaNome: 'Brownie ajustado', observacao: 'Correção' }); await settle(t);
    expect(dados['lojas/L1/lotes/cedo'].qtdAtual).toBe(0); expect(dados['lojas/L1/lotes/tarde'].qtdAtual).toBe(600);
    expect(dados['lojas/L1/movimentos/' + id]).toMatchObject({ quantidade: 900, receitaNome: 'Brownie ajustado', observacao: 'Correção' });
  });
  test('excluir saída devolve exatamente o que o movimento consumiu', async () => {
    const { t, Est, dados } = cenario(); let movimento, id;
    Est.usar('farinha', 700).then(r => { id = r.id; movimento = Object.assign({ id: r.id }, dados['lojas/L1/movimentos/' + r.id]); }); await settle(t);
    await Est.removerUso(movimento); await settle(t);
    expect(dados['lojas/L1/lotes/cedo'].qtdAtual).toBe(500); expect(dados['lojas/L1/lotes/tarde'].qtdAtual).toBe(1000);
    expect(dados['lojas/L1/movimentos/' + id]).toBeUndefined();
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
  test('editar entrada atualiza quantidade, saldo, custo unitário e histórico', async () => {
    const { t, Est, dados } = cenario(); let movimento;
    await Est.comprar({ insumoId: 'cacau', qtd: 100, total: 10, forn: 'Feira' }); await settle(t);
    const caminho = Object.keys(dados).find(x => x.startsWith('lojas/L1/movimentos/auto') && dados[x].fornecedor === 'Feira'); movimento = Object.assign({ id: caminho.split('/').pop() }, dados[caminho]);
    await Est.editarCompra(movimento, { quantidade: 150, valor: 30, fornecedor: 'Atacado', validade: '2027-02-01', data: movimento.data, observacao: 'Atualizada' }); await settle(t);
    const lote = dados['lojas/L1/lotes/' + movimento.loteId];
    expect(lote).toMatchObject({ qtd: 150, qtdAtual: 150, fornecedor: 'Atacado', validade: '2027-02-01' });
    expect(dados['lojas/L1/custos/' + movimento.loteId].custo).toBeCloseTo(0.2, 6);
    expect(dados['lojas/L1/movimentos/' + movimento.id]).toMatchObject({ quantidade: 150, valor: 30, observacao: 'Atualizada' });
  });
  test('não exclui entrada cujo lote já teve saída', async () => {
    const { t, Est, dados } = cenario(); await Est.comprar({ insumoId: 'cacau', qtd: 100, total: 10, validade: '2020-01-01' }); await settle(t);
    const caminho = Object.keys(dados).find(x => x.startsWith('lojas/L1/movimentos/auto') && dados[x].insumoId === 'cacau'), mov = Object.assign({ id: caminho.split('/').pop() }, dados[caminho]);
    await Est.usar('cacau', 10); await settle(t); let erro;
    Est.removerCompra(mov).catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('parte deste lote já foi consumida'); expect(dados['lojas/L1/lotes/' + mov.loteId]).toBeDefined();
  });
});
