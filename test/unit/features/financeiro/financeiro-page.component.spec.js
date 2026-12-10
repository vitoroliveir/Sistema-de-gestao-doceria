const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('Financeiro × ingrediente excluído', () => {
  function montarFinanceiro() {
    const t = cria(['taiste.financeiro']);
    const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (colecao, id, dados) => t.fb.semear(`lojas/L1/${colecao}/${id}`, dados);
    const hoje = t.get('Util').hoje();
    s('insumos', 'ativo', { nome: 'Farinha', un: 'g' });
    s('insumos', 'removido', { nome: 'Cacau', un: 'g' });
    s('lotes', 'lote-ativo', { insumoId: 'ativo', qtd: 100, qtdAtual: 100, data: hoje });
    s('lotes', 'lote-removido', { insumoId: 'removido', qtd: 50, qtdAtual: 50, data: hoje });
    s('custos', 'lote-ativo', { loteId: 'lote-ativo', custo: 0.1 });
    s('custos', 'lote-removido', { loteId: 'lote-removido', custo: 1 });
    t.get('Data').start(); t.root.$digest();
    const tela = montar(t, '<tz-financeiro-page></tz-financeiro-page>');
    return { t, tela, ctrl: tela.ctrl('tz-financeiro-page', 'tzFinanceiroPage') };
  }

  test('compras e lançamentos consideram só ingredientes cadastrados', () => {
    const { ctrl } = montarFinanceiro();
    expect(ctrl.resumo.compras).toBe(60);
    expect(ctrl.lancamentos.filter(x => x.tipo === 'compra').map(x => x.id)).toEqual(['compra-lote-ativo', 'compra-lote-removido']);
  });

  test('excluir o ingrediente retira seu custo do resumo mensal e anual', async () => {
    const { t, tela, ctrl } = montarFinanceiro();
    await t.get('Db').del('insumos', 'removido'); await settle(t);
    expect(ctrl.resumo.compras).toBe(10);
    expect(ctrl.resumoAnual.compras).toBe(10);
    expect(ctrl.lancamentos.filter(x => x.tipo === 'compra').map(x => x.id)).toEqual(['compra-lote-ativo']);
  });
  test('exibe despesas negativas nos lançamentos do período', () => {
    const { t, tela } = montarFinanceiro();
    t.fb.semear('lojas/L1/movimentos/aluguel', { tipo: 'despesa', descricao: 'Aluguel', valor: 32.5, data: t.get('Util').hoje() }); t.root.$digest();
    expect(tela.texto()).toContain('Aluguel'); expect(tela.texto()).toMatch(/-\s*R\$\s*32,50|R\$\s*-\s*32,50/);
  });
  test('ordena lançamentos pela data e pelo horário mais recente', () => {
    const { t, ctrl } = montarFinanceiro(), hoje = t.get('Util').hoje();
    t.fb.semear('lojas/L1/movimentos/cedo', { tipo: 'despesa', descricao: 'Cedo', valor: 1, data: hoje, criadoEm: 1000 });
    t.fb.semear('lojas/L1/movimentos/tarde', { tipo: 'despesa', descricao: 'Tarde', valor: 2, data: hoje, criadoEm: 2000 });
    t.root.$digest();
    expect(ctrl.lancamentos.slice(0, 2).map(x => x.id)).toEqual(['tarde', 'cedo']);
  });
  test('edita uma despesa manual na própria lista', async () => {
    const { t, ctrl } = montarFinanceiro(), hoje = t.get('Util').hoje();
    t.fb.semear('lojas/L1/movimentos/aluguel', { tipo: 'despesa', descricao: 'Aluguel', valor: 30, data: hoje }); t.root.$digest();
    const linha = ctrl.lancamentos.find(x => x.id === 'aluguel'); ctrl.iniciarEdicaoLancamento(linha);
    linha.edicao = { descricao: 'Aluguel atualizado', valor: 45, data: hoje };
    await ctrl.salvarEdicaoLancamento(linha); await settle(t);
    expect(t.fb.dados['lojas/L1/movimentos/aluguel']).toMatchObject({ descricao: 'Aluguel atualizado', valor: 45, data: hoje });
  });
  test('exclui uma despesa manual após confirmação', async () => {
    const { t, ctrl } = montarFinanceiro();
    jest.spyOn(t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    t.fb.semear('lojas/L1/movimentos/aluguel', { tipo: 'despesa', descricao: 'Aluguel', valor: 30, data: t.get('Util').hoje() }); t.root.$digest();
    await ctrl.excluirLancamento(ctrl.lancamentos.find(x => x.id === 'aluguel')); await settle(t);
    expect(t.fb.dados['lojas/L1/movimentos/aluguel']).toBeUndefined();
  });
  test('edita uma compra e atualiza o lote e o custo financeiro', async () => {
    const { t, ctrl } = montarFinanceiro(), linha = ctrl.lancamentos.find(x => x.id === 'compra-lote-ativo');
    ctrl.iniciarEdicaoLancamento(linha); linha.edicao = { quantidade: 80, valor: 24, data: t.get('Util').hoje(), fornecedor: 'Atacado', validade: '2027-01-01' };
    await ctrl.salvarEdicaoLancamento(linha); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/lote-ativo']).toMatchObject({ qtd: 80, qtdAtual: 80, fornecedor: 'Atacado' });
    expect(t.fb.dados['lojas/L1/custos/lote-ativo'].custo).toBeCloseTo(0.3);
  });
});
