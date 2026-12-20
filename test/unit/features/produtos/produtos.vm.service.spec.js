const { carrega, cria } = require('../../../helpers/injector');
carrega();

describe('ProdutosVm', () => {
  let Vm;
  beforeEach(() => {
    const t = cria(['taiste.produtos']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g', alerg: ['glúten'], vegano: true }); s('insumos', 'o', { nome: 'Ovo', un: 'un', alerg: ['ovo', 'glúten'], vegano: false });
    s('lotes', 'a', { insumoId: 'f', qtdAtual: 1000 }); s('custos', 'a', { loteId: 'a', custo: 0.01 });
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }, { insumoId: 'o', qtd: 2 }] });
    s('produtos', 'a', { nome: 'Açaí', preco: 8, ficha: [] });
    t.get('Data').start(); t.root.$digest(); Vm = t.get('ProdutosVm');
  });
  test('cards: ordenados por nome, com custo, margem e rendimento padrão 1', () => {
    const c = Vm.cards(); expect(c.map(x => x.nome)).toEqual(['Açaí', 'Brownie']); expect(c[0].rend).toBe(1);
    expect(c[1].custo).toBeCloseTo(300 * 0.01 / 6, 6); expect(c[1].margem).toBeCloseTo(5 - 0.5, 6);
  });
  test('cards: ingredientes com nome/unidade, alérgenos sem repetir e flag vegano', () => {
    const b = Vm.cards()[1]; expect(b.ficha).toEqual([{ insumoId: 'f', nome: 'Farinha', un: 'g', qtd: 300, custoUn: 0.01 }, { insumoId: 'o', nome: 'Ovo', un: 'un', qtd: 2, custoUn: 0 }]);   // ovo sem estoque: custo 0
    expect(b.alergenos).toEqual(['glúten', 'ovo']); expect(b.vegano).toBe(false); expect(Vm.cards()[0].vegano).toBe(true);
  });
  test('opcoes: insumos ordenados com unidade e custo médio atual', () => expect(Vm.opcoes()).toEqual([{ id: 'f', rotulo: 'Farinha (g)', un: 'g', custo: 0.01 }, { id: 'o', rotulo: 'Ovo (un)', un: 'un', custo: 0 }]));
});
