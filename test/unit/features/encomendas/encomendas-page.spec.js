const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-encomendas-page', () => {
  function monta(perfil = { papel: 'dono' }, quadro = false, editarId = '') {
    const t = cria(['taiste.encomendas']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    jest.spyOn(t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('lotes', 'l', { insumoId: 'f', qtdAtual: 1000, validade: '2026-12-10' });
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }] });
    s('encomendas', 'e1', { cliente: 'Maria', entrega: '2026-12-20T14:30', status: 'pedido', baixado: false, consumo: [], sinal: 10, itens: [{ prodId: 'b', qtd: 12 }] });
    t.get('Data').start(); if (editarId) t.get('$location').path('/encomendas').search('editar', editarId);
    const m = montar(t, quadro ? '<tz-encomendas-page quadro="true"></tz-encomendas-page>' : '<tz-encomendas-page></tz-encomendas-page>');
    return { t, m, c: m.ctrl('tz-encomendas-page', 'tzEncomendasPage'), Aviso: t.get('Aviso') };
  }
  test('compõe formulário e lista com os dados', () => { const { m } = monta(); expect(m.$('tz-encomenda-form')).not.toBeNull(); expect(m.texto()).toContain('Maria'); expect(m.texto()).toContain('R$ 60,00'); });
  test('criar grava a encomenda como pedido', async () => {
    const { t, c, Aviso } = monta(); c.criar({ cliente: 'Zé', tel: '', entrega: '2026-12-25T10:00', sinal: '5', forma: 'pix', itens: [{ prodId: 'b', qtd: 2 }] }); await settle(t);
    const k = Object.keys(t.fb.dados).find(x => x.startsWith('lojas/L1/encomendas/auto')); expect(t.fb.dados[k]).toMatchObject({ cliente: 'Zé', status: 'pedido', sinal: 5 }); expect(t.fb.dados[k]).not.toHaveProperty('baixado');
    expect(Aviso.msg).toBe('Encomenda salva.');
  });
  test('editar encomenda salva os dados sem mexer no estoque', async () => {
    const { t, c } = monta(); c.iniciarEdicao({ id: 'e1' });
    await c.salvarEdicao({ cliente: 'Maria Silva', tel: '123', entrega: '2026-12-22T10:00', forma: 'pix', sinal: 5, observacoes: 'Retirar na loja', itens: [{ prodId: 'b', qtd: 2, preco: 5 }] }); await settle(t);
    expect(t.fb.dados['lojas/L1/encomendas/e1']).toMatchObject({ cliente: 'Maria Silva', total: 10, observacoes: 'Retirar na loja' });
    expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000); expect(c.pedidoEditando).toBeNull();
  });
  test('alterar quantidade no formulário grava nova quantidade e total no pedido', async () => {
    const { t, m, c } = monta(); c.iniciarEdicao({ id: 'e1' }); t.root.$digest(); t.root.$digest();
    m.digita('input[aria-label="Quantidade de Brownie"]', '5'); m.envia('tz-encomenda-form form'); await settle(t);
    expect(t.fb.dados['lojas/L1/encomendas/e1']).toMatchObject({ total: 25, itens: [{ prodId: 'b', qtd: 5 }] });
  });
  test('cancelar a encomenda que está em edição arquiva e limpa o formulário', async () => {
    const { t, m, c } = monta(); c.iniciarEdicao({ id: 'e1' }); t.root.$digest(); t.root.$digest();
    expect(m.$('[name=cliente]').value).toBe('Maria');
    await c.excluir({ id: 'e1', cliente: 'Maria' }); await settle(t);
    expect(t.fb.dados['lojas/L1/encomendas/e1']).toMatchObject({ status: 'cancelada' });
    expect(c.pedidoEditando).toBeNull(); expect(m.$('[name=cliente]').value).toBe(''); expect(m.$$('.order-edit-items input')).toHaveLength(0);
  });
  test('editar pelo quadro encaminha para a encomenda com o pedido selecionado', () => {
    const { t, c } = monta({ papel: 'dono' }, true); c.iniciarEdicao({ id: 'e1' });
    expect(t.get('$location').path()).toBe('/encomendas'); expect(t.get('$location').search().editar).toBe('e1');
  });
  test('rota de edição carrega o pedido selecionado no formulário acima da lista', () => {
    const { c, m } = monta({ papel: 'dono' }, false, 'e1');
    expect(c.pedidoEditando).toMatchObject({ id: 'e1', cliente: 'Maria' }); expect(m.$('#form-encomenda-edicao')).not.toBeNull();
    expect(m.ctrl('tz-encomenda-form', 'tzEncomendaForm').pedido.id).toBe('e1');
  });
  test('mudar o status da encomenda não altera o estoque', async () => {
    const { t, c } = monta(); c.mudarStatus('e1', 'em_producao'); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000);
    c.mudarStatus('e1', 'cancelada'); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000);
  });
  test('permite iniciar a produção mesmo sem saldo e não altera os lotes', async () => {
    const { t, c } = monta(); t.fb.semear('lojas/L1/lotes/l', { insumoId: 'f', qtdAtual: 100 }); t.root.$digest(); c.mudarStatus('e1', 'em_producao'); await settle(t);
    expect(t.fb.dados['lojas/L1/encomendas/e1'].status).toBe('em_producao'); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(100);
  });
  test('cancelar pede confirmação, arquiva o pedido e deixa o estoque intacto', async () => {
    const { t, c } = monta(); c.mudarStatus('e1', 'em_producao'); await settle(t); t.get('Confirmacao').perguntar.mockResolvedValueOnce(false); c.excluir({ id: 'e1', cliente: 'Maria' }); await settle(t); expect(t.fb.dados['lojas/L1/encomendas/e1']).toBeDefined();
    c.excluir({ id: 'e1', cliente: 'Maria' }); await settle(t); expect(t.fb.dados['lojas/L1/encomendas/e1']).toMatchObject({ status: 'cancelada' }); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000);
  });
  test('fluxo pela tela: trocar o status no seletor da lista', async () => {
    const { t, m } = monta(); m.escolhe('tz-encomenda-lista select', 'Pedido sendo feito'); await settle(t); expect(t.fb.dados['lojas/L1/encomendas/e1'].status).toBe('em_producao'); expect(t.fb.dados['lojas/L1/lotes/l'].qtdAtual).toBe(1000);
  });
  test('funcionário sem editar não vê o botão de excluir', () => expect(monta({ papel: 'func', perms: { encomendas: true } }).m.$$('tz-encomenda-lista button.danger')).toHaveLength(0));
  afterEach(() => jest.restoreAllMocks());
});
