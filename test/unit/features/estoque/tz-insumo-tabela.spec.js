const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-insumo-tabela', () => {
  const html = '<tz-insumo-tabela itens="itens" pode-editar="editar" ver-custos="custos" on-minimo="min(item)" on-excluir="exc(item)" on-editar="edit(item,dados)"></tz-insumo-tabela>';
  const itens = () => [
    { id: 'f', nome: 'Farinha', marca: 'Tio João', tipo: 'Ingrediente', un: 'g', min: 500, vegano: true, alerg: ['glúten'], saldo: 400, validade: '2026-12-10', custoMedio: 0.01, acabando: true },
    { id: 'o', nome: 'Ovo', marca: '', tipo: 'Ingrediente', un: 'un', min: 0, vegano: false, alerg: [], saldo: 12, validade: '', custoMedio: 1, acabando: false }
  ];
  const monta = (v = {}) => montar(cria(['taiste.estoque']), html, Object.assign({ itens: itens(), editar: true, custos: true, min: jest.fn(), exc: jest.fn(), edit: jest.fn(() => true) }, v));

  test('mostra os itens, etiquetas, saldo e data brasileira', () => {
    const t = monta().texto();
    ['Farinha', 'Tio João', 'glúten', 'não vegano', '400,00 g', '10/12/2026'].forEach(x => expect(t).toContain(x));
  });
  test('destaca em vermelho o item acabando', () => { const m = monta(); expect(m.$$('td.warn')).toHaveLength(1); expect(m.$$('td.warn')[0].textContent).toContain('400'); });
  test('lista vazia mostra a mensagem', () => expect(monta({ itens: [] }).texto()).toContain('Nenhum item cadastrado ainda.'));
  test('custo médio só aparece para quem pode ver custos', () => {
    expect(monta().texto()).toContain('Custo médio'); expect(monta().texto()).toContain('R$ 0,01/g');
    expect(monta({ custos: false }).texto()).not.toContain('Custo médio');
  });
  test('sem permissão de editar: campo travado e sem botão excluir', () => {
    const m = monta({ editar: false }); expect(m.$('input').disabled).toBe(true); expect(m.$$('button')).toHaveLength(0);
  });
  test('editar o mínimo e sair do campo emite on-minimo com o item', () => {
    const m = monta(); m.digita('input', '700'); m.sai('input');
    expect(m.scope.min).toHaveBeenCalledTimes(1); expect(m.scope.min.mock.calls[0][0]).toMatchObject({ id: 'f', min: 700 });
  });
  test('editar o item emite os dados cadastrais atualizados', () => {
    const m = monta(); m.clica('button:not(.danger)'); m.digita('.edit-inline input', 'Farinha especial'); m.envia('.edit-inline');
    expect(m.scope.edit).toHaveBeenCalledWith(expect.objectContaining({ id: 'f' }), expect.objectContaining({ nome: 'Farinha especial' }));
  });
  test('mantém editar e excluir numa área de ações com respiro', () => {
    const m = monta(); expect(m.$('.stock-item-actions')).not.toBeNull(); expect(m.$$('.stock-item-actions button')).toHaveLength(4);
  });
  test('Excluir emite on-excluir com o item da linha', () => {
    const m = monta(); m.clica('button.danger'); expect(m.scope.exc.mock.calls[0][0].id).toBe('f');
  });
});
