const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-encomendas-page', () => {
  let confirma;
  beforeEach(() => { confirma = jest.spyOn(window, 'confirm').mockReturnValue(true); });
  afterEach(() => confirma.mockRestore());
  function monta(perfil = { papel: 'dono' }) {
    const t = cria(['taiste.encomendas']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('lotes', 'l', { insumoId: 'f', qtdAtual: 1000, validade: '2026-12-10' });
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }] });
    s('encomendas', 'e1', { cliente: 'Maria', entrega: '2026-12-20T14:30', status: 'pedido', baixado: false, consumo: [], sinal: 10, itens: [{ prodId: 'b', qtd: 12 }] });
    t.get('Data').start(); const m = montar(t, '<tz-encomendas-page></tz-encomendas-page>');
    return { t, m, c: m.ctrl('tz-encomendas-page', 'tzEncomendasPage'), Aviso: t.get('Aviso') };
  }
  test('compõe formulário e lista com os dados', () => { const { m } = monta(); expect(m.$('tz-encomenda-form')).not.toBeNull(); expect(m.texto()).toContain('Maria'); expect(m.texto()).toContain('R$ 60,00'); });
  test('criar grava a encomenda como pedido', async () => {
    const { t, c } = monta(); c.criar({ cliente: 'Zé', tel: '', entrega: '2026-12-25T10:00', sinal: '5', forma: 'pix', itens: [{ prodId: 'b', qtd: 2 }] }); await settle(t);
    const k = Object.keys(t.fb.dados).find(x => x.startsWith('lojas/L1/encomendas/auto')); expect(t.fb.dados[k]).toMatchObject({ cliente: 'Zé', status: 'pedido', baixado: false, sinal: 5 });
  });
  test('mudar para em produção baixa o estoque; mudar de volta devolve', async () => {
    const { t, c } = monta(); c.mudarStatus('e1', 'em_producao'); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(400);
    c.mudarStatus('e1', 'cancelada'); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000);
  });
  test('avisa quando o estoque não cobre a produção', async () => {
    const { t, c, Aviso } = monta(); t.fb.semear('lojas/L1/lotes/l', { insumoId: 'f', qtdAtual: 100 }); t.root.$digest(); c.mudarStatus('e1', 'em_producao'); await settle(t);
    expect(Aviso.msg).toBe('Estoque insuficiente para: Farinha.');
  });
  test('excluir pede confirmação e devolve o estoque se já baixou', async () => {
    const { t, c } = monta(); c.mudarStatus('e1', 'em_producao'); await settle(t); confirma.mockReturnValueOnce(false); c.excluir({ id: 'e1' }); await settle(t); expect(t.fb.dados['lojas/L1/encomendas/e1']).toBeDefined();
    c.excluir({ id: 'e1' }); await settle(t); expect(t.fb.dados['lojas/L1/encomendas/e1']).toBeUndefined(); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000);
  });
  test('fluxo pela tela: trocar o status no seletor da lista', async () => {
    const { t, m } = monta(); m.escolhe('tz-encomenda-lista select', 'Em produção'); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(400);
  });
  test('funcionário sem editar não vê o botão de excluir', () => expect(monta({ papel: 'func', perms: { encomendas: true } }).m.$$('tz-encomenda-lista button')).toHaveLength(0));
});
