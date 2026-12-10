const { carrega, cria } = require('../../helpers/injector');
carrega('core', 'auth', 'data');

function cenario(perfil) {
  const t = cria(['taiste.data']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
  const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
  s('insumos', 'i1', { nome: 'Farinha', un: 'g', alerg: ['glúten'], vegano: true });
  s('insumos', 'i2', { nome: 'Cacau', un: 'g', alerg: [], vegano: true });
  s('lotes', 'a', { insumoId: 'i1', qtd: 1000, qtdAtual: 1000, validade: '2026-12-20' });
  s('lotes', 'b', { insumoId: 'i1', qtd: 1000, qtdAtual: 500, validade: '2026-12-10' });
  s('lotes', 'c', { insumoId: 'i2', qtd: 100, qtdAtual: 0, validade: '2026-12-01' });
  s('custos', 'a', { loteId: 'a', custo: 0.01 }); s('custos', 'b', { loteId: 'b', custo: 0.02 });
  s('produtos', 'p1', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'i1', qtd: 300 }] });
  s('encomendas', 'e1', { cliente: 'Maria', itens: [{ prodId: 'p1', qtd: 12 }], status: 'pedido' });
  const Data = t.get('Data'); Data.start(); t.root.$digest();
  return { t, Data };
}
const dono = { papel: 'dono' };

describe('Data', () => {
  test('dona carrega todas as coleções', () => {
    const { Data } = cenario(dono);
    expect(Data.insumos).toHaveLength(2); expect(Data.lotes).toHaveLength(3); expect(Data.produtos).toHaveLength(1);
    expect(Data.encomendas).toHaveLength(1); expect(Data.custos).toEqual({ a: 0.01, b: 0.02 });
  });
  test('funcionário só recebe o que a permissão libera (sem custos, sem encomendas)', () => {
    const { Data } = cenario({ papel: 'func', perms: { estoque: true } });
    expect(Data.insumos).toHaveLength(2); expect(Data.lotes).toHaveLength(3);
    expect(Data.custos).toEqual({}); expect(Data.produtos).toHaveLength(1); expect(Data.encomendas).toEqual([]);
  });
  test('funcionário de encomendas lê produtos, insumos e lotes (para a baixa), mas não custos', () => {
    const { Data } = cenario({ papel: 'func', perms: { encomendas: true } });
    expect(Data.produtos).toHaveLength(1); expect(Data.lotes).toHaveLength(3); expect(Data.encomendas).toHaveLength(1); expect(Data.custos).toEqual({});
  });
  test('saldo soma os lotes do insumo', () => {
    const { Data } = cenario(dono); expect(Data.saldo('i1')).toBe(1500); expect(Data.saldo('i2')).toBe(0);
  });
  test('lotes e custos de ingrediente excluído deixam de compor estoque e receita', () => {
    const { Data } = cenario(dono);
    Data.insumos = Data.insumos.filter(i => i.id !== 'i1');
    expect(Data.temInsumo('i1')).toBe(false);
    expect(Data.lotesAtivos().map(l => l.insumoId)).not.toContain('i1');
    expect(Data.saldo('i1')).toBe(0);
    expect(Data.custoMedio('i1')).toBe(0);
  });
  test('validade devolve a mais próxima entre lotes com saldo', () => {
    const { Data } = cenario(dono); expect(Data.validade('i1')).toBe('2026-12-10'); expect(Data.validade('i2')).toBe('');
  });
  test('custoMedio é ponderado pelo saldo dos lotes', () => {
    const { Data } = cenario(dono); expect(Data.custoMedio('i1')).toBeCloseTo((1000 * 0.01 + 500 * 0.02) / 1500, 6);
  });
  test('custoProd divide o custo da receita pelo rendimento', () => {
    const { Data } = cenario(dono); const m = Data.custoMedio('i1');
    expect(Data.custoProd(Data.produto('p1'))).toBeCloseTo(300 * m / 6, 6);
  });
  test('totalEnc multiplica quantidade pelo preço do produto', () => {
    const { Data } = cenario(dono); expect(Data.totalEnc(Data.encomendas[0])).toBe(60);
  });
  test('insumo/produto inexistentes devolvem objetos vazios seguros', () => {
    const { Data } = cenario(dono); expect(Data.insumo('zzz')).toEqual({}); expect(Data.produto('zzz').ficha).toEqual([]);
  });
  test('clear esvazia tudo e para as assinaturas', () => {
    const { t, Data } = cenario(dono); Data.clear();
    t.fb.semear('lojas/L1/insumos/i9', { nome: 'Novo' }); t.root.$digest();
    expect(Data.insumos).toEqual([]);
  });
  test('mudanças no banco chegam em tempo real', () => {
    const { t, Data } = cenario(dono); t.fb.semear('lojas/L1/insumos/i9', { nome: 'Novo', un: 'g' }); t.root.$digest();
    expect(Data.insumos.map(i => i.nome)).toContain('Novo');
  });
});
