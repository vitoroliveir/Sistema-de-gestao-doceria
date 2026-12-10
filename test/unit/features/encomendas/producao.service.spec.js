const { carrega, cria, settle } = require('../../../helpers/injector');
carrega();

describe('Producao (status da encomenda × estoque)', () => {
  let t, P;
  const L = id => t.fb.dados['lojas/L1/lotes/' + id].qtdAtual, E = () => t.fb.dados['lojas/L1/encomendas/e1'];
  beforeEach(() => {
    t = cria(['taiste.encomendas']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('insumos', 'c', { nome: 'Cacau', un: 'g' });
    s('lotes', 'cedo', { insumoId: 'f', qtdAtual: 500, validade: '2026-12-10' }); s('lotes', 'tarde', { insumoId: 'f', qtdAtual: 1500, validade: '2026-12-20' }); s('lotes', 'cacau', { insumoId: 'c', qtdAtual: 1000, validade: '2027-01-01' });
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }, { insumoId: 'c', qtd: 200 }] });
    s('encomendas', 'e1', { cliente: 'Maria', status: 'pedido', baixado: false, consumo: [], itens: [{ prodId: 'b', qtd: 12 }] });
    t.get('Data').start(); t.root.$digest(); P = t.get('Producao');
  });

  test('em produção não faz movimento de estoque', async () => {
    P.mudarStatus('e1', 'em_producao'); await settle(t);
    expect(L('cedo')).toBe(500); expect(L('tarde')).toBe(1500); expect(L('cacau')).toBe(1000); expect(E()).toMatchObject({ status: 'em_producao', baixado: false });
  });
  test('repetir a etapa mantém o estoque inalterado', async () => { P.mudarStatus('e1', 'em_producao'); await settle(t); P.mudarStatus('e1', 'em_producao'); await settle(t); expect(L('cacau')).toBe(1000); });
  test('cancelar não movimenta o estoque', async () => {
    P.mudarStatus('e1', 'em_producao'); await settle(t); P.mudarStatus('e1', 'cancelada'); await settle(t);
    expect([L('cedo'), L('tarde'), L('cacau')]).toEqual([500, 1500, 1000]); expect(E()).toMatchObject({ status: 'cancelada', baixado: false });
  });
  test('voltar para pedido não movimenta estoque', async () => { P.mudarStatus('e1', 'em_producao'); await settle(t); P.mudarStatus('e1', 'pedido'); await settle(t); expect(L('cacau')).toBe(1000); });
  test('permite mudar diretamente para qualquer etapa válida', async () => {
    await P.mudarStatus('e1', 'pronta'); await settle(t); expect(E().status).toBe('pronta');
    await P.mudarStatus('e1', 'cancelada'); await settle(t); expect(E().status).toBe('cancelada');
    await P.mudarStatus('e1', 'em_producao'); await settle(t); expect(E().status).toBe('em_producao');
  });
  test('rejeita uma etapa desconhecida sem alterar a encomenda', async () => {
    let erro; P.mudarStatus('e1', 'invalida').catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('etapa válida'); expect(E().status).toBe('pedido');
  });
  test('entrega após produção cria uma única receita financeira sem baixar estoque', async () => {
    P.mudarStatus('e1', 'em_producao'); await settle(t);
    P.mudarStatus('e1', 'pronta'); await settle(t);
    P.mudarStatus('e1', 'entregue'); await settle(t);
    expect(E()).toMatchObject({ status: 'entregue', baixado: false });
    expect([L('cedo'), L('tarde'), L('cacau')]).toEqual([500, 1500, 1000]);
    expect(t.fb.dados['lojas/L1/movimentos/e1-receita']).toMatchObject({ tipo: 'receita', encomendaId: 'e1' });
    P.mudarStatus('e1', 'entregue'); await settle(t);
    expect(Object.keys(t.fb.dados).filter(k => k.startsWith('lojas/L1/movimentos/') && k.endsWith('-receita'))).toHaveLength(1);
  });
  test('pedido pronto pode ser entregue sem baixa automática de estoque', async () => {
    t.fb.semear('lojas/L1/encomendas/e1', { status: 'pronta', baixado: false }); t.root.$digest(); let erro;
    await P.mudarStatus('e1', 'entregue').catch(e => { erro = e; }); await settle(t);
    expect(erro).toBeUndefined(); expect(E().status).toBe('entregue'); expect(L('cacau')).toBe(1000);
    expect(t.fb.dados['lojas/L1/movimentos/e1-receita']).toMatchObject({ tipo: 'receita' });
  });
  test('voltar de entregue remove o lançamento financeiro e permite reabrir', async () => {
    await P.mudarStatus('e1', 'entregue'); await settle(t);
    expect(t.fb.dados['lojas/L1/movimentos/e1-receita']).toBeDefined();
    await P.mudarStatus('e1', 'em_producao'); await settle(t);
    expect(E().status).toBe('em_producao'); expect(t.fb.dados['lojas/L1/movimentos/e1-receita']).toBeUndefined();
  });
  test('estoque insuficiente não impede a mudança da etapa nem altera lotes', async () => {
    t.fb.semear('lojas/L1/lotes/cacau', { insumoId: 'c', qtdAtual: 100 }); t.root.$digest(); let erro;
    P.mudarStatus('e1', 'em_producao').catch(e => { erro = e; }); await settle(t);
    expect(erro).toBeUndefined(); expect(E()).toMatchObject({ status: 'em_producao', baixado: false });
    expect([L('cedo'), L('tarde'), L('cacau')]).toEqual([500, 1500, 100]);
  });
  test('excluir arquiva como cancelada e nunca movimenta estoque', async () => {
    P.mudarStatus('e1', 'em_producao'); await settle(t); P.excluir('e1'); await settle(t); expect(E()).toMatchObject({ status: 'cancelada' }); expect(L('cacau')).toBe(1000);
  });
  test('id inexistente rejeita ao mudar status e é ignorado ao excluir', async () => {
    let erro; P.mudarStatus('nada', 'pedido').catch(e => { erro = e; }); P.excluir('nada'); await settle(t); expect(erro.message).toBe('Encomenda não encontrada.');
  });
  test('encomenda entregue não pode ser excluída do histórico financeiro', async () => {
    t.fb.semear('lojas/L1/encomendas/e1', { status: 'entregue', baixado: true }); t.root.$digest(); let erro;
    P.excluir('e1').catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('preservar o histórico financeiro'); expect(E()).toBeDefined();
  });
  test('criação exige cliente, entrega válida e item existente com quantidade positiva', async () => {
    let erro;
    P.criar({ cliente: 'Maria', entrega: '2026-12-10T12:00', forma: 'pix', itens: [] }).catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('ao menos um item');
    P.criar({ cliente: 'Maria', entrega: '2026-02-31T12:00', forma: 'pix', itens: [{ prodId: 'b', qtd: 1 }] }).catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('data e hora válidas');
    P.criar({ cliente: 'Maria', entrega: '2026-12-10T12:00', forma: 'pix', itens: [{ prodId: 'b', qtd: 0 }] }).catch(e => { erro = e; }); await settle(t);
    expect(erro.message).toContain('produtos e quantidades');
  });
  test('criação usa o preço atual do catálogo e limita o sinal ao total', async () => {
    let pedido;
    P.criar({ cliente: 'Maria', entrega: '2026-12-10T12:00', forma: 'pix', sinal: 10,
      itens: [{ prodId: 'b', qtd: 2, preco: 1, nome: 'Preço alterado pelo formulário' }] }).then(() => {
      const chave = Object.keys(t.fb.dados).filter(k => k.indexOf('lojas/L1/encomendas/auto') === 0)[0];
      pedido = t.fb.dados[chave];
    });
    await settle(t);
    expect(pedido).toMatchObject({ total: 10, sinal: 10, itens: [{ prodId: 'b', qtd: 2, nome: 'Brownie', preco: 5 }] });
    let erro;
    P.criar({ cliente: 'Maria', entrega: '2026-12-10T12:00', forma: 'pix', sinal: 11,
      itens: [{ prodId: 'b', qtd: 2 }] }).catch(e => { erro = e; });
    await settle(t);
    expect(erro.message).toContain('sinal deve estar entre zero e o total');
  });
});
