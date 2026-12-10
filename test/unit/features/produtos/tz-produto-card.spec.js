const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-produto-card', () => {
  const html = `<tz-produto-card vm="vm" insumos="op" pode-editar="editar" ver-custos="custos"
      on-adicionar="add(insumoId, qtd)" on-remover="rem(insumoId)" on-quantidade="alterar(insumoId, qtd)" on-excluir="exc()" on-editar="edit(dados)"></tz-produto-card>`;
  const vm = () => ({ id: 'b', nome: 'Brownie', preco: 5, rend: 6, custo: 0.5, margem: 4.5, vegano: false, alergenos: ['glúten'],
    ficha: [{ insumoId: 'f', nome: 'Farinha', un: 'g', qtd: 300 }, { insumoId: 'o', nome: 'Ovo', un: 'un', qtd: 2 }] });
  const monta = (v = {}) => { const t = cria(['taiste.produtos']); return { t, m: montar(t, html, Object.assign({ vm: vm(), op: [{ id: 'c', rotulo: 'Cacau (g)' }, { id: 'f', rotulo: 'Farinha (g)' }], editar: true, custos: true, add: jest.fn(() => true), rem: jest.fn(), alterar: jest.fn(), exc: jest.fn(), edit: jest.fn(() => true) }, v)) }; };

  test('mostra preço, rendimento, custo e margem para quem vê custos', () => {
    const m = monta().m, x = m.texto(); ['Brownie', 'R$ 5,00', 'rende 6,00 un', 'custo/un R$ 0,50', 'margem R$ 4,50'].forEach(s => expect(x).toContain(s));
    expect(m.$('.product-card-actions')).not.toBeNull();
  });
  test('sem permissão de custos esconde custo e margem', () => { const x = monta({ custos: false }).m.texto(); expect(x).not.toContain('margem'); expect(x).toContain('R$ 5,00'); });
  test('etiquetas: não vegano e alérgenos', () => { const x = monta().m.texto(); expect(x).toContain('contém item não vegano'); expect(x).toContain('glúten'); });
  test('produto vegano mostra "vegano"', () => expect(monta({ vm: Object.assign(vm(), { vegano: true, alergenos: [] }) }).m.texto()).toContain('vegano'));
  test('margem negativa fica em vermelho', () => expect(monta({ vm: Object.assign(vm(), { margem: -1 }) }).m.$('b.warn')).not.toBeNull());
  test('lista os ingredientes com quantidade editável', () => {
    const { m } = monta(); expect(m.$$('li').map(l => l.textContent.replace(/\s+/g, ' ').trim().split(':')[0])).toEqual(['Farinha', 'Ovo']); expect(m.$$('li input')[0].value).toBe('300');
  });
  test('alterar a quantidade e sair do campo emite on-quantidade', () => {
    const { m } = monta(); m.digita('li input', '450'); m.sai('li input'); expect(m.scope.alterar).toHaveBeenCalledWith('f', 450);
  });
  test('quantidade zero não é emitida', () => { const { m } = monta(); m.digita('li input', '0'); m.sai('li input'); expect(m.scope.alterar).not.toHaveBeenCalled(); });
  test('Remover emite on-remover com o ingrediente', () => { const { m } = monta(); m.clica('li button'); expect(m.scope.rem).toHaveBeenCalledWith('f'); });
  test('Excluir emite on-excluir', () => { const { m } = monta(); m.clica('button.danger'); expect(m.scope.exc).toHaveBeenCalled(); });
  test('editar produto permite salvar nome, preço, rendimento e observação', async () => {
    const { t, m } = monta(); m.clica('button.s'); m.digita('.edit-inline label:nth-of-type(1) input', 'Brownie premium'); m.digita('.edit-inline label:nth-of-type(2) input', '8');
    m.digita('.edit-inline label:nth-of-type(3) input', '10'); m.digita('.edit-inline textarea', 'Nova descrição'); m.envia('.edit-inline'); await settle(t);
    expect(m.scope.edit).toHaveBeenCalledWith({ nome: 'Brownie premium', preco: 8, rend: 10, observacao: 'Nova descrição' });
  });
  test('adicionar ingrediente emite on-adicionar e limpa o formulário', async () => {
    const { t, m } = monta(); m.escolhe('form [name=insumo]', 'Cacau (g)'); m.digita('form [name=qtd]', '50'); m.envia('form');
    expect(m.scope.add).toHaveBeenCalledWith('c', 50); await settle(t); expect(m.$('form [name=qtd]').value).toBe('');
  });
  test('adicionar sem ingrediente ou quantidade não emite', () => { const { m } = monta(); m.envia('form'); m.digita('form [name=qtd]', '5'); m.envia('form'); expect(m.scope.add).not.toHaveBeenCalled(); });
  test('sem permissão de editar: nada de formulário, excluir ou remover; campos travados', () => {
    const { m } = monta({ editar: false }); expect(m.$('form')).toBeNull(); expect(m.$$('button')).toHaveLength(0); expect(m.$('li input').disabled).toBe(true);
  });
});
