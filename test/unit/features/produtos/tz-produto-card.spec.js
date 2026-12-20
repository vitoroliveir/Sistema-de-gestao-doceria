const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-produto-card', () => {
  const html = `<tz-produto-card vm="vm" insumos="op" pode-editar="editar" ver-custos="custos"
      on-adicionar="add(insumoId, qtd)" on-remover="rem(insumoId)" on-quantidade="alterar(insumoId, qtd)" on-excluir="exc()" on-editar="edit(dados)"></tz-produto-card>`;
  // Receita inteira: farinha 300 g × R$ 0,01 = R$ 3,00 (o ovo está sem estoque, então sem custo). Rende 6 → R$ 0,50 por unidade.
  const vm = () => ({ id: 'b', nome: 'Brownie', preco: 5, rend: 6, custo: 0.5, custoReceita: 3, margem: 4.5, vegano: false, alergenos: ['glúten'], observacao: 'Sem nozes',
    ficha: [{ insumoId: 'f', nome: 'Farinha', un: 'g', qtd: 300, custoUn: 0.01 }, { insumoId: 'o', nome: 'Ovo', un: 'un', qtd: 2, custoUn: 0 }] });
  const monta = (v = {}) => {
    const t = cria(['taiste.produtos']);
    return { t, m: montar(t, html, Object.assign({ vm: vm(), op: [{ id: 'c', rotulo: 'Cacau (g)' }, { id: 'f', rotulo: 'Farinha (g)' }], editar: true, custos: true, add: jest.fn(() => true), rem: jest.fn(), alterar: jest.fn(), exc: jest.fn(), edit: jest.fn(() => true) }, v)) };
  };
  const abre = (v = {}) => { const r = monta(v); r.m.clica('.saiba-mais'); return r; };
  const linhas = m => m.$$('td[data-r="Ingrediente"]').map(td => td.textContent.trim());

  describe('visão compacta (padrão)', () => {
    test('mostra preço, rendimento, receita inteira, custo por unidade e margem para quem vê custos', () => {
      const m = monta().m, x = m.texto();
      ['Brownie', 'R$ 5,00', 'rende 6,00 un', 'receita inteira R$ 3,00', 'custo/un R$ 0,50', 'margem R$ 4,50'].forEach(s => expect(x).toContain(s));
      expect(m.$('.product-card-actions')).not.toBeNull();
    });
    test('sem permissão de custos esconde receita inteira, custo e margem', () => {
      const x = monta({ custos: false }).m.texto(); ['margem', 'receita inteira', 'custo/un'].forEach(s => expect(x).not.toContain(s)); expect(x).toContain('R$ 5,00');
    });
    test('margem negativa fica em vermelho', () => expect(monta({ vm: Object.assign(vm(), { margem: -1 }) }).m.$('b.warn')).not.toBeNull());
    test('observação, etiquetas e ingredientes NÃO aparecem até clicar em Saiba mais', () => {
      const { m } = monta(), x = m.texto();
      ['Sem nozes', 'Farinha', 'Ovo', 'glúten', 'não vegano', 'Ingredientes da receita'].forEach(s => expect(x).not.toContain(s));
      expect(m.$('.produto-detalhes')).toBeNull(); expect(m.$('.saiba-mais').textContent).toBe('Saiba mais'); expect(m.$('.saiba-mais').getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('Saiba mais', () => {
    test('abre mostrando observação, etiquetas e ingredientes; clicar de novo recolhe', () => {
      const { m } = abre(), x = m.texto();
      ['Observação', 'Sem nozes', 'contém item não vegano', 'glúten', 'Ingredientes da receita'].forEach(s => expect(x).toContain(s));
      expect(linhas(m)).toEqual(['Farinha', 'Ovo']); expect(m.$('.saiba-mais').textContent).toBe('Mostrar menos'); expect(m.$('.saiba-mais').getAttribute('aria-expanded')).toBe('true');
      m.clica('.saiba-mais'); expect(m.$('.produto-detalhes')).toBeNull(); expect(m.$('.saiba-mais').textContent).toBe('Saiba mais');
    });
    test('produto vegano mostra "vegano"', () => expect(abre({ vm: Object.assign(vm(), { vegano: true, alergenos: [] }) }).m.texto()).toContain('vegano'));
    test('sem observação não mostra o bloco de observação', () => expect(abre({ vm: Object.assign(vm(), { observacao: '' }) }).m.$('.order-notes')).toBeNull());
    test('sem ingredientes avisa que a receita está vazia', () => expect(abre({ vm: Object.assign(vm(), { ficha: [], custoReceita: 0 }) }).m.texto()).toContain('Nenhum ingrediente na receita ainda.'));
    test('o estado aberto/fechado sobrevive à atualização dos dados do produto', () => {
      const { m } = abre(); m.scope.vm = vm(); m.scope.$digest(); expect(m.$('.produto-detalhes')).not.toBeNull();
    });
  });

  describe('quanto cada ingrediente custa na receita', () => {
    test('mostra quantidade, custo do ingrediente, gasto na receita e % do custo; sem estoque não inventa custo', () => {
      const { m } = abre(), l = m.$$('tr')[1].textContent.replace(/\s+/g, ' ');
      expect(l).toContain('R$ 0,0100/g'); expect(l).toContain('R$ 3,00'); expect(l).toContain('100%');
      const sem = m.$$('tr')[2].textContent.replace(/\s+/g, ' '); expect(sem).toContain('sem estoque'); expect(sem).not.toContain('R$');
    });
    test('resume a receita inteira e o custo por unidade', () => expect(abre().m.texto()).toContain('Receita inteira: R$ 3,00 · custo por unidade (÷ 6,00): R$ 0,50'));
    test('divide o custo entre os ingredientes (% do custo da receita)', () => {
      const { m } = abre({ vm: Object.assign(vm(), { custoReceita: 4, ficha: [{ insumoId: 'f', nome: 'Farinha', un: 'g', qtd: 300, custoUn: 0.01 }, { insumoId: 'c', nome: 'Cacau', un: 'g', qtd: 20, custoUn: 0.05 }] }) });
      expect(m.$$('td[data-r="% do custo"]').map(td => td.textContent.trim())).toEqual(['75%', '25%']);
      expect(m.$$('td[data-r="Gasto na receita"]').map(td => td.textContent.trim())).toEqual(['R$ 3,00', 'R$ 1,00']);
    });
    test('sem permissão de custos não há colunas de custo nem total', () => {
      const { m } = abre({ custos: false }), x = m.texto();
      ['Custo do ingrediente', 'Gasto na receita', '% do custo', 'Receita inteira:', 'sem estoque'].forEach(s => expect(x).not.toContain(s)); expect(linhas(m)).toEqual(['Farinha', 'Ovo']);
    });
  });

  describe('edição dos ingredientes', () => {
    test('quantidade editável; alterar e sair do campo emite on-quantidade', () => {
      const { m } = abre(); expect(m.$$('td input')[0].value).toBe('300'); m.digita('td input', '450'); m.sai('td input'); expect(m.scope.alterar).toHaveBeenCalledWith('f', 450);
    });
    test('quantidade zero não é emitida', () => { const { m } = abre(); m.digita('td input', '0'); m.sai('td input'); expect(m.scope.alterar).not.toHaveBeenCalled(); });
    test('Remover emite on-remover com o ingrediente', () => { const { m } = abre(); m.clica('td button.danger'); expect(m.scope.rem).toHaveBeenCalledWith('f'); });
    test('adicionar ingrediente emite on-adicionar e limpa o formulário', async () => {
      const { t, m } = abre(); m.escolhe('form [name=insumo]', 'Cacau (g)'); m.digita('form [name=qtd]', '50'); m.envia('form');
      expect(m.scope.add).toHaveBeenCalledWith('c', 50); await settle(t); expect(m.$('form [name=qtd]').value).toBe('');
    });
    test('adicionar sem ingrediente ou quantidade não emite', () => { const { m } = abre(); m.envia('form'); m.digita('form [name=qtd]', '5'); m.envia('form'); expect(m.scope.add).not.toHaveBeenCalled(); });
    test('sem permissão de editar: sem formulário, sem remover e campos travados', () => {
      const { m } = abre({ editar: false }); expect(m.$('form')).toBeNull(); expect(m.$$('td button')).toHaveLength(0); expect(m.$('td input').disabled).toBe(true);
    });
  });

  describe('produto', () => {
    test('Excluir emite on-excluir', () => { const { m } = monta(); m.clica('button.danger'); expect(m.scope.exc).toHaveBeenCalled(); });
    test('editar produto permite salvar nome, preço, rendimento e observação', async () => {
      const { t, m } = monta(); m.clica('button.s'); m.digita('.edit-inline label:nth-of-type(1) input', 'Brownie premium'); m.digita('.edit-inline label:nth-of-type(2) input', '8');
      m.digita('.edit-inline label:nth-of-type(3) input', '10'); m.digita('.edit-inline textarea', 'Nova descrição'); m.envia('.edit-inline'); await settle(t);
      expect(m.scope.edit).toHaveBeenCalledWith({ nome: 'Brownie premium', preco: 8, rend: 10, observacao: 'Nova descrição' });
    });
  });
});
