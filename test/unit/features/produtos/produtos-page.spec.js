const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-produtos-page', () => {
  function monta(perfil = { papel: 'dono' }) {
    const t = cria(['taiste.produtos']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil; jest.spyOn(t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('insumos', 'o', { nome: 'Ovo', un: 'un' });
    s('produtos', 'p1', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }] }); t.get('Data').start();
    const m = montar(t, '<tz-produtos-page></tz-produtos-page>'); return { t, m, c: m.ctrl('tz-produtos-page', 'tzProdutosPage') };
  }
  const p1 = t => t.fb.dados['lojas/L1/produtos/p1'];

  test('lista os produtos em cards', () => { const { m } = monta(); expect(m.$$('tz-produto-card')).toHaveLength(1); expect(m.texto()).toContain('Brownie'); });
  test('funcionário sem editar não vê o formulário de novo produto', () => expect(monta({ papel: 'func', perms: { produtos: true } }).m.$('tz-produto-form')).toBeNull());
  test('criar grava produto com receita vazia e rendimento mínimo 1', async () => {
    const { t, c } = monta(); c.criar({ nome: 'Cookie', preco: '4.5' }); await settle(t);
    const k = Object.keys(t.fb.dados).find(x => x.startsWith('lojas/L1/produtos/auto')); expect(t.fb.dados[k]).toEqual({ nome: 'Cookie', preco: 4.5, rend: 1, ficha: [], observacao: '' });
  });
  test('editar os dados básicos atualiza o mesmo produto armazenado', async () => {
    const { t, c } = monta();
    await c.atualizarProduto('p1', { nome: 'Brownie família', preco: '7.5', rend: 8, observacao: 'Caixa grande' }); await settle(t);
    expect(p1(t)).toMatchObject({ nome: 'Brownie família', preco: 7.5, rend: 8, observacao: 'Caixa grande' });
  });
  test('adicionar ingrediente novo e trocar a quantidade de um existente', async () => {
    const { t, c } = monta(); c.adicionarIngrediente('p1', 'o', 2); await settle(t); expect(p1(t).ficha).toEqual([{ insumoId: 'f', qtd: 300 }, { insumoId: 'o', qtd: 2 }]);
    c.adicionarIngrediente('p1', 'f', 450); await settle(t); expect(p1(t).ficha).toEqual([{ insumoId: 'o', qtd: 2 }, { insumoId: 'f', qtd: 450 }]);
  });
  test('remover ingrediente e alterar quantidade', async () => {
    const { t, c } = monta(); c.alterarQuantidade('p1', 'f', 100); await settle(t); expect(p1(t).ficha).toEqual([{ insumoId: 'f', qtd: 100 }]);
    c.removerIngrediente('p1', 'f'); await settle(t); expect(p1(t).ficha).toEqual([]);
  });
  test('excluir pede confirmação', async () => {
    const { t, c } = monta(); t.get('Confirmacao').perguntar.mockResolvedValueOnce(false); c.excluir({ id: 'p1', nome: 'Brownie' }); await settle(t); expect(p1(t)).toBeDefined();
    c.excluir({ id: 'p1', nome: 'Brownie' }); await settle(t); expect(p1(t)).toBeUndefined();
  });
  test('erro do banco vira aviso e devolve false', async () => {
    const { t, c } = monta(); t.fb.Fb.fs.batch = undefined; const orig = t.fb.Fb.fs.collection;
    t.fb.Fb.fs.collection = n => { const col = orig(n); return n === 'lojas' ? { doc: id => ({ collection: cn => ({ doc: did => ({ set: () => Promise.reject({ code: 'permission-denied' }) }), add: () => Promise.reject({ code: 'permission-denied' }), onSnapshot: () => () => {} }) }) } : col; };
    const r = []; c.criar({ nome: 'X', preco: 1 }).then(x => r.push(x)); await settle(t); expect(r).toEqual([false]); expect(t.get('Aviso').msg).toBe('Você não tem permissão para isso.');
  });
  afterEach(() => jest.restoreAllMocks());

  describe('cadastro de produto já com a receita', () => {
    const novos = t => Object.entries(t.fb.dados).filter(([k, v]) => k.includes('/produtos/') && !k.endsWith('/p1')).map(([, v]) => v);

    test('grava os ingredientes junto com o produto, e o cartão novo já mostra o gasto por ingrediente', async () => {
      const { t, m, c } = monta();
      t.fb.semear('lojas/L1/lotes/l1', { insumoId: 'f', qtd: 1000, qtdAtual: 1000, validade: '' }); t.fb.semear('lojas/L1/custos/l1', { loteId: 'l1', custo: 0.01 }); t.root.$digest();
      expect(await c.criar({ nome: 'Cookie', preco: 7, rend: 20, ficha: [{ insumoId: 'f', qtd: '400' }, { insumoId: 'o', qtd: 3 }] })).toBe(true); await settle(t);
      expect(novos(t)[0]).toMatchObject({ nome: 'Cookie', preco: 7, rend: 20, ficha: [{ insumoId: 'f', qtd: 400 }, { insumoId: 'o', qtd: 3 }] });
      const cartao = c.cards.find(x => x.nome === 'Cookie'); expect(cartao.ficha.map(f => f.nome)).toEqual(['Farinha', 'Ovo']); expect(cartao.custoReceita).toBeCloseTo(4, 6);   // 400 g × R$ 0,01; o ovo está sem estoque
      expect(m.$$('tz-produto-card')).toHaveLength(2);
    });
    test('linhas totalmente em branco são ignoradas', async () => {
      const { t, c } = monta(); expect(await c.criar({ nome: 'Pão', preco: 4, ficha: [{}, { insumoId: '', qtd: '' }, { insumoId: 'f', qtd: 100 }] })).toBe(true); await settle(t);
      expect(novos(t)[0].ficha).toEqual([{ insumoId: 'f', qtd: 100 }]);
    });
    test.each([
      ['ingrediente sem quantidade', [{ insumoId: 'f' }]], ['quantidade sem ingrediente', [{ qtd: 5 }]], ['quantidade zero', [{ insumoId: 'f', qtd: 0 }]],
      ['quantidade negativa', [{ insumoId: 'f', qtd: -2 }]], ['ingrediente repetido', [{ insumoId: 'f', qtd: 1 }, { insumoId: 'f', qtd: 2 }]], ['ingrediente que não existe', [{ insumoId: 'fantasma', qtd: 1 }]]
    ])('recusa %s e não grava o produto', async (_, ficha) => {
      const { t, c } = monta(); const Aviso = t.get('Aviso');
      expect(await c.criar({ nome: 'Torta', preco: 9, ficha })).toBe(false); await settle(t); expect(novos(t)).toHaveLength(0); expect(Aviso.msg).toContain('Confira os ingredientes');
    });
    test('as regras do produto continuam valendo (nome, preço, rendimento) mesmo com ingredientes', async () => {
      const { t, c } = monta(); expect(await c.criar({ nome: '', preco: 5, ficha: [{ insumoId: 'f', qtd: 1 }] })).toBe(false); expect(await c.criar({ nome: 'X', preco: -1, ficha: [] })).toBe(false); expect(novos(t)).toHaveLength(0);
    });
    test('a tela oferece os ingredientes do estoque no formulário de novo produto', () => {
      const { m } = monta(); m.clica('tz-produto-form .ficha-form > .s'); expect([...m.$$('tz-produto-form .ficha-linha select option')].map(o => o.textContent)).toEqual(expect.arrayContaining(['Farinha (g)', 'Ovo (un)']));
    });
    test('quem não vê custos não recebe os valores nos cartões nem no formulário', () => {
      const { m } = monta({ papel: 'func', perms: { produtos: true, editar: true } }); m.clica('tz-produto-card .saiba-mais'); expect(m.texto()).not.toContain('Gasto na receita');
      m.clica('tz-produto-form .ficha-form > .s'); expect(m.$('.ficha-custo')).toBeNull();
    });
  });
});
