// Um teste por regra de docs/regras-de-negocio.md (RN-01 … RN-56). Usa os serviços e telas reais com o Firebase em memória.
// As regras marcadas "(Firestore)" são conferidas também no texto de firestore.rules (sem emulador, só verificação estática).
const fs = require('fs');
const path = require('path');
const { carrega, cria, settle, montar } = require('../helpers/injector');
const { regrasDoProjeto, tentar } = require('../helpers/auditoria-regras');
carrega();

const regras = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
const doc = c => 'lojas/L1/' + c;
const bloco = nome => { const i = regras.indexOf('match /lojas/{l}/' + nome); return regras.slice(i, regras.indexOf('\n    }', i)); };

function loja(perfil = { papel: 'dono', nome: 'Dona' }) {
  const t = cria(['taiste.encomendas', 'taiste.estoque', 'taiste.produtos', 'taiste.financeiro', 'taiste.equipe']);
  const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
  const s = (c, id, o) => t.fb.semear(doc(c + '/' + id), o);
  s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 0 }); s('insumos', 'c', { nome: 'Cacau', un: 'g', min: 0 });
  s('lotes', 'f1', { insumoId: 'f', qtd: 1000, qtdAtual: 1000, validade: '2027-06-01', data: t.get('Util').hoje() }); s('custos', 'f1', { loteId: 'f1', custo: 0.01 });
  s('lotes', 'c1', { insumoId: 'c', qtd: 1000, qtdAtual: 1000, validade: '2027-06-01', data: t.get('Util').hoje() }); s('custos', 'c1', { loteId: 'c1', custo: 0.05 });
  s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 300 }, { insumoId: 'c', qtd: 200 }] });
  s('produtos', 'caro', { nome: 'Bolo', preco: 19.9, rend: 1, ficha: [] });
  s('encomendas', 'e1', { cliente: 'Maria', entrega: '2026-12-20T10:00', forma: 'pix', status: 'pedido', sinal: 0, total: 10, itens: [{ prodId: 'b', qtd: 2, preco: 5, nome: 'Brownie' }], comentarios: [] });
  t.get('Data').start(); t.root.$digest();
  return {
    t, Producao: t.get('Producao'), Est: t.get('Est'), Data: t.get('Data'), Db: t.get('Db'), Aviso: t.get('Aviso'),
    dados: t.fb.dados, enc: () => t.fb.dados[doc('encomendas/e1')], lote: id => t.fb.dados[doc('lotes/' + id)].qtdAtual,
    chaves: p => Object.keys(t.fb.dados).filter(k => k.startsWith(doc(p))),
    // roda uma promessa e devolve { r, erro } depois de assentar os digests
    async roda(p) { let r, erro; p.then(x => { r = x; }, e => { erro = e; }); await settle(t); return { r, erro }; }
  };
}
const pedidoValido = (extra = {}) => Object.assign({ cliente: 'Ana', entrega: '2026-12-24T15:30', forma: 'pix', sinal: 0, itens: [{ prodId: 'b', qtd: 1 }] }, extra);

describe('Produtos e receitas', () => {
  test('RN-01 produto exige nome, preço ≥ 0 e rendimento ≥ 1 (vazio vale 1), ao criar e ao editar', async () => {
    const L = loja(); const m = montar(L.t, '<tz-produtos-page></tz-produtos-page>'); const c = m.ctrl('tz-produtos-page', 'tzProdutosPage');
    const antes = L.chaves('produtos/').length;
    for (const ruim of [{ nome: '  ', preco: 5 }, { nome: 'X', preco: -1 }, { nome: 'X' }, { nome: 'X', preco: 5, rend: 0.5 }, { nome: 'X', preco: 'abc' }]) {
      expect(await c.criar(ruim)).toBe(false);
    }
    expect(L.chaves('produtos/')).toHaveLength(antes);
    await L.roda(c.criar({ nome: 'Cookie', preco: 0 })); await settle(L.t);
    expect(Object.values(L.dados).find(d => d.nome === 'Cookie')).toMatchObject({ preco: 0, rend: 1 });
    expect(await c.atualizarProduto('b', { nome: 'Brownie', preco: 5, rend: 0.5 })).toBe(false);
    expect(await c.atualizarProduto('b', { nome: '', preco: 5, rend: 6 })).toBe(false);
    expect(L.dados[doc('produtos/b')].rend).toBe(6);
  });

  test('RN-02 custo da receita = Σ quantidade × custo médio; por unidade = total ÷ rendimento', () => {
    const { Data } = loja(); const p = Data.produto('b');
    expect(Data.custoReceita(p)).toBeCloseTo(300 * 0.01 + 200 * 0.05, 6);
    expect(Data.custoProd(p)).toBeCloseTo(13 / 6, 6);
  });

  test('RN-03 custo médio é ponderado pelo saldo dos lotes e some com o insumo excluído', async () => {
    const L = loja();
    L.t.fb.semear(doc('lotes/f1'), { insumoId: 'f', qtd: 500, qtdAtual: 500 }); L.t.fb.semear(doc('custos/f1'), { loteId: 'f1', custo: 0.01 });
    L.t.fb.semear(doc('lotes/f2'), { insumoId: 'f', qtd: 1500, qtdAtual: 1500 }); L.t.fb.semear(doc('custos/f2'), { loteId: 'f2', custo: 0.03 });
    L.t.fb.semear(doc('lotes/f3'), { insumoId: 'f', qtd: 900, qtdAtual: 0 }); L.t.fb.semear(doc('custos/f3'), { loteId: 'f3', custo: 9 }); // sem saldo: ignorado
    L.t.root.$digest();
    expect(L.Data.custoMedio('f')).toBeCloseTo((500 * 0.01 + 1500 * 0.03) / 2000, 6);
    await L.roda(L.Db.del('insumos', 'f')); expect(L.Data.custoMedio('f')).toBe(0);
  });
});

describe('Encomendas', () => {
  test('RN-04 exige cliente, entrega válida, pagamento permitido e item existente com quantidade > 0', async () => {
    const L = loja();
    const ruins = [pedidoValido({ cliente: ' ' }), pedidoValido({ entrega: '' }), pedidoValido({ entrega: '2026-02-31T10:00' }), pedidoValido({ entrega: '2026-12-24T25:00' }),
      pedidoValido({ forma: 'boleto' }), pedidoValido({ itens: [] }), pedidoValido({ itens: [{ prodId: 'nao-existe', qtd: 1 }] }), pedidoValido({ itens: [{ prodId: 'b', qtd: 0 }] }), pedidoValido({ itens: [{ prodId: 'b', qtd: -2 }] })];
    for (const d of ruins) expect((await L.roda(L.Producao.criar(d))).erro).toBeDefined();
    expect(L.chaves('encomendas/')).toHaveLength(1);
    for (const forma of ['pix', 'cartao', 'dinheiro', 'fiado']) expect((await L.roda(L.Producao.criar(pedidoValido({ forma })))).erro).toBeUndefined();
  });

  test('RN-05 usa o preço do catálogo na criação; pedido antigo segue editável mesmo com produto excluído ou preço alterado', async () => {
    const L = loja();
    const { r } = await L.roda(L.Producao.criar(pedidoValido({ itens: [{ prodId: 'b', qtd: 2, preco: 0.01 }] })));
    expect(L.dados[doc('encomendas/' + r.id)]).toMatchObject({ total: 10, itens: [{ prodId: 'b', qtd: 2, preco: 5, nome: 'Brownie' }] });
    L.t.fb.semear(doc('produtos/b'), { nome: 'Brownie', preco: 9, rend: 6, ficha: [] }); L.t.root.$digest();
    expect(L.Data.totalEnc(L.dados[doc('encomendas/' + r.id)])).toBe(10);
    await L.roda(L.Db.del('produtos', 'b'));
    const edit = await L.roda(L.Producao.editar(r.id, Object.assign(pedidoValido({ cliente: 'Ana Maria' }), { itens: L.dados[doc('encomendas/' + r.id)].itens })));
    expect(edit.erro).toBeUndefined();
    expect(L.dados[doc('encomendas/' + r.id)]).toMatchObject({ cliente: 'Ana Maria', total: 10, itens: [{ prodId: 'b', preco: 5, nome: 'Brownie' }] });
  });

  test('RN-06 total em centavos e sinal entre 0 e o total, inclusive (100% adiantado vale)', async () => {
    const L = loja(); const bolo = sinal => pedidoValido({ itens: [{ prodId: 'caro', qtd: 3 }], sinal });
    expect(19.9 * 3).not.toBe(59.7); // o ponto flutuante erra aqui; o sistema trabalha em centavos
    const ok = await L.roda(L.Producao.criar(bolo(59.7)));
    expect(ok.erro).toBeUndefined(); expect(L.dados[doc('encomendas/' + ok.r.id)]).toMatchObject({ total: 59.7, sinal: 59.7 });
    for (const sinal of [59.71, -1, 'abc']) expect((await L.roda(L.Producao.criar(bolo(sinal)))).erro.message).toContain('sinal');
    expect((await L.roda(L.Producao.criar(bolo(0)))).erro).toBeUndefined();
    expect((await L.roda(L.Producao.criar(bolo('')))).erro).toBeUndefined();
  });

  test('RN-07 nenhuma etapa da encomenda mexe no estoque', async () => {
    const L = loja();
    for (const e of ['em_producao', 'pronta', 'entregue', 'pedido', 'cancelada', 'pedido']) await L.roda(L.Producao.mudarStatus('e1', e));
    expect([L.lote('f1'), L.lote('c1')]).toEqual([1000, 1000]);
    expect(L.chaves('movimentos/').filter(k => L.dados[k].tipo === 'saida' || L.dados[k].tipo === 'entrada')).toHaveLength(0);
  });

  test('RN-08 o quadro é livre entre todas as etapas e recusa etapa desconhecida', async () => {
    const etapas = ['pedido', 'em_producao', 'pronta', 'entregue', 'cancelada'];
    for (const de of etapas) for (const para of etapas) {
      const L = loja(); L.t.fb.semear(doc('encomendas/e1'), Object.assign({}, L.enc(), { status: de, ...(de === 'entregue' ? { dataFinanceiro: '2026-12-20', finalizadoEm: 1, valorFinanceiro: 10 } : {}) })); L.t.root.$digest();
      expect((await L.roda(L.Producao.mudarStatus('e1', para))).erro).toBeUndefined(); expect(L.enc().status).toBe(para);
    }
    const L = loja(); const r = await L.roda(L.Producao.mudarStatus('e1', 'voando'));
    expect(r.erro.message).toContain('etapa válida'); expect(L.enc().status).toBe('pedido');
    expect((await L.roda(L.Producao.mudarStatus('nada', 'pronta'))).erro.message).toBe('Encomenda não encontrada.');
  });

  test('RN-09 entregar lança uma única receita (<pedido>-receita) com o total e a data de hoje', async () => {
    const L = loja(); const hoje = L.t.get('Util').hoje();
    await L.roda(L.Producao.mudarStatus('e1', 'entregue')); await L.roda(L.Producao.mudarStatus('e1', 'entregue'));
    expect(L.chaves('movimentos/').filter(k => L.dados[k].tipo === 'receita')).toEqual([doc('movimentos/e1-receita')]);
    expect(L.dados[doc('movimentos/e1-receita')]).toMatchObject({ tipo: 'receita', valor: 10, data: hoje, encomendaId: 'e1' });
    expect(L.enc()).toMatchObject({ status: 'entregue', valorFinanceiro: 10, dataFinanceiro: hoje });
  });

  test('RN-10 reabrir remove a receita; pedido e receita mudam juntos (nunca meio gravado)', async () => {
    const L = loja();
    await L.roda(L.Producao.mudarStatus('e1', 'entregue'));
    await L.roda(L.Producao.mudarStatus('e1', 'em_producao'));
    expect(L.enc()).toMatchObject({ status: 'em_producao', dataFinanceiro: null, finalizadoEm: null, valorFinanceiro: null });
    expect(L.dados[doc('movimentos/e1-receita')]).toBeUndefined();
    // se a receita não puder ser gravada, o pedido NÃO fica entregue
    L.t.fb.proibir(/movimentos\/e1-receita$/);
    const falha = await L.roda(L.Producao.mudarStatus('e1', 'entregue'));
    expect(falha.erro.code).toBe('permission-denied'); expect(L.enc().status).toBe('em_producao');
  });

  test('RN-10 se a receita não puder ser apagada, o pedido continua entregue', async () => {
    const L = loja(); await L.roda(L.Producao.mudarStatus('e1', 'entregue'));
    L.t.fb.proibir(/movimentos\/e1-receita$/);
    const falha = await L.roda(L.Producao.mudarStatus('e1', 'pronta'));
    expect(falha.erro).toBeDefined(); expect(L.enc().status).toBe('entregue'); expect(L.dados[doc('movimentos/e1-receita')]).toBeDefined();
  });

  test('RN-11 entregue não é editado nem excluído; excluir só arquiva e nada é apagado', async () => {
    const L = loja();
    await L.roda(L.Producao.excluir('e1'));
    expect(L.enc()).toMatchObject({ status: 'cancelada' }); expect(typeof L.enc().canceladaEm).toBe('number');
    await L.roda(L.Producao.mudarStatus('e1', 'entregue'));
    expect((await L.roda(L.Producao.excluir('e1'))).erro.message).toContain('preservar o histórico financeiro');
    expect((await L.roda(L.Producao.editar('e1', pedidoValido()))).erro.message).toContain('não pode ser alterado');
    expect(L.enc().status).toBe('entregue');
  });

  test('RN-12 comentários simultâneos não se sobrescrevem', async () => {
    const L = loja({ papel: 'dono', nome: 'Dona' }); const m = montar(L.t, '<tz-encomendas-page></tz-encomendas-page>'); const c = m.ctrl('tz-encomendas-page', 'tzEncomendasPage');
    await Promise.all([c.comentar('e1', 'primeiro'), c.comentar('e1', 'segundo')]); await settle(L.t);
    expect(L.enc().comentarios.map(x => x.texto).sort()).toEqual(['primeiro', 'segundo']);
    await L.roda(L.Producao.mudarStatus('e1', 'entregue')); await c.comentar('e1', 'depois de entregue'); await settle(L.t);
    expect(L.enc().comentarios).toHaveLength(3);
  });
});

describe('Estoque', () => {
  test('RN-14 compra valida quantidade e valor e grava lote, custo e entrada juntos', async () => {
    const L = loja(); const n = L.chaves('lotes/').length, mov = L.chaves('movimentos/').length;
    for (const ruim of [{ qtd: 0, total: 5 }, { qtd: -1, total: 5 }, { qtd: 'abc', total: 5 }, { qtd: 10, total: -1 }, { qtd: 10, total: 'abc' }]) {
      expect((await L.roda(L.Est.comprar(Object.assign({ insumoId: 'f' }, ruim)))).erro).toBeDefined();
    }
    expect(L.chaves('lotes/')).toHaveLength(n); expect(L.chaves('movimentos/')).toHaveLength(mov);
    await L.roda(L.Est.comprar({ insumoId: 'f', qtd: 200, total: 10, validade: '2027-01-01' }));
    const lote = L.chaves('lotes/').find(k => L.dados[k].qtd === 200), id = lote.split('/').pop();
    expect(L.dados[lote]).toMatchObject({ qtd: 200, qtdAtual: 200 }); expect(L.dados[doc('custos/' + id)].custo).toBeCloseTo(0.05, 6);
    expect(Object.values(L.dados).find(d => d.tipo === 'entrada' && d.loteId === id)).toMatchObject({ quantidade: 200, valor: 10 });
    expect((await L.roda(L.Est.comprar({ insumoId: 'f', qtd: 5, total: 0 }))).erro).toBeUndefined(); // brinde/doação: valor 0 é válido
  });

  test('RN-15 saída usa FEFO: vence primeiro sai primeiro, sem validade por último', async () => {
    const L = loja();
    L.t.fb.semear(doc('lotes/f1'), { insumoId: 'f', qtd: 500, qtdAtual: 500, validade: '2027-03-01' });
    L.t.fb.semear(doc('lotes/f2'), { insumoId: 'f', qtd: 500, qtdAtual: 500, validade: '2027-01-01' });
    L.t.fb.semear(doc('lotes/f3'), { insumoId: 'f', qtd: 500, qtdAtual: 500, validade: '' }); L.t.root.$digest();
    await L.roda(L.Est.usar('f', 700));
    expect([L.lote('f2'), L.lote('f1'), L.lote('f3')]).toEqual([0, 300, 500]);
  });

  test('RN-16 saída exige quantidade > 0 e item existente', async () => {
    const L = loja(); const mov = L.chaves('movimentos/').length;
    for (const q of [0, -3, 'abc', null]) expect((await L.roda(L.Est.usar('f', q))).erro).toBeDefined();
    expect((await L.roda(L.Est.usar('nao-existe', 5))).erro.message).toContain('não encontrado');
    expect(L.chaves('movimentos/')).toHaveLength(mov); expect(L.lote('f1')).toBe(1000);
  });

  test('RN-17 saldo nunca fica negativo: baixa o que há e registra só o que saiu', async () => {
    const L = loja(); const { r } = await L.roda(L.Est.usar('f', 1500));
    expect(r.falta).toBe(500); expect(L.lote('f1')).toBe(0);
    expect(L.dados[doc('movimentos/' + r.id)]).toMatchObject({ quantidade: 1000, solicitada: 1500 });
    expect((await L.roda(L.Est.usar('f', 10))).r.falta).toBe(10); expect(L.lote('f1')).toBe(0);
  });

  test('RN-18 editar saída reajusta lotes e recusa sem saldo; excluir devolve ao lote', async () => {
    const L = loja(); const { r } = await L.roda(L.Est.usar('f', 400)); const mov = () => Object.assign({ id: r.id }, L.dados[doc('movimentos/' + r.id)]);
    expect(L.lote('f1')).toBe(600);
    await L.roda(L.Est.editarUso(mov(), { quantidade: 250 })); expect(L.lote('f1')).toBe(750);
    const recusa = await L.roda(L.Est.editarUso(mov(), { quantidade: 5000 }));
    expect(recusa.erro.message).toContain('saldo suficiente'); expect(L.lote('f1')).toBe(750); expect(L.dados[doc('movimentos/' + r.id)].quantidade).toBe(250);
    await L.roda(L.Est.removerUso(mov())); expect(L.lote('f1')).toBe(1000); expect(L.dados[doc('movimentos/' + r.id)]).toBeUndefined();
  });

  test('RN-19 compra: não baixa de quantidade abaixo do consumido; só exclui se nada foi consumido', async () => {
    const L = loja(); await L.roda(L.Est.comprar({ insumoId: 'f', qtd: 100, total: 10 }));
    const lid = L.chaves('lotes/').find(k => L.dados[k].qtd === 100).split('/').pop();
    const entrada = () => Object.assign({ id: Object.keys(L.dados).find(k => L.dados[k].tipo === 'entrada' && L.dados[k].loteId === lid).split('/').pop() }, Object.values(L.dados).find(d => d.tipo === 'entrada' && d.loteId === lid));
    // consome o lote de 100 junto com o de 1000 (FEFO: ambos têm validade; zera um deles)
    L.t.fb.semear(doc('lotes/' + lid), Object.assign({}, L.dados[doc('lotes/' + lid)], { qtdAtual: 30, validade: '2026-01-01' })); L.t.root.$digest();
    expect((await L.roda(L.Est.editarCompra(entrada(), { quantidade: 50, valor: 5 }))).erro.message).toContain('já saiu');
    expect((await L.roda(L.Est.removerCompra(entrada()))).erro.message).toContain('consumida');
    L.t.fb.semear(doc('lotes/' + lid), Object.assign({}, L.dados[doc('lotes/' + lid)], { qtdAtual: 100 })); L.t.root.$digest();
    expect((await L.roda(L.Est.editarCompra(entrada(), { quantidade: 120, valor: 12 }))).erro).toBeUndefined();
    expect(L.dados[doc('lotes/' + lid)]).toMatchObject({ qtd: 120, qtdAtual: 120 });
    await L.roda(L.Est.removerCompra(entrada()));
    expect(L.dados[doc('lotes/' + lid)]).toBeUndefined(); expect(L.dados[doc('custos/' + lid)]).toBeUndefined();
  });

  test('RN-19 corrigir a data de uma compra muda o dia no lote e, portanto, no financeiro', async () => {
    const L = loja(); await L.roda(L.Est.comprar({ insumoId: 'f', qtd: 100, total: 10 }));
    const lid = L.chaves('lotes/').find(k => L.dados[k].qtd === 100).split('/').pop();
    const entrada = Object.entries(L.dados).find(([, v]) => v.tipo === 'entrada' && v.loteId === lid);
    await L.roda(L.Est.editarCompra(Object.assign({ id: entrada[0].split('/').pop() }, entrada[1]), { quantidade: 100, valor: 10, data: '2026-01-15' }));
    expect(L.dados[doc('lotes/' + lid)].data).toBe('2026-01-15'); expect(entrada[1] && L.dados[entrada[0]].data).toBe('2026-01-15');
    expect(L.t.get('Analise').mensal(true).mapa['2026-01'].compras).toBeCloseTo(10, 6);
  });

  test('RN-20 unidade só muda sem saldo e sem receita; RN-22 descartar lote zera o saldo', async () => {
    const L = loja(); const m = montar(L.t, '<tz-estoque-page secao="atual"></tz-estoque-page>'); const c = m.ctrl('tz-estoque-page', 'tzEstoquePage');
    jest.spyOn(L.t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    const base = { nome: 'Farinha', un: 'kg', min: 0, tipo: 'Ingrediente', vegano: true };
    expect(await c.atualizarInsumo({ id: 'f' }, base)).toBe(false); expect(L.dados[doc('insumos/f')].un).toBe('g'); // tem saldo e receita
    await c.descartarLote({ id: 'f1' }); await settle(L.t); expect(L.lote('f1')).toBe(0);
    await L.roda(L.Db.set('produtos', 'b', { ficha: [] }));
    expect(await c.atualizarInsumo({ id: 'f' }, base)).toBe(false.constructor(true)); await settle(L.t);
    expect(L.dados[doc('insumos/f')].un).toBe('kg');
  });

  test('RN-21 insumo excluído deixa de compor saldo, custo, validade e compras', async () => {
    const L = loja(); const Alertas = L.t.get('Alertas');
    L.t.fb.semear(doc('lotes/f1'), { insumoId: 'f', qtd: 1000, qtdAtual: 1000, validade: '2000-01-01', data: L.t.get('Util').hoje() }); L.t.root.$digest();
    expect(Alertas.vencendo(30).map(a => a.id)).toContain('f1');
    await L.roda(L.Db.del('insumos', 'f'));
    expect(L.Data.saldo('f')).toBe(0); expect(L.Data.custoMedio('f')).toBe(0); expect(Alertas.vencendo(30).map(a => a.id)).not.toContain('f1');
    expect(L.dados[doc('lotes/f1')]).toBeDefined(); // documento preservado para rastreabilidade
  });
});

describe('Financeiro', () => {
  function financeiro(perfil) {
    const L = loja(perfil); const hoje = L.t.get('Util').hoje();
    const m = montar(L.t, '<tz-financeiro-page></tz-financeiro-page>');
    return Object.assign(L, { hoje, c: m.ctrl('tz-financeiro-page', 'tzFinanceiroPage'), m });
  }

  test('RN-24 / RN-25 resultado = vendas − compras − despesas (pode ser negativo); datas por origem', async () => {
    const L = financeiro(); const { c, hoje } = L;
    L.t.fb.semear(doc('encomendas/e1'), { cliente: 'Maria', status: 'entregue', total: 100, valorFinanceiro: 100, dataFinanceiro: hoje, finalizadoEm: 1, itens: [], entrega: '2000-01-01T10:00' });
    L.t.fb.semear(doc('movimentos/d1'), { tipo: 'despesa', descricao: 'Aluguel', valor: 300, data: hoje, criadoEm: 1 });
    L.t.fb.semear(doc('lotes/f1'), { insumoId: 'f', qtd: 50, qtdAtual: 50, data: hoje }); L.t.fb.semear(doc('custos/f1'), { loteId: 'f1', custo: 1 });
    L.t.fb.semear(doc('lotes/c1'), { insumoId: 'c', qtd: 10, qtdAtual: 10, data: '2000-01-01' }); // compra fora do período
    L.t.root.$digest();
    expect(c.resumo).toMatchObject({ receitas: 100, despesas: 300, compras: 50, resultado: -250 });
    const tipos = c.lancamentos.map(x => x.tipo + ':' + x.data); expect(tipos).toEqual(expect.arrayContaining(['receita:' + hoje, 'despesa:' + hoje, 'compra:' + hoje]));
  });

  test('RN-26 despesa exige descrição e valor > 0', async () => {
    const L = financeiro(); const { c } = L; const n = () => Object.values(L.dados).filter(d => d.tipo === 'despesa').length;
    c.novaDespesa = { descricao: '', valor: 10 }; c.salvarDespesa(); c.novaDespesa = { descricao: 'Luz', valor: 0 }; c.salvarDespesa(); c.novaDespesa = { descricao: 'Luz', valor: -5 }; c.salvarDespesa(); await settle(L.t);
    expect(n()).toBe(0);
    c.novaDespesa = { descricao: 'Luz', valor: 80 }; c.salvarDespesa(); await settle(L.t);
    expect(n()).toBe(1);
  });

  test('RN-27 despesa manual edita/exclui; receita de encomenda não', async () => {
    const L = financeiro(); const { c, hoje } = L;
    L.t.fb.semear(doc('movimentos/d1'), { tipo: 'despesa', descricao: 'Luz', valor: 80, data: hoje, criadoEm: 1 });
    L.t.fb.semear(doc('movimentos/e9-receita'), { tipo: 'receita', descricao: 'Encomenda', valor: 10, data: hoje, encomendaId: 'e9', criadoEm: 1 }); L.t.root.$digest();
    const d1 = c.lancamentos.find(x => x.id === 'd1'); const venda = Object.assign({ origem: 'movimento' }, L.dados[doc('movimentos/e9-receita')], { id: 'e9-receita' });
    expect(c.podeAcoesLancamento(d1)).toBe(true); expect(c.podeAcoesLancamento(venda)).toBe(false);
    d1.edicao = { descricao: 'Luz', valor: -1, data: hoje }; expect(c.salvarEdicaoLancamento(d1)).toBe(false);
    d1.edicao = { descricao: 'Luz', valor: 90, data: '2026-02-31' }; expect(c.salvarEdicaoLancamento(d1)).toBe(false);
    d1.edicao = { descricao: 'Luz', valor: 90, data: hoje }; await L.roda(c.salvarEdicaoLancamento(d1)); expect(L.dados[doc('movimentos/d1')].valor).toBe(90);
    jest.spyOn(L.t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    c.excluirLancamento(venda); await settle(L.t); expect(L.dados[doc('movimentos/e9-receita')]).toBeDefined();
    c.excluirLancamento(d1); await settle(L.t); expect(L.dados[doc('movimentos/d1')]).toBeUndefined();
  });

  test('RN-28 o sinal não vira lançamento; a venda entra pelo total na entrega', async () => {
    const L = loja(); const { r } = await L.roda(L.Producao.criar(pedidoValido({ itens: [{ prodId: 'b', qtd: 2 }], sinal: 4 })));
    expect(L.chaves('movimentos/').filter(k => L.dados[k].tipo === 'receita')).toHaveLength(0);
    await L.roda(L.Producao.mudarStatus(r.id, 'entregue')); expect(L.dados[doc('movimentos/' + r.id + '-receita')].valor).toBe(10);
  });
});

describe('Acesso e dados', () => {
  test('RN-30 funcionário só entra nas áreas permitidas; a dona entra em tudo', () => {
    const L = loja({ papel: 'func', perms: { estoque: true } }); const Guard = L.t.get('Guard'), Auth = L.t.get('Auth');
    Auth.ready = true; Auth.user = { uid: 'x' };
    expect(Guard.destino({ originalPath: '/estoque', perm: 'estoque' })).toBeNull();
    expect(Guard.destino({ originalPath: '/financeiro', permAny: ['financeiro', 'custos'] })).toBe('/');
    expect(Guard.destino({ originalPath: '/equipe', perm: 'dono' })).toBe('/');
    Auth.perfil = { papel: 'dono' }; expect(Guard.destino({ originalPath: '/equipe', perm: 'dono' })).toBeNull();
  });

  test('RN-32 cadastro de loja que falha desfaz a conta (e-mail não fica preso)', async () => {
    const t = cria(['taiste.auth']); const Auth = t.get('Auth'); t.fb.semear('cadastro/aberto', {}); t.fb.proibir(/^lojas\//);
    const dados = { nome: 'Ana', loja: 'T', email: 'ana@t.com', senha: 'segredo123' }; let erro;
    Auth.registrar(dados).catch(e => { erro = e; }); await settle(t);
    expect(erro.code).toBe('permission-denied'); expect(t.fb.contaExiste('ana@t.com')).toBe(false); expect(Auth.registrando).toBe(false);
  });

  test('RN-32 cadastro de funcionário que falha desfaz a conta; o mesmo e-mail pode ser usado depois', async () => {
    const t = cria(['taiste.auth']); const Auth = t.get('Auth');
    t.fb.conta('d@t.com', 'segredo', 'uD'); t.fb.perfil('uD', { nome: 'Dona', lojaId: 'L1', papel: 'dono', perms: {} });
    Auth.init(); Auth.login('d@t.com', 'segredo'); await settle(t);
    const bia = { nome: 'Bia', email: 'bia@t.com', senha: 'segredo123', perms: { encomendas: true } };
    t.fb.proibir(/^usuarios\/u\d+$/); let erro;
    Auth.criarFunc(bia).catch(e => { erro = e; }); await settle(t);
    expect(erro.code).toBe('permission-denied'); expect(t.fb.contaExiste('bia@t.com')).toBe(false);
    expect(Auth.user.uid).toBe('uD'); // a sessão da dona não foi afetada
  });
});

describe('Regras do Firestore (executadas pelo avaliador de regras)', () => {
  const R = regrasDoProjeto(), D = 'lojas/L1/';
  const usr = (papel, perms = {}, loja = 'L1') => ({ papel, perms, lojaId: loja, nome: 'N', email: 'n@t.com', cargo: '' });
  const com = (perms, papel = 'func') => ({ 'usuarios/uF': usr(papel, perms), 'usuarios/uD': usr('dono'), 'usuarios/uO': usr('dono', {}, 'L2') });
  const ok = a => tentar(R, Object.assign({ uid: 'uF' }, a));
  const ped = { cliente: 'Ana', tel: '', entrega: '2026-12-24T15:30', forma: 'pix', sinal: 0, observacoes: '', itens: [{ prodId: 'b', qtd: 1, preco: 5 }], total: 5, status: 'pedido', criadoEm: 1, comentarios: [] };
  const ent = Object.assign({}, ped, { status: 'entregue', dataFinanceiro: '2026-12-15', finalizadoEm: 5, valorFinanceiro: 5 });
  const so = com({ encomendas: true });

  test('RN-06 sinal vai de zero até o total (inclusive), ao criar e ao editar', () => {
    expect([0, 5].map(sinal => ok({ metodo: 'create', caminho: D + 'encomendas/e', depois: Object.assign({}, ped, { sinal }), banco: so }))).toEqual([true, true]);
    expect(ok({ metodo: 'create', caminho: D + 'encomendas/e', depois: Object.assign({}, ped, { sinal: 5.01 }), banco: so })).toBe(false);
    expect(ok({ metodo: 'update', caminho: D + 'encomendas/e', antes: ped, depois: Object.assign({}, ped, { sinal: 6 }), banco: so })).toBe(false);
  });
  test('RN-09 / RN-13 a entrega vale o total do pedido; depois de entregue, data e valor não mudam', () => {
    expect(ok({ metodo: 'update', caminho: D + 'encomendas/e', antes: ped, depois: ent, banco: so })).toBe(true);
    expect(ok({ metodo: 'update', caminho: D + 'encomendas/e', antes: ped, depois: Object.assign({}, ent, { valorFinanceiro: 4 }), banco: so })).toBe(false);
    expect(ok({ metodo: 'update', caminho: D + 'encomendas/e', antes: ent, depois: Object.assign({}, ent, { dataFinanceiro: '2020-01-01' }), banco: so })).toBe(false);
  });
  test('RN-10 reabrir pedido entregue exige limpar os campos financeiros', () => {
    const limpo = Object.assign({}, ent, { status: 'pronta', dataFinanceiro: null, finalizadoEm: null, valorFinanceiro: null });
    expect(ok({ metodo: 'update', caminho: D + 'encomendas/e', antes: ent, depois: limpo, banco: so })).toBe(true);
    expect(ok({ metodo: 'update', caminho: D + 'encomendas/e', antes: ent, depois: Object.assign({}, ent, { status: 'pronta' }), banco: so })).toBe(false);
  });
  test('RN-11 encomendas nunca são apagadas, nem pela dona', () => {
    expect(tentar(R, { uid: 'uD', metodo: 'delete', caminho: D + 'encomendas/e', antes: ped, banco: so })).toBe(false);
  });
  test('RN-17 o saldo do lote nunca fica negativo nem passa do comprado', () => {
    const lote = { insumoId: 'f', qtd: 10, qtdAtual: 10 }, b = com({ estoque: true });
    expect(ok({ metodo: 'update', caminho: D + 'lotes/l', antes: lote, depois: Object.assign({}, lote, { qtdAtual: 0 }), banco: b })).toBe(true);
    expect(ok({ metodo: 'update', caminho: D + 'lotes/l', antes: lote, depois: Object.assign({}, lote, { qtdAtual: -1 }), banco: b })).toBe(false);
    expect(ok({ metodo: 'update', caminho: D + 'lotes/l', antes: lote, depois: Object.assign({}, lote, { qtdAtual: 11 }), banco: b })).toBe(false);
  });
  test('RN-23 cadastros e exclusões exigem a permissão "editar"', () => {
    const sem = com({ estoque: true, produtos: true }), com_ = com({ estoque: true, produtos: true, editar: true });
    [['insumos', { nome: 'F', un: 'g', min: 0 }], ['produtos', { nome: 'B', preco: 5, rend: 6 }]].forEach(([c, d]) => {
      expect(ok({ metodo: 'create', caminho: D + c + '/x', depois: d, banco: sem })).toBe(false); expect(ok({ metodo: 'create', caminho: D + c + '/x', depois: d, banco: com_ })).toBe(true);
      expect(ok({ metodo: 'delete', caminho: D + c + '/x', antes: d, banco: sem })).toBe(false); expect(ok({ metodo: 'delete', caminho: D + c + '/x', antes: d, banco: com_ })).toBe(true);
    });
  });
  test('RN-27 despesa manual é editável; receita de encomenda não', () => {
    const b = com({ financeiro: true }), desp = { tipo: 'despesa', descricao: 'Luz', valor: 10, data: '2026-12-15' }, venda = { tipo: 'receita', descricao: 'E', valor: 5, data: '2026-12-15', encomendaId: 'e1' };
    expect(ok({ metodo: 'update', caminho: D + 'movimentos/m', antes: desp, depois: Object.assign({}, desp, { valor: 12 }), banco: b })).toBe(true);
    expect(ok({ metodo: 'update', caminho: D + 'movimentos/m', antes: venda, depois: Object.assign({}, venda, { valor: 1 }), banco: b })).toBe(false);
    expect(ok({ metodo: 'delete', caminho: D + 'movimentos/m', antes: venda, banco: b })).toBe(false);
  });
  test('RN-29 "encomendas" sozinha só grava a receita de venda no financeiro', () => {
    const venda = { tipo: 'receita', descricao: 'E', valor: 5, data: '2026-12-15', encomendaId: 'e1' }, desp = { tipo: 'despesa', descricao: 'Luz', valor: 10, data: '2026-12-15' };
    expect(ok({ metodo: 'create', caminho: D + 'movimentos/e1-receita', depois: venda, banco: so })).toBe(true);
    expect(ok({ metodo: 'create', caminho: D + 'movimentos/m', depois: desp, banco: so })).toBe(false);
    expect(ok({ metodo: 'delete', caminho: D + 'movimentos/m', antes: desp, banco: so })).toBe(false);
  });
  test('RN-30 cada pessoa só acessa a própria loja, e só as áreas autorizadas', () => {
    ['insumos', 'lotes', 'custos', 'movimentos', 'produtos', 'encomendas', 'config'].forEach(c => {
      expect(tentar(R, { uid: 'uO', metodo: 'get', caminho: D + c + '/x', antes: {}, banco: so })).toBe(false);
      expect(tentar(R, { uid: null, metodo: 'get', caminho: D + c + '/x', antes: {}, banco: so })).toBe(false);
    });
    expect(ok({ metodo: 'get', caminho: D + 'produtos/b', antes: {}, banco: so })).toBe(true);        // encomendas enxerga produtos
    expect(ok({ metodo: 'get', caminho: D + 'movimentos/m', antes: {}, banco: so })).toBe(false);     // mas não o financeiro
  });
  test('RN-31 só a dona administra a equipe; ninguém muda o próprio papel, loja ou permissões', () => {
    const f = usr('func', { encomendas: true });
    expect(ok({ metodo: 'update', caminho: 'usuarios/uF', antes: f, depois: Object.assign({}, f, { papel: 'dono' }), banco: so })).toBe(false);
    expect(ok({ metodo: 'update', caminho: 'usuarios/uF', antes: f, depois: Object.assign({}, f, { perms: { financeiro: true } }), banco: so })).toBe(false);
    expect(tentar(R, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uF', antes: f, depois: Object.assign({}, f, { perms: { financeiro: true } }), banco: so })).toBe(true);
    expect(tentar(R, { uid: 'uD', metodo: 'create', caminho: 'usuarios/uN', depois: usr('func', { dono: true }), banco: so })).toBe(false);
  });
  test('RN-33 só quem tem "estoque" altera quantidades de lotes', () => {
    const lote = { insumoId: 'f', qtd: 10, qtdAtual: 10 };
    expect(ok({ metodo: 'update', caminho: D + 'lotes/l', antes: lote, depois: Object.assign({}, lote, { qtdAtual: 1 }), banco: so })).toBe(false);
  });
});

describe('Validades, datas e financeiro avançado', () => {
  test('RN-34 aba Validades: só leitura e com prazo em anos, meses e dias', () => {
    const L = loja(); const m = montar(L.t, '<tz-estoque-page secao="validade"></tz-estoque-page>');
    expect(m.$$('input[br-date]')).toHaveLength(0);
    const lote = m.ctrl('tz-estoque-page', 'tzEstoquePage').lotesValidade[0];
    expect(lote.validade).toBe('2027-06-01'); expect(lote.prazo.texto).toMatch(/^Falta .+ para vencer$/); expect(['ok', 'alerta']).toContain(lote.prazo.estado);
    const U = L.t.get('Util');
    expect(U.tempoAte('2028-03-04', '2026-12-13').texto).toBe('Falta 1 ano, 2 meses e 20 dias para vencer');
    expect(U.tempoAte('2026-12-27', '2026-12-13').estado).toBe('alerta'); expect(U.tempoAte('2026-12-12', '2026-12-13').estado).toBe('vencido');
  });

  test('RN-35 datas na tela em dd/mm/aaaa e no banco em aaaa-mm-dd', () => {
    const U = loja().t.get('Util');
    expect(U.dataBr('2026-12-05')).toBe('05/12/2026'); expect(U.dataHoraBr('2026-12-05T09:05')).toBe('05/12/2026 09:05');
    expect(U.hoje()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('RN-36 fiado entregue fica a receber até ser marcado; reabrir limpa o recebimento', async () => {
    const L = loja(); const A = L.t.get('Analise');
    L.t.fb.semear(doc('encomendas/e1'), Object.assign({}, L.enc(), { forma: 'fiado' })); L.t.root.$digest();
    await L.roda(L.Producao.mudarStatus('e1', 'entregue'));
    expect(A.aReceber().fiado.map(f => f.id)).toEqual(['e1']);
    await L.roda(L.Db.set('encomendas', 'e1', { recebidoEm: Date.now() })); expect(A.aReceber().fiado).toEqual([]);
    await L.roda(L.Producao.mudarStatus('e1', 'pronta')); expect(L.enc().recebidoEm).toBeNull();
    await L.roda(L.Producao.mudarStatus('e1', 'entregue')); expect(A.aReceber().fiado.map(f => f.id)).toEqual(['e1']);
  });

  test('RN-37 lucro estimado = vendas − ingredientes − taxa de cartão − despesas (sem a categoria Impostos)', () => {
    const { t, Data } = loja(); const A = t.get('Analise');
    const lista = [{ valorFinanceiro: 100, forma: 'cartao', itens: [{ prodId: 'b', qtd: 6 }] }];   // 6 brownies × R$ 13 ÷ 6 de custo = R$ 13
    expect(Data.custoProd(Data.produto('b'))).toBeCloseTo(13 / 6, 6);
    const i = A.indicadores(lista, 100, [{ valor: 20, categoria: 'Aluguel' }, { valor: 8, categoria: 'Impostos (DAS)' }], 2);
    expect(i.custoProdutos).toBe(13); expect(i.taxaCartao).toBe(2); expect(i.lucro).toBe(65);
  });

  test('RN-38 despesa sem categoria conta como "Outros"', () => {
    const A = loja().t.get('Analise');
    expect(A.despesasPorCategoria([{ valor: 10 }, { valor: 5, categoria: 'Outros' }])).toEqual([{ nome: 'Outros', valor: 15, pct: 1 }]);
  });

  test('RN-39 impostos: MEI (guia, teto escalonado) e Simples (alíquota efetiva)', () => {
    const { t } = loja(); const I = t.get('Impostos'), A = t.get('Analise');
    expect(I.dasMei(2026).total).toBe(82.05);
    expect([2026, 2027, 2028].map(a => I.mei(a, 0, '', a + '-06-01').limiteAnual)).toEqual([81000, 110000, 140000]);
    expect(I.mei(2026, 20000, '2026-09-10', '2026-12-13').limite).toBe(27000);
    expect(I.simples('simples1', 500000, 40000).efetiva).toBeCloseTo(0.06728, 5);
    expect(A.impostos({ regime: 'mei' }, { '2026-12': { receitas: 3000 } }, '2026-12-13')).toMatchObject({ das: 82.05, vencimento: '2027-01-20' });
    expect(I.aviso()).toContain('contador');
  });

  test('RN-41 exportação em CSV com ; e vírgula decimal', () => {
    const A = loja().t.get('Analise');
    expect(A.csv([{ data: '2026-12-05', rotulo: 'Despesa', descricao: 'Luz', valor: 80.5, tipo: 'despesa' }]).slice(1).split('\r\n')[1]).toBe('05/12/2026;Despesa;Luz;;-80,50');
  });

  test('RN-36 / RN-38 / RN-40 regras do Firestore: fiado recebido, categoria da despesa e configuração só da dona', () => {
    const R = regrasDoProjeto(), D = 'lojas/L1/', u = (papel, perms) => ({ papel, perms, lojaId: 'L1', nome: 'N', email: 'n', cargo: '' });
    const b = { 'usuarios/uF': u('func', { encomendas: true, financeiro: true }), 'usuarios/uD': u('dono', {}) };
    const ent = { cliente: 'A', entrega: '2026-12-24T10:00', forma: 'fiado', sinal: 0, itens: [{ qtd: 1 }], total: 5, status: 'entregue', dataFinanceiro: '2026-12-15', finalizadoEm: 1, valorFinanceiro: 5 };
    expect(tentar(R, { uid: 'uF', metodo: 'update', caminho: D + 'encomendas/e', antes: ent, depois: Object.assign({}, ent, { recebidoEm: 7 }), banco: b })).toBe(true);
    const d = { tipo: 'despesa', descricao: 'Luz', valor: 10, data: '2026-12-15', categoria: 'Outros' };
    expect(tentar(R, { uid: 'uF', metodo: 'update', caminho: D + 'movimentos/m', antes: d, depois: Object.assign({}, d, { categoria: 'Aluguel' }), banco: b })).toBe(true);
    const cfg = { regime: 'mei', taxaCartao: 2, inicioAtividade: '' };
    expect(tentar(R, { uid: 'uD', metodo: 'create', caminho: D + 'config/fiscal', depois: cfg, banco: b })).toBe(true);
    expect(tentar(R, { uid: 'uF', metodo: 'create', caminho: D + 'config/fiscal', depois: cfg, banco: b })).toBe(false);
  });
});

describe('Segurança (RN-42 a RN-47)', () => {
  const R = regrasDoProjeto(), perfil = (papel, perms = {}) => ({ papel, perms, lojaId: 'L1', nome: 'N', email: 'n@t.com', cargo: '' });
  const novoDono = { nome: 'Ana', email: 'a@t.com', lojaId: 'LX', papel: 'dono', perms: {} };

  test('RN-42 cadastro de lojas fechado por padrão', async () => {
    const L = loja(); const Auth = L.t.get('Auth'); let aberto; Auth.cadastroAberto().then(v => { aberto = v; }); await settle(L.t);
    expect(aberto).toBe(false);
    expect(tentar(R, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uX', depois: novoDono, banco: {} })).toBe(false);
    expect(tentar(R, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uX', depois: novoDono, banco: { 'cadastro/aberto': {} } })).toBe(true);
  });
  test('RN-43 cada permissão grava só o seu tipo de lançamento', () => {
    const b = p => ({ 'usuarios/uF': perfil('func', p) }), at = (p, d) => tentar(R, { uid: 'uF', metodo: 'create', caminho: 'lojas/L1/movimentos/m', depois: d, banco: b(p) });
    const base = { descricao: 'x', valor: 5, data: '2026-12-15', criadoEm: 1 };
    expect(at({ estoque: true }, Object.assign({ tipo: 'entrada' }, base))).toBe(true); expect(at({ estoque: true }, Object.assign({ tipo: 'despesa' }, base))).toBe(false);
    expect(at({ financeiro: true }, Object.assign({ tipo: 'despesa' }, base))).toBe(true); expect(at({ financeiro: true }, Object.assign({ tipo: 'receita' }, base))).toBe(false);
    expect(at({ encomendas: true }, Object.assign({ tipo: 'receita', encomendaId: 'e1' }, base))).toBe(true); expect(at({ encomendas: true }, Object.assign({ tipo: 'receita' }, base))).toBe(false);
  });
  test('RN-44 o banco recusa dados inválidos', () => {
    const at = (c, d, p) => tentar(R, { uid: 'uF', metodo: 'create', caminho: 'lojas/L1/' + c, depois: d, banco: { 'usuarios/uF': perfil('func', p) } });
    const edita = { produtos: true, estoque: true, editar: true };
    expect(at('produtos/p', { nome: 'B', preco: 5, rend: 6 }, edita)).toBe(true); expect(at('produtos/p', { nome: 'B', preco: -5, rend: 6 }, edita)).toBe(false);
    expect(at('produtos/p', { nome: 'B', preco: 5, rend: 0 }, edita)).toBe(false); expect(at('insumos/i', { nome: 'F', un: 'g', min: -1 }, edita)).toBe(false);
    const ped = { cliente: 'A', entrega: '2026-12-24T10:00', forma: 'pix', sinal: 0, itens: [{ qtd: 1 }], total: 5, status: 'pedido', criadoEm: 1, comentarios: [] };
    expect(at('encomendas/e', ped, { encomendas: true })).toBe(true);
    expect(at('encomendas/e', Object.assign({}, ped, { status: 'entregue' }), { encomendas: true })).toBe(false);
    expect(at('encomendas/e', Object.assign({}, ped, { valorFinanceiro: 1 }), { encomendas: true })).toBe(false);
  });
  test('RN-45 senhas novas: 8+ caracteres com letras e números', () => {
    const U = loja().t.get('Util');
    ['abc12', 'abcdefgh', '12345678', ''].forEach(s => expect(U.erroDeSenha(s)).toContain('pelo menos 8')); ['segredo123', 'Doce2026!'].forEach(s => expect(U.erroDeSenha(s)).toBe(''));
  });
  test('RN-46 CSV neutraliza fórmulas', () => {
    const A = loja().t.get('Analise');
    expect(A.csv([{ data: '2026-12-05', rotulo: 'Despesa', descricao: '=1+1', valor: 1, tipo: 'despesa' }]).split('\r\n')[1]).toBe("05/12/2026;Despesa;'=1+1;;-1,00");
  });
  test('RN-47 CSP sem eval nem script inline e SDK hospedado localmente', () => {
    const fs = require('fs'), path = require('path'), raiz = path.resolve(__dirname, '../..');
    const csp = JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8')).headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
    expect(csp).toContain("script-src 'self' https://apis.google.com"); expect(csp).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline/);
    expect(fs.readFileSync(path.join(raiz, 'index.html'), 'utf8')).not.toMatch(/gstatic\.com\/firebasejs/);
  });
});

describe('Telas: Financeiro e Equipe (RN-48, RN-49)', () => {
  test('RN-48 seções do Financeiro com endereços próprios e filtradas por permissão', () => {
    const t = cria(['taiste.financeiro']); const Auth = t.get('Auth'); Auth.loja = 'L1';
    const secoes = perfil => { Auth.perfil = perfil; const c = montar(t, '<tz-financeiro-page secao="impostos"></tz-financeiro-page>').ctrl('tz-financeiro-page', 'tzFinanceiroPage'); return { chaves: c.secoes.map(s => s.chave), ativa: c.ativa }; };
    expect(secoes({ papel: 'dono' })).toEqual({ chaves: ['resumo', 'lancamentos', 'receber', 'impostos', 'anual'], ativa: 'impostos' });
    expect(secoes({ papel: 'func', perms: { custos: true } })).toEqual({ chaves: ['resumo', 'lancamentos', 'anual'], ativa: 'resumo' });
  });
  test('RN-49 a dona edita nome, função e permissões do funcionário; mais nada', () => {
    const R = regrasDoProjeto(), f = { papel: 'func', perms: { encomendas: true }, lojaId: 'L1', nome: 'Bia', email: 'b@t.com', cargo: '' }, banco = { 'usuarios/uD': { papel: 'dono', lojaId: 'L1', perms: {}, nome: 'D', email: 'd' }, 'usuarios/uF': f };
    const edita = depois => tentar(R, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uF', antes: f, depois: Object.assign({}, f, depois), banco });
    expect(edita({ nome: 'Bia Silva', cargo: 'Gerente', perms: { financeiro: true } })).toBe(true);
    expect(edita({ email: 'x@t.com' })).toBe(false); expect(edita({ papel: 'dono' })).toBe(false); expect(edita({ lojaId: 'L2' })).toBe(false); expect(edita({ nome: '' })).toBe(false);
  });
});

describe('Configurações da conta e botões (RN-54 a RN-56)', () => {
  const dados = { papel: 'func', perms: { encomendas: true }, lojaId: 'L1', nome: 'Bia', email: 'b@t.com', cargo: '' };
  const entra = async (perfil = dados) => {
    const t = cria(['taiste.configuracoes']), Auth = t.get('Auth'); t.fb.conta('b@t.com', 'segredo123', 'uB'); t.fb.perfil('uB', perfil); Auth.init(); Auth.login('b@t.com', 'segredo123'); await settle(t);
    return { t, Auth, c: montar(t, '<tz-configuracoes-page></tz-configuracoes-page>').ctrl('tz-configuracoes-page', 'tzConfiguracoesPage') };
  };
  test('RN-54 cada pessoa altera só o próprio nome e função; o banco recusa papel, loja, e-mail, permissões e perfis de outros', async () => {
    const R = regrasDoProjeto(), banco = { 'usuarios/uB': dados, 'usuarios/uG': Object.assign({}, dados, { nome: 'Outro' }), 'usuarios/uD': { papel: 'dono', lojaId: 'L1', perms: {}, nome: 'D', email: 'd' } };
    const edita = (depois, uid = 'uB', alvo = 'uB') => tentar(R, { uid, metodo: 'update', caminho: 'usuarios/' + alvo, antes: banco['usuarios/' + alvo], depois: Object.assign({}, banco['usuarios/' + alvo], depois), banco });
    expect(edita({ nome: 'Bia Silva', cargo: 'Confeiteira' })).toBe(true);
    ['papel', 'lojaId', 'email', 'perms'].forEach(k => expect(edita({ nome: 'X', [k]: k === 'perms' ? { financeiro: true } : k === 'papel' ? 'dono' : 'outro' })).toBe(false));
    expect(edita({ nome: '' })).toBe(false); expect(edita({ nome: 'x'.repeat(121) })).toBe(false); expect(edita({ cargo: 'x'.repeat(61) })).toBe(false);
    expect(edita({ nome: 'Invadido' }, 'uB', 'uG')).toBe(false); expect(edita({ nome: 'Invadido' }, 'uB', 'uD')).toBe(false);
    const { c, t, Auth } = await entra(); expect(await c.salvarPerfil({ nome: ' Bia Silva ', cargo: ' Confeiteira ' })).toBe(true); await settle(t);
    expect(t.fb.dados['usuarios/uB']).toMatchObject({ nome: 'Bia Silva', cargo: 'Confeiteira', papel: 'func', perms: { encomendas: true } }); expect(Auth.perfil.nome).toBe('Bia Silva');
    expect(await c.salvarPerfil({ nome: '   ' })).toBe(false); expect(t.fb.dados['usuarios/uB'].nome).toBe('Bia Silva');
  });
  test('RN-55 trocar a senha exige a senha atual e segue a política de senhas novas (RN-45)', async () => {
    const { c, t, Auth } = await entra(); const U = t.get('Util');
    expect(await c.alterarSenha({ atual: 'errada123', nova: 'NovaSenha2026' })).toBe(false);          // atual errada: nada muda
    expect(await c.alterarSenha({ atual: 'segredo123', nova: 'curta1' })).toBe(false); expect(U.erroDeSenha('curta1')).not.toBe('');   // nova fraca
    expect(await c.alterarSenha({ atual: 'segredo123', nova: 'segredo123' })).toBe(false);            // igual à atual
    Auth.sair(); await settle(t); Auth.login('b@t.com', 'segredo123'); await settle(t); expect(Auth.user).not.toBeNull();   // continua a senha antiga
    expect(await c.alterarSenha({ atual: 'segredo123', nova: 'NovaSenha2026' })).toBe(true); Auth.sair(); await settle(t); Auth.login('b@t.com', 'NovaSenha2026'); await settle(t); expect(Auth.user.uid).toBe('uB');
  });
  test('RN-56 qualquer pessoa logada abre Configurações (sem permissão extra) pelo mini-menu do usuário, no cabeçalho', () => {
    const fs = require('fs'), path = require('path'), raiz = path.resolve(__dirname, '../..');
    const menu = fs.readFileSync(path.join(raiz, 'src/app/app.menu.js'), 'utf8'), rotas = fs.readFileSync(path.join(raiz, 'src/app/app.routes.js'), 'utf8');
    expect(menu).not.toContain('/configuracoes'); expect(rotas).toMatch(/\.when\('\/configuracoes', \{ template: pagina\('tz-configuracoes-page'\) \}\)/);
  });
});

describe('Estoque atual e Produtos (RN-50 a RN-53)', () => {
  test('RN-50 ajustar lote: quantidade, validade e valor pago, sem gerar movimentos de saída nem de entrada', async () => {
    const L = loja(); await L.roda(L.Est.comprar({ insumoId: 'f', qtd: 100, total: 10, validade: '2027-01-01' }));
    const lid = L.chaves('lotes/').find(k => L.dados[k].qtd === 100).split('/').pop(), movs = () => L.chaves('movimentos/').length, n = movs();
    expect((await L.roda(L.Est.ajustarLote(lid, { qtdAtual: 80, validade: '2027-06-01', valor: 15 }))).erro).toBeUndefined();
    expect(L.dados[doc('lotes/' + lid)]).toMatchObject({ qtd: 100, qtdAtual: 80, validade: '2027-06-01' }); expect(L.dados[doc('custos/' + lid)].custo).toBe(0.15); expect(movs()).toBe(n);
    expect(Object.values(L.dados).find(d => d.tipo === 'entrada' && d.loteId === lid).valor).toBe(15);
    expect((await L.roda(L.Est.ajustarLote(lid, { qtdAtual: 101, validade: '' }))).erro).toBeDefined(); expect((await L.roda(L.Est.ajustarLote(lid, { qtdAtual: '', validade: '' }))).erro).toBeDefined();
    const antes = JSON.stringify(L.dados); await L.roda(L.Est.ajustarLote(lid, { qtdAtual: 5, validade: undefined })); expect(JSON.stringify(L.dados)).toBe(antes);
  });
  test('RN-51 / RN-52 / RN-53 produto: cartão compacto, gasto por ingrediente e cadastro com receita', async () => {
    const L = loja(); const m = montar(L.t, '<tz-produtos-page></tz-produtos-page>'), c = m.ctrl('tz-produtos-page', 'tzProdutosPage');
    const brownie = () => m.$$('tz-produto-card')[1].textContent.replace(/\s+/g, ' ');   // o 1º cartão (ordem alfabética) é o Bolo
    expect(brownie()).toContain('receita inteira R$ 13,00'); expect(brownie()).not.toContain('Ingredientes da receita'); expect(brownie()).not.toContain('Gasto na receita');
    m.clica('.saiba-mais', 1); expect(brownie()).toContain('Gasto na receita'); expect(m.$$('td[data-r="Gasto na receita"]').map(td => td.textContent.trim())).toEqual(['R$ 3,00', 'R$ 10,00']);
    expect(brownie()).toContain('Receita inteira: R$ 13,00');
    expect(await c.criar({ nome: 'Cookie', preco: 7, rend: 20, ficha: [{ insumoId: 'f', qtd: 400 }, { insumoId: 'f', qtd: 1 }] })).toBe(false);       // repetido: nada gravado
    expect(Object.values(L.dados).some(d => d.nome === 'Cookie')).toBe(false);
    expect(await c.criar({ nome: 'Cookie', preco: 7, rend: 20, ficha: [{ insumoId: 'f', qtd: 400 }, {}] })).toBe(true); await settle(L.t);
    expect(Object.values(L.dados).find(d => d.nome === 'Cookie').ficha).toEqual([{ insumoId: 'f', qtd: 400 }]);
  });
});

