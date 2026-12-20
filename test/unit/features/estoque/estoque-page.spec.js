const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-estoque-page', () => {
  function monta(perfil = { papel: 'dono' }, secao = 'atual') {
    const t = cria(['taiste.estoque']);
    const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    const confirmacao = t.get('Confirmacao'); jest.spyOn(confirmacao, 'perguntar').mockResolvedValue(true);
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 500, tipo: 'Ingrediente' }); s('lotes', 'l1', { insumoId: 'f', qtd: 1000, qtdAtual: 1000, validade: '2026-12-10' }); s('custos', 'l1', { loteId: 'l1', custo: 0.01 });
    s('produtos', 'p1', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }] });
    t.get('Data').start();
    const m = montar(t, `<tz-estoque-page secao="${secao}"></tz-estoque-page>`);
    return { t, m, c: m.ctrl('tz-estoque-page', 'tzEstoquePage'), Aviso: t.get('Aviso'), confirmacao, achar: p => Object.keys(t.fb.dados).filter(k => k.startsWith(p)) };
  }

  test('mostra a navegação e apenas o conteúdo da seção de estoque atual', () => {
    const { m } = monta(); expect(m.$$('nav.subnav a')).toHaveLength(5); expect(m.$('tz-insumo-tabela')).not.toBeNull();
    ['tz-entrada-form', 'tz-saida-form', 'tz-insumo-form', 'tz-lotes-tabela'].forEach(c => expect(m.$(c)).toBeNull());
    expect(m.texto()).toContain('Farinha'); expect(m.texto()).toContain('R$ 0,01/g');
  });
  test('ordena históricos de entrada e saída por data e horário mais recente', () => {
    const { t, c } = monta(); const hoje = t.get('Util').hoje();
    t.fb.semear('lojas/L1/movimentos/entrada-cedo', { tipo: 'entrada', insumoId: 'f', data: hoje, criadoEm: 1000 });
    t.fb.semear('lojas/L1/movimentos/entrada-tarde', { tipo: 'entrada', insumoId: 'f', data: hoje, criadoEm: 2000 });
    t.fb.semear('lojas/L1/movimentos/saida-cedo', { tipo: 'saida', insumoId: 'f', data: hoje, criadoEm: 1000 });
    t.fb.semear('lojas/L1/movimentos/saida-tarde', { tipo: 'saida', insumoId: 'f', data: hoje, criadoEm: 2000 });
    t.root.$digest();
    expect(c.entradas.slice(0, 2).map(x => x.id)).toEqual(['entrada-tarde', 'entrada-cedo']);
    expect(c.saidas.map(x => x.id)).toEqual(['saida-tarde', 'saida-cedo']);
  });
  test('funcionário sem permissões extras não vê custos nem cadastro de item', () => {
    const { m } = monta({ papel: 'func', perms: { estoque: true } }); expect(m.$('tz-insumo-form')).toBeNull(); expect(m.texto()).not.toContain('Custo médio');
  });
  test('registrarCompra grava o lote e o custo e avisa', async () => {
    const { t, c, Aviso, achar } = monta(); const ok = []; c.registrarCompra({ insumoId: 'f', qtd: 500, total: 10, validade: '2026-12-30' }).then(r => ok.push(r)); await settle(t);
    expect(ok).toEqual([true]); expect(achar('lojas/L1/lotes/auto')).toHaveLength(1); expect(Aviso.msg).toBe('Compra registrada.');
  });
  test('registrarUso desconta e avisa (ok, acabando, acabou, insuficiente)', async () => {
    const { t, c, Aviso } = monta();
    c.registrarUso({ insumoId: 'f', qtd: 100, receitaId: 'p1' }); await settle(t); expect(Aviso.msg).toBe('Saída registrada para a receita Brownie.');
    c.registrarUso({ insumoId: 'f', qtd: 400, receitaId: 'p1' }); await settle(t); expect(Aviso.msg).toBe('Farinha está acabando: restam 500,00 g.');
    c.registrarUso({ insumoId: 'f', qtd: 500, receitaId: 'p1' }); await settle(t); expect(Aviso.msg).toBe('Farinha acabou.');
    c.registrarUso({ insumoId: 'f', qtd: 50, receitaId: 'p1' }); await settle(t); expect(Aviso.msg).toBe('Estoque insuficiente: faltaram 50,00 g de Farinha.');
  });
  test('cadastrarInsumo cria o item e o lote inicial; alérgenos viram lista', async () => {
    const { t, c, achar } = monta(); c.cadastrarInsumo({ nome: 'Cacau', tipo: 'Ingrediente', un: 'g', min: 100, fornecedor: 'Distribuidora', alerg: ' soja , ,glúten', vegano: true, qini: 2000, vini: 20, vlini: '2027-01-01' }); await settle(t);
    expect(t.fb.dados[achar('lojas/L1/insumos/auto')[0]]).toMatchObject({ nome: 'Cacau', min: 100, fornecedor: 'Distribuidora', alerg: ['soja', 'glúten'] });
    expect(t.fb.dados[achar('lojas/L1/lotes/auto')[0]]).toMatchObject({ qtd: 2000, validade: '2027-01-01' });
  });
  test('excluir ingrediente remove seus lotes dos avisos e da visão do estoque', async () => {
    const { t, c, m } = monta();
    t.fb.semear('lojas/L1/lotes/orfao', { insumoId: 'f', qtd: 50, qtdAtual: 50, validade: '2026-12-01' });
    await settle(t);
    expect(t.get('Data').lotesAtivos().map(l => l.id)).toContain('orfao');
    c.excluirInsumo({ id: 'f', nome: 'Farinha' }); await settle(t);
    expect(t.get('Data').temInsumo('f')).toBe(false);
    expect(t.get('Data').lotesAtivos()).toEqual([]);
    expect(t.get('Confirmacao').perguntar).toHaveBeenCalledWith(expect.objectContaining({ mensagem: expect.stringContaining('deixarão de entrar no financeiro') }));
  });
  test('erros do banco viram aviso e o formulário não é limpo (retorna false)', async () => {
    const { t, c, Aviso } = monta(); t.fb.Fb.fs.batch = () => ({ set() {}, update() {}, delete() {}, commit: () => Promise.reject({ code: 'permission-denied' }) });
    const r = []; c.registrarCompra({ insumoId: 'f', qtd: 1, total: 1 }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('Você não tem permissão para isso.');
  });
  test('salvarMinimo, excluir e descartar (com confirmação)', async () => {
    const { t, c, confirmacao } = monta();
    c.salvarMinimo({ id: 'f', min: '700' }); await settle(t);
    expect(t.fb.dados['lojas/L1/insumos/f'].min).toBe(700);
    confirmacao.perguntar.mockResolvedValueOnce(false); c.excluirInsumo({ id: 'f', nome: 'Farinha' }); await settle(t); expect(t.fb.dados['lojas/L1/insumos/f']).toBeDefined();
    c.descartarLote({ id: 'l1' }); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l1'].qtdAtual).toBe(0);
    c.excluirInsumo({ id: 'f', nome: 'Farinha' }); await settle(t); expect(t.fb.dados['lojas/L1/insumos/f']).toBeUndefined();
  });
  test('fluxo pela tela: preencher a saída e enviar desconta do estoque', async () => {
    const { t, m } = monta(undefined, 'saida'); const f = m.$('tz-saida-form form');
    m.escolhe('tz-saida-form [name=insumo]', 'Farinha (1000 g)'); m.digita('tz-saida-form [name=qtd]', '250'); m.escolhe('tz-saida-form [name=receita]', 'Brownie'); m.envia('tz-saida-form form'); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/l1'].qtdAtual).toBe(750); expect(f).toBeDefined();
  });
  test('editar item cadastrado reflete o novo nome, fornecedor e unidade no estoque', async () => {
    const { t, c } = monta(); await c.atualizarInsumo({ id: 'f' }, { nome: 'Farinha integral', marca: 'Moinho', fornecedor: 'Atacado', tipo: 'Ingrediente', un: 'g', min: 700, alergTexto: 'glúten', vegano: true }); await settle(t);
    expect(t.fb.dados['lojas/L1/insumos/f']).toMatchObject({ nome: 'Farinha integral', marca: 'Moinho', fornecedor: 'Atacado', un: 'g', min: 700, alerg: ['glúten'] });
    expect(t.get('EstoqueVm').insumos()[0]).toMatchObject({ nome: 'Farinha integral', fornecedor: 'Atacado', un: 'g' });
  });
  test('impede alterar a unidade enquanto existe saldo ou uma receita vinculada', async () => {
    const { t, c, Aviso } = monta(); const r = await c.atualizarInsumo({ id: 'f' }, { nome: 'Farinha', un: 'ml', min: 500 });
    expect(r).toBe(false); expect(t.fb.dados['lojas/L1/insumos/f'].un).toBe('g'); expect(Aviso.msg).toContain('Não altere a unidade');
  });
  afterEach(() => jest.restoreAllMocks());

  test('ajustarLote corrige o lote, avisa e devolve true; erro mostra a mensagem e devolve false', async () => {
    const { t, c, Aviso } = monta();
    expect(await c.ajustarLote({ id: 'l1' }, { qtdAtual: 400, validade: '2027-03-03', valor: '' })).toBe(true); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/l1']).toMatchObject({ qtdAtual: 400, validade: '2027-03-03' }); expect(Aviso.msg).toBe('Lote atualizado.');
    expect(await c.ajustarLote({ id: 'l1' }, { qtdAtual: 999999, validade: '' })).toBe(false); expect(Aviso.msg).toContain('não pode passar do que foi comprado');
  });
  test('na tela Estoque atual o painel Ajustar estoque corrige a validade e a quantidade de ponta a ponta', async () => {
    const { t, m } = monta(); t.fb.semear('lojas/L1/lotes/l1', { insumoId: 'f', qtd: 1000, qtdAtual: 1000, validade: '2026-12-10', data: '2026-12-01' }); t.root.$digest(); t.root.$digest();
    [...m.$$('button')].find(b => b.textContent.trim() === 'Ajustar estoque').click(); t.root.$digest();
    m.digita('.lotes-ajuste form input', '250', 0); m.digita('.lotes-ajuste form input', '20/03/2027', 1); m.envia('.lotes-ajuste form', 0); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/l1']).toMatchObject({ qtdAtual: 250, validade: '2027-03-20' });
  });
});
