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

describe('Est.ajustarLote (correção manual de quantidade, validade e valor pago)', () => {
  function lote() {
    const t = cria(['taiste.data']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' });
    s('lotes', 'l1', { insumoId: 'f', qtd: 1000, qtdAtual: 600, validade: '2027-01-10', fornecedor: 'Mercado', data: '2026-12-01' }); s('custos', 'l1', { loteId: 'l1', custo: 0.01 });
    s('movimentos', 'm1', { tipo: 'entrada', insumoId: 'f', loteId: 'l1', quantidade: 1000, valor: 10, data: '2026-12-01' });
    s('lotes', 'antigo', { insumoId: 'f', qtd: 100, qtdAtual: 100, validade: '' });   // compra antiga: sem custo e sem movimento de entrada
    t.get('Data').start(); t.root.$digest();
    const roda = async p => { let r, erro; p.then(x => { r = x; }, e => { erro = e; }); await settle(t); return { r, erro }; };
    return { t, Est: t.get('Est'), d: t.fb.dados, roda, L: 'lojas/L1/' };
  }

  test('corrige quantidade, validade e valor pago: lote, custo unitário e entrada de estoque mudam juntos', async () => {
    const { Est, d, roda, L } = lote();
    const { erro } = await roda(Est.ajustarLote('l1', { qtdAtual: 450, validade: '2027-02-01', valor: 12 }));
    expect(erro).toBeUndefined();
    expect(d[L + 'lotes/l1']).toMatchObject({ qtd: 1000, qtdAtual: 450, validade: '2027-02-01', fornecedor: 'Mercado' });   // o que não foi pedido não muda
    expect(d[L + 'custos/l1']).toEqual({ loteId: 'l1', custo: 0.012 }); expect(d[L + 'movimentos/m1'].valor).toBe(12);
  });
  test('sem informar o valor, só quantidade e validade mudam (o custo continua)', async () => {
    const { Est, d, roda, L } = lote();
    await roda(Est.ajustarLote('l1', { qtdAtual: 0, validade: '', valor: '' }));
    expect(d[L + 'lotes/l1']).toMatchObject({ qtdAtual: 0, validade: '' }); expect(d[L + 'custos/l1'].custo).toBe(0.01); expect(d[L + 'movimentos/m1'].valor).toBe(10);
  });
  test('compra antiga (sem entrada de estoque) aceita o valor sem criar movimento', async () => {
    const { Est, d, roda, L } = lote(); const antes = Object.keys(d).filter(k => k.includes('/movimentos/')).length;
    await roda(Est.ajustarLote('antigo', { qtdAtual: 80, validade: '2027-05-05', valor: 5 }));
    expect(d[L + 'custos/antigo']).toEqual({ loteId: 'antigo', custo: 0.05 }); expect(Object.keys(d).filter(k => k.includes('/movimentos/')).length).toBe(antes);
  });
  test('o valor pago aparece no financeiro como compra (custo × quantidade comprada)', async () => {
    const { t, Est, roda } = lote(); await roda(Est.ajustarLote('l1', { qtdAtual: 600, validade: '2027-01-10', valor: 30 }));
    const Data = t.get('Data'); expect(Data.custos['l1'] * Data.lotes.find(l => l.id === 'l1').qtd).toBeCloseTo(30, 6);
  });
  test.each([
    ['quantidade negativa', { qtdAtual: -1, validade: '' }, 'quantidade em estoque válida'],
    ['quantidade em branco', { qtdAtual: '', validade: '' }, 'quantidade em estoque válida'],
    ['quantidade que não é número', { qtdAtual: 'abc', validade: '' }, 'quantidade em estoque válida'],
    ['mais do que foi comprado', { qtdAtual: 1001, validade: '' }, 'não pode passar do que foi comprado'],
    ['data inválida (undefined)', { qtdAtual: 10, validade: undefined }, 'data de validade'],
    ['data fora do padrão', { qtdAtual: 10, validade: '10/01/2027' }, 'data de validade'],
    ['valor negativo', { qtdAtual: 10, validade: '', valor: -5 }, 'valor pago válido'],
    ['valor que não é número', { qtdAtual: 10, validade: '', valor: 'x' }, 'valor pago válido']
  ])('recusa %s e não grava nada', async (_, dados, msg) => {
    const { Est, d, roda, L } = lote(); const antes = JSON.stringify(d);
    const { erro } = await roda(Est.ajustarLote('l1', dados)); expect(erro.message).toContain(msg); expect(JSON.stringify(d)).toBe(antes);
    expect(L).toBeDefined();
  });
  test('lote antigo sem a quantidade comprada: o limite e o custo usam o saldo atual', async () => {
    const { t, Est, d, roda, L } = lote(); t.fb.semear(L + 'lotes/velho', { insumoId: 'f', qtdAtual: 40, validade: '' }); t.root.$digest();
    expect((await roda(Est.ajustarLote('velho', { qtdAtual: 41, validade: '' }))).erro.message).toContain('não pode passar do que foi comprado');
    await roda(Est.ajustarLote('velho', { qtdAtual: 40, validade: '', valor: 8 })); expect(d[L + 'custos/velho'].custo).toBe(0.2);
  });
  test('lote que não existe é recusado', async () => { const { Est, roda } = lote(); expect((await roda(Est.ajustarLote('nao-existe', { qtdAtual: 1, validade: '' }))).erro.message).toBe('Lote não encontrado.'); });
  test('é atômico: se alguma gravação for negada, nada muda', async () => {
    const { t, Est, d, roda, L } = lote(); t.fb.proibir(/movimentos\/m1$/); const antes = JSON.stringify(d);
    const { erro } = await roda(Est.ajustarLote('l1', { qtdAtual: 1, validade: '2027-09-09', valor: 99 }));
    expect(erro.code).toBe('permission-denied'); expect(JSON.stringify(d)).toBe(antes); expect(L).toBeDefined();
  });
  test('não gera movimento de saída nem de entrada novos (é correção, não consumo)', async () => {
    const { Est, d, roda } = lote(); const movs = () => Object.keys(d).filter(k => k.includes('/movimentos/')).length, n = movs();
    await roda(Est.ajustarLote('l1', { qtdAtual: 10, validade: '', valor: 1 })); expect(movs()).toBe(n);
  });
});

