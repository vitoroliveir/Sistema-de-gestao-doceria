const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-estoque-page', () => {
  let confirma;
  beforeEach(() => { confirma = jest.spyOn(window, 'confirm').mockReturnValue(true); });
  afterEach(() => confirma.mockRestore());

  function monta(perfil = { papel: 'dono' }) {
    const t = cria(['taiste.estoque']);
    const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 500, tipo: 'Ingrediente' }); s('lotes', 'l1', { insumoId: 'f', qtdAtual: 1000, validade: '2026-12-10' }); s('custos', 'l1', { loteId: 'l1', custo: 0.01 });
    t.get('Data').start();
    const m = montar(t, '<tz-estoque-page></tz-estoque-page>');
    return { t, m, c: m.ctrl('tz-estoque-page', 'tzEstoquePage'), Aviso: t.get('Aviso'), achar: p => Object.keys(t.fb.dados).filter(k => k.startsWith(p)) };
  }

  test('compõe a tela com os componentes e os dados', () => {
    const { m } = monta(); ['tz-entrada-form', 'tz-saida-form', 'tz-insumo-form', 'tz-insumo-tabela', 'tz-lotes-tabela'].forEach(c => expect(m.$(c)).not.toBeNull());
    expect(m.texto()).toContain('Farinha (1000 g)'); expect(m.texto()).toContain('R$ 0,01/g');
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
    c.registrarUso({ insumoId: 'f', qtd: 100 }); await settle(t); expect(Aviso.msg).toBe('Uso registrado.');
    c.registrarUso({ insumoId: 'f', qtd: 400 }); await settle(t); expect(Aviso.msg).toBe('Farinha está acabando: restam 500 g.');
    c.registrarUso({ insumoId: 'f', qtd: 500 }); await settle(t); expect(Aviso.msg).toBe('Farinha acabou.');
    c.registrarUso({ insumoId: 'f', qtd: 50 }); await settle(t); expect(Aviso.msg).toBe('Estoque insuficiente: faltaram 50 g de Farinha.');
  });
  test('cadastrarInsumo cria o item e o lote inicial; alérgenos viram lista', async () => {
    const { t, c, achar } = monta(); c.cadastrarInsumo({ nome: 'Cacau', tipo: 'Ingrediente', un: 'g', min: 100, alerg: ' soja , ,glúten', vegano: true, qini: 2000, vini: 20, vlini: '2027-01-01' }); await settle(t);
    expect(t.fb.dados[achar('lojas/L1/insumos/auto')[0]]).toMatchObject({ nome: 'Cacau', min: 100, alerg: ['soja', 'glúten'] });
    expect(t.fb.dados[achar('lojas/L1/lotes/auto')[0]]).toMatchObject({ qtd: 2000, validade: '2027-01-01' });
  });
  test('erros do banco viram aviso e o formulário não é limpo (retorna false)', async () => {
    const { t, c, Aviso } = monta(); t.fb.Fb.fs.batch = () => ({ set() {}, update() {}, delete() {}, commit: () => Promise.reject({ code: 'permission-denied' }) });
    const r = []; c.registrarCompra({ insumoId: 'f', qtd: 1, total: 1 }).then(x => r.push(x)); await settle(t);
    expect(r).toEqual([false]); expect(Aviso.msg).toBe('Você não tem permissão para isso.');
  });
  test('salvarMinimo, salvarValidade (ignora inválida), excluir e descartar (com confirmação)', async () => {
    const { t, c } = monta();
    c.salvarMinimo({ id: 'f', min: '700' }); c.salvarValidade({ id: 'l1', validade: '2026-12-31' }); c.salvarValidade({ id: 'l1', validade: undefined }); await settle(t);
    expect(t.fb.dados['lojas/L1/insumos/f'].min).toBe(700); expect(t.fb.dados['lojas/L1/lotes/l1'].validade).toBe('2026-12-31');
    confirma.mockReturnValueOnce(false); c.excluirInsumo({ id: 'f', nome: 'Farinha' }); await settle(t); expect(t.fb.dados['lojas/L1/insumos/f']).toBeDefined();
    c.descartarLote({ id: 'l1' }); await settle(t); expect(t.fb.dados['lojas/L1/lotes/l1'].qtdAtual).toBe(0);
    c.excluirInsumo({ id: 'f', nome: 'Farinha' }); await settle(t); expect(t.fb.dados['lojas/L1/insumos/f']).toBeUndefined();
  });
  test('fluxo pela tela: preencher a saída e enviar desconta do estoque', async () => {
    const { t, m } = monta(); const f = m.$$('form')[1];
    m.escolhe('tz-saida-form [name=insumo]', 'Farinha (1000 g)'); m.digita('tz-saida-form [name=qtd]', '250'); m.envia('tz-saida-form form'); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/l1'].qtdAtual).toBe(750); expect(f).toBeDefined();
  });
});
