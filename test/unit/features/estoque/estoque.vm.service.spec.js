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
    expect(Vm.lotes().map(l => l.id)).toEqual(['b', 'a']); expect(Vm.lotes()[1]).toMatchObject({ id: 'a', insumoNome: 'Farinha', un: 'g', qtdAtual: 400, validade: '2026-12-20', fornecedor: 'Mercado', prazo: expect.objectContaining({ texto: expect.stringMatching(/^(Falta|Vencido|Vence)/) }) });
  });
  test('opcoes: rótulo com saldo arredondado', () => expect(Vm.opcoes()).toEqual([{ id: 'c', rotulo: 'Caixa (0 un)' }, { id: 'f', rotulo: 'Farinha (500 g)' }]));

  describe('lotes de cada item (para o ajuste manual)', () => {
    let t, Vm2;
    beforeEach(() => {
      t = cria(['taiste.estoque']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
      const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
      s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('insumos', 'o', { nome: 'Ovo', un: 'un' });
      s('lotes', 'tarde', { insumoId: 'f', qtd: 1000, qtdAtual: 600, validade: '2027-03-01', data: '2026-12-01' }); s('custos', 'tarde', { loteId: 'tarde', custo: 0.006 });
      s('lotes', 'cedo', { insumoId: 'f', qtd: 500, qtdAtual: 100, validade: '2026-12-20', data: '2026-11-20' });          // sem custo conhecido
      s('lotes', 'semval', { insumoId: 'f', qtd: 50, qtdAtual: 50, validade: '', data: '2026-12-02' });
      s('lotes', 'zerado', { insumoId: 'f', qtd: 50, qtdAtual: 0, validade: '2026-12-01' });                               // sem saldo: não entra
      s('lotes', 'orfao', { insumoId: 'apagado', qtd: 5, qtdAtual: 5 });
      t.get('Data').start(); t.root.$digest(); Vm2 = t.get('EstoqueVm');
    });
    test('só lotes com saldo, do que vence primeiro ao último, sem validade no fim', () => {
      expect(Vm2.insumos().find(i => i.id === 'f').lotes.map(l => l.id)).toEqual(['cedo', 'tarde', 'semval']);
      expect(Vm2.insumos().find(i => i.id === 'o').lotes).toEqual([]);
    });
    test('cada lote traz quantidade comprada e atual, validade, data e o valor pago (custo × quantidade comprada)', () => {
      const l = Vm2.insumos().find(i => i.id === 'f').lotes;
      expect(l[1]).toEqual({ id: 'tarde', data: '2026-12-01', qtd: 1000, qtdAtual: 600, validade: '2027-03-01', valor: 6 });
      expect(l[0].valor).toBeNull();   // custo desconhecido: o ajuste não oferece o campo de valor
      expect(l[2]).toMatchObject({ validade: '', valor: null });
    });
  });
});
