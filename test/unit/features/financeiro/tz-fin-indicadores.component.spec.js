const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-fin-indicadores', () => {
  const html = '<tz-fin-indicadores ind="ind" pagamentos="pag" produtos="prod" categorias="cat" ver-custos="custos"></tz-fin-indicadores>';
  const base = () => ({
    ind: { pedidos: 3, ticketMedio: 10, custoProdutos: 13, margemBruta: 0.5667, taxaCartao: 0.45, lucro: -83.45 },
    pag: [{ chave: 'cartao', nome: 'Cartão', valor: 15, pedidos: 1, pct: 0.5 }], prod: [{ nome: 'Brownie', qtd: 6, receita: 30, lucro: 17 }],
    cat: [{ nome: 'Aluguel', valor: 100, pct: 1 }], custos: true
  });
  const monta = v => montar(cria(['taiste.financeiro']), html, Object.assign(base(), v));

  test('mostra pedidos, ticket médio, custo, margem em %, lucro e listas', () => {
    const t = monta().texto();
    expect(t).toContain('Pedidos entregues3'); expect(t).toContain('R$ 10,00'); expect(t).toContain('R$ 13,00'); expect(t).toContain('56,7%');
    expect(t).toContain('Taxas de cartão'); expect(t).toContain('Lucro estimado'); expect(t).toContain('Cartão'); expect(t).toContain('Brownie'); expect(t).toContain('Aluguel');
  });
  test('lucro negativo é destacado', () => expect(monta().$('.metric.destaque').className).toContain('negativo'));
  test('sem permissão de custos esconde custo, margem, taxa e lucro (mas mostra pedidos e ticket)', () => {
    const t = monta({ custos: false }).texto();
    expect(t).toContain('Ticket médio'); ['Custo dos ingredientes', 'Margem bruta', 'Lucro estimado', 'Taxas de cartão'].forEach(x => expect(t).not.toContain(x));
  });
  test('sem indicadores (quem não vê pedidos) só aparecem as despesas por categoria', () => {
    const t = monta({ ind: null }).texto(); expect(t).not.toContain('Pedidos entregues'); expect(t).toContain('Despesas por categoria');
  });
  test('as barras usam a participação como largura', () => expect(monta().$('.barra i').style.width).toBe('50%'));
});
