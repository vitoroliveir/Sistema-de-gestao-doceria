const { carrega, cria } = require('../../../helpers/injector');
carrega();

describe('Analise (indicadores, a receber, impostos e exportação)', () => {
  let A, hoje, t;
  beforeEach(() => {
    t = cria(['taiste.financeiro']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    hoje = t.get('Util').hoje(); A = t.get('Analise');
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('insumos', 'c', { nome: 'Cacau', un: 'g' });
    s('lotes', 'f1', { insumoId: 'f', qtd: 1000, qtdAtual: 1000, data: hoje }); s('custos', 'f1', { loteId: 'f1', custo: 0.01 });
    s('lotes', 'c1', { insumoId: 'c', qtd: 1000, qtdAtual: 1000, data: hoje }); s('custos', 'c1', { loteId: 'c1', custo: 0.05 });
    // custo por unidade do brownie = (300×0,01 + 200×0,05) ÷ 6
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }, { insumoId: 'c', qtd: 200 }] });
    const ent = (id, forma, qtd, valor, extra = {}) => s('encomendas', id, Object.assign({ cliente: id.toUpperCase(), status: 'entregue', forma, dataFinanceiro: hoje, valorFinanceiro: valor, total: valor, sinal: 0, entrega: hoje + 'T10:00', itens: [{ prodId: 'b', qtd, preco: 5, nome: 'Brownie' }] }, extra));
    ent('e1', 'pix', 2, 10); ent('e2', 'cartao', 3, 15); ent('e3', 'fiado', 1, 5);
    s('encomendas', 'e4', { cliente: 'E4', status: 'pedido', forma: 'pix', total: 20, sinal: 5, entrega: hoje + 'T15:00', itens: [{ prodId: 'b', qtd: 4, preco: 5 }] });
    t.get('Data').start(); t.root.$digest();
  });

  test('indicadores: pedidos, ticket médio, custo pela ficha técnica, margem, taxa de cartão e lucro estimado', () => {
    const lista = A.entregues(hoje, hoje); expect(lista.map(e => e.id).sort()).toEqual(['e1', 'e2', 'e3']);
    const despesas = [{ valor: 100, categoria: 'Aluguel' }, { valor: 30, categoria: 'Impostos (DAS)' }];
    const i = A.indicadores(lista, 30, despesas, 3);
    expect(i).toMatchObject({ pedidos: 3, vendas: 30, ticketMedio: 10, custoProdutos: 13, taxaCartao: 0.45, despesas: 100 });
    expect(i.margemBruta).toBeCloseTo(17 / 30, 6);
    expect(i.lucro).toBe(-83.45);    // 30 − 13 − 0,45 − 100 (a despesa "Impostos" fica de fora: imposto é calculado à parte)
  });
  test('sem pedidos o ticket e a margem são zero (sem divisão por zero)', () => {
    expect(A.indicadores([], 0, [], 0)).toMatchObject({ pedidos: 0, ticketMedio: 0, margemBruta: 0, lucro: 0 });
  });
  test('vendas por forma de pagamento, da maior para a menor, com participação', () => {
    const p = A.porPagamento(A.entregues(hoje, hoje));
    expect(p.map(x => [x.nome, x.valor, x.pedidos])).toEqual([['Cartão', 15, 1], ['Pix', 10, 1], ['Fiado', 5, 1]]);
    expect(p[0].pct).toBeCloseTo(0.5, 6);
  });
  test('produtos mais vendidos: lucro só aparece para quem pode ver custos', () => {
    const lista = A.entregues(hoje, hoje);
    expect(A.topProdutos(lista, 5, true)[0]).toMatchObject({ nome: 'Brownie', qtd: 6, receita: 30, lucro: 17 });
    expect(A.topProdutos(lista, 5, false)[0].lucro).toBeNull();
  });
  test('produto excluído continua aparecendo com o nome salvo no pedido', () => {
    const lista = [{ itens: [{ prodId: 'sumiu', qtd: 2, preco: 7, nome: 'Torta' }] }];
    expect(A.topProdutos(lista, 5, true)[0]).toMatchObject({ nome: 'Torta', receita: 14, lucro: 14 });
  });
  test('despesas por categoria; despesa antiga sem categoria cai em "Outros"', () => {
    const c = A.despesasPorCategoria([{ valor: 100, categoria: 'Aluguel' }, { valor: 30 }, { valor: 20, categoria: 'Outros' }]);
    expect(c.map(x => [x.nome, x.valor])).toEqual([['Aluguel', 100], ['Outros', 50]]); expect(c[0].pct).toBeCloseTo(100 / 150, 6);
  });
  test('despesas por categoria inclui os ingredientes comprados e as porcentagens consideram o total', () => {
    const c = A.despesasPorCategoria([{ valor: 100, categoria: 'Aluguel' }, { valor: 50 }], 60);
    expect(c.map(x => [x.nome, x.valor])).toEqual([['Aluguel', 100], ['Ingredientes (compras de estoque)', 60], ['Outros', 50]]);
    expect(c[0].pct).toBeCloseTo(100 / 210, 6); expect(c[1].pct).toBeCloseTo(60 / 210, 6);
    expect(A.despesasPorCategoria([], 30)).toEqual([{ nome: 'Ingredientes (compras de estoque)', valor: 30, pct: 1 }]);
    expect(A.despesasPorCategoria([{ valor: 10, categoria: 'Aluguel' }], 0).map(x => x.nome)).toEqual(['Aluguel']);   // sem compras, nada de linha zerada
  });
  test('a receber: fiado entregue sem recebimento e o saldo (total − sinal) dos pedidos em aberto', () => {
    const r = A.aReceber();
    expect(r.fiado.map(f => [f.cliente, f.valor, f.dias])).toEqual([['E3', 5, 0]]); expect(r.totalFiado).toBe(5);
    expect(r.abertos.map(a => [a.cliente, a.saldo])).toEqual([['E4', 15]]); expect(r.totalAbertos).toBe(15);
  });
  test('fiado marcado como recebido sai da lista', () => {
    t.fb.semear('lojas/L1/encomendas/e3', Object.assign({}, t.fb.dados['lojas/L1/encomendas/e3'], { recebidoEm: Date.now() })); t.root.$digest();
    expect(A.aReceber().fiado).toEqual([]);
  });
  test('série mensal soma vendas (pelo pedido, sem duplicar a receita), compras e despesas', () => {
    t.fb.semear('lojas/L1/movimentos/e1-receita', { tipo: 'receita', valor: 10, data: hoje, encomendaId: 'e1' });
    t.fb.semear('lojas/L1/movimentos/d1', { tipo: 'despesa', valor: 40, data: hoje }); t.root.$digest();
    const mes = A.mensal(true).mapa[hoje.slice(0, 7)];
    expect(mes).toMatchObject({ receitas: 30, despesas: 40 }); expect(mes.compras).toBeCloseTo(10 + 50, 6);
  });

  describe('impostos do mês', () => {
    const mapa = { '2026-12': { receitas: 5000 }, '2026-11': { receitas: 4000 }, '2026-10': { receitas: 3000 } };
    test('sem regime: só informa a receita', () => expect(A.impostos({}, mapa, '2026-12-13')).toMatchObject({ regime: 'nenhum', das: 0, receitaMes: 5000, mei: null, simples: null }));
    test('MEI: DAS fixo, faturamento do ano e vencimento dia 20 do mês seguinte', () => {
      const r = A.impostos({ regime: 'mei' }, mapa, '2026-12-13');
      expect(r.das).toBe(82.05); expect(r.mei).toMatchObject({ usado: 12000, limite: 81000, situacao: 'ok' }); expect(r.vencimento).toBe('2027-01-20');
    });
    test('Simples Anexo I: alíquota efetiva sobre o faturamento do mês', () => {
      const r = A.impostos({ regime: 'simples1' }, mapa, '2026-12-13');
      expect(r.rbt).toEqual({ valor: 42000, base: 'proporcional', meses: 2 });  // média de 2 meses (o mês corrente fica de fora) × 12
      expect(r.simples.faixa).toBe(1); expect(r.das).toBe(200); expect(r.pctFaturamento).toBeCloseTo(0.04, 6);
    });
    test('vencimento em dezembro vira janeiro do ano seguinte', () => expect(A.impostos({ regime: 'mei' }, {}, '2026-12-30').vencimento).toBe('2027-01-20'));
  });

  test('CSV para o contador: ; como separador, vírgula decimal, data brasileira, despesa negativa, aspas escapadas e BOM', () => {
    const csv = A.csv([{ data: '2026-12-05', rotulo: 'Venda', descricao: 'Encomenda Ana', valor: 120.5, tipo: 'receita' },
      { data: '2026-12-06', rotulo: 'Despesa', descricao: 'Caixas "premium"; frete', categoria: 'Embalagens', valor: 30, tipo: 'despesa' }]);
    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    expect(csv.slice(1).split('\r\n')).toEqual(['Data;Tipo;Descrição;Categoria;Valor (R$)', '05/12/2026;Venda;Encomenda Ana;;120,50', '06/12/2026;Despesa;"Caixas ""premium""; frete";Embalagens;-30,00']);
  });

  test('SEGURANÇA: textos que começam com = + - @ viram texto no Excel (sem injeção de fórmula)', () => {
    const csv = A.csv([
      { data: '2026-12-05', rotulo: 'Despesa', descricao: '=HYPERLINK("http://x","clique")', categoria: '+cmd', valor: 10, tipo: 'despesa' },
      { data: '2026-12-05', rotulo: 'Despesa', descricao: '-2+3', categoria: '@SOMA(A1)', valor: 10, tipo: 'despesa' },
      { data: '2026-12-05', rotulo: 'Despesa', descricao: 'Aluguel', categoria: 'Outros', valor: 10, tipo: 'despesa' }]);
    const linhas = csv.slice(1).split('\r\n');
    expect(linhas[1]).toBe('05/12/2026;Despesa;"\'=HYPERLINK(""http://x"",""clique"")";\'+cmd;-10,00');
    expect(linhas[2]).toBe("05/12/2026;Despesa;'-2+3;'@SOMA(A1);-10,00");
    expect(linhas[3]).toBe('05/12/2026;Despesa;Aluguel;Outros;-10,00');   // texto normal não muda; valor negativo continua número
  });
});
