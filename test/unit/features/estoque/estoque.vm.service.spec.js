const { carrega, cria } = require('../../../helpers/injector');
carrega();

describe('EstoqueVm', () => {
  let Vm;
  beforeEach(() => {
    const t = cria(['taiste.estoque']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 500, tipo: 'Ingrediente', alerg: ['glúten'], vegano: true, marca: 'Tio João' });
    s('insumos', 'c', { nome: 'Caixa', un: 'un', min: 0, tipo: 'Embalagem', vegano: false });
    s('lotes', 'a', { insumoId: 'f', qtdAtual: 400, validade: '2026-12-20', fornecedor: 'Mercado' }); s('lotes', 'b', { insumoId: 'f', qtdAtual: 100, validade: '2026-12-10' });
    s('lotes', 'apagado', { insumoId: 'ingrediente-apagado', qtdAtual: 200, validade: '2026-12-05' });
    s('lotes', 'z', { insumoId: 'c', qtdAtual: 0, validade: '' }); s('custos', 'a', { loteId: 'a', custo: 0.01 });
    t.get('Data').start(); t.root.$digest(); Vm = t.get('EstoqueVm');
  });
  test('insumos: ordenados por nome, com saldo, validade, custo e status', () => {
    const l = Vm.insumos(); expect(l.map(i => i.nome)).toEqual(['Caixa', 'Farinha']);
    expect(l[1]).toMatchObject({ id: 'f', marca: 'Tio João', tipo: 'Ingrediente', saldo: 500, validade: '2026-12-10', acabando: true, vegano: true, alerg: ['glúten'] });
    expect(l[1].custoMedio).toBeGreaterThan(0); expect(l[0]).toMatchObject({ vegano: false, acabando: false, alerg: [], marca: '' });
  });
  test('lotes: só com saldo, por validade, com nome do item', () => {
    expect(Vm.lotes().map(l => l.id)).toEqual(['b', 'a']); expect(Vm.lotes()[1]).toEqual({ id: 'a', insumoNome: 'Farinha', un: 'g', qtdAtual: 400, validade: '2026-12-20', fornecedor: 'Mercado' });
  });
  test('opcoes: rótulo com saldo arredondado', () => expect(Vm.opcoes()).toEqual([{ id: 'c', rotulo: 'Caixa (0 un)' }, { id: 'f', rotulo: 'Farinha (500 g)' }]));
});
