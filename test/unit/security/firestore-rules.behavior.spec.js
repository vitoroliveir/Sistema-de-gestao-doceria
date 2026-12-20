// Executa os fluxos REAIS do app (telas e serviços) com o Firebase em memória, registra cada gravação e confere se o
// firestore.rules do projeto a liberaria para aquele usuário. Também tenta ataques montados à mão e espera "negado".
const { carrega, cria, settle, montar } = require('../../helpers/injector');
const { regrasDoProjeto, conferir, resumo, tentar } = require('../../helpers/auditoria-regras');
carrega();

const R = regrasDoProjeto();
const L = 'lojas/L1/';

// Loja de teste com um usuário (uid) de perfil dado. O mock registra tudo o que for gravado a partir daqui.
function cenario(perfil, uid) {
  const t = cria(['taiste.encomendas', 'taiste.estoque', 'taiste.produtos', 'taiste.financeiro', 'taiste.equipe', 'taiste.configuracoes']);
  const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil; Auth.user = { uid };
  t.fb.perfil(uid, perfil);
  const hoje = t.get('Util').hoje(), s = (c, id, o) => t.fb.semear(L + c + '/' + id, o);
  s('insumos', 'f', { nome: 'Farinha', un: 'g', min: 0, tipo: 'Ingrediente', marca: '', fornecedor: '', vegano: true, alerg: [] });
  s('insumos', 'c', { nome: 'Cacau', un: 'g', min: 0, tipo: 'Ingrediente', marca: '', fornecedor: '', vegano: true, alerg: [] });
  s('lotes', 'f1', { insumoId: 'f', qtd: 1000, qtdAtual: 1000, validade: '2027-06-01', fornecedor: '', data: hoje }); s('custos', 'f1', { loteId: 'f1', custo: 0.01 });
  s('lotes', 'c1', { insumoId: 'c', qtd: 1000, qtdAtual: 1000, validade: '2027-06-01', fornecedor: '', data: hoje }); s('custos', 'c1', { loteId: 'c1', custo: 0.05 });
  s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, observacao: '', ficha: [{ insumoId: 'f', qtd: 300 }, { insumoId: 'c', qtd: 200 }] });
  s('encomendas', 'e1', { cliente: 'Maria', tel: '', entrega: '2026-12-20T10:00', forma: 'fiado', status: 'pedido', sinal: 0, total: 10, observacoes: '', criadoEm: 1, itens: [{ prodId: 'b', qtd: 2, preco: 5, nome: 'Brownie' }], comentarios: [] });
  t.get('Data').start(); t.root.$digest();
  jest.spyOn(t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
  t.fb.escritas.length = 0;
  return { t, hoje, uid, fb: t.fb, get: n => t.get(n), pagina: (tag, nome) => montar(t, `<${tag}></${tag}>`).ctrl(tag, nome) };
}
const tudoLiberado = (c, rotulo) => {
  const r = conferir(c.fb.escritas, c.uid, R);
  expect({ rotulo, gravacoes: r.length, negadas: resumo(r) }).toEqual({ rotulo, gravacoes: r.length, negadas: [] });
  return r.length;
};

describe('A dona: tudo o que o app grava é liberado pelas regras', () => {
  const dona = { nome: 'Dona', papel: 'dono', perms: {}, lojaId: 'L1', email: 'd@t.com', cargo: '' };

  test('produtos e ficha técnica', async () => {
    const c = cenario(dona, 'uD'), p = c.pagina('tz-produtos-page', 'tzProdutosPage');
    await p.criar({ nome: 'Cookie', preco: 6.5, rend: 12, observacao: 'vegano' }); await settle(c.t);
    await p.criar({ nome: 'Bolo', preco: '30' }); await settle(c.t);
    await p.criar({ nome: 'Cookie', preco: 7, rend: 20, ficha: [{ insumoId: 'f', qtd: 400 }, { insumoId: 'c', qtd: 20 }] }); await settle(c.t);      // cadastro já com a receita
    await p.atualizarProduto('b', { nome: 'Brownie G', preco: 7, rend: 6, observacao: 'x' }); await settle(c.t);
    await p.adicionarIngrediente('b', 'f', 50); await p.alterarQuantidade('b', 'c', 250); await p.removerIngrediente('b', 'f'); await settle(c.t);
    await p.excluir({ id: 'b', nome: 'Brownie' }); await settle(c.t);
    expect(tudoLiberado(c, 'produtos')).toBeGreaterThanOrEqual(8);
  });

  test('estoque: itens, compras, saídas, edições, descarte e exclusão', async () => {
    const c = cenario(dona, 'uD'), e = c.pagina('tz-estoque-page', 'tzEstoquePage');
    await e.cadastrarInsumo({ nome: 'Açúcar', tipo: 'Ingrediente', un: 'g', min: 100, vegano: true, alerg: 'soja, nozes', qini: 500, vini: 4, vlini: '2027-03-01', fornecedor: 'Atacado' }); await settle(c.t);
    await e.registrarCompra({ insumoId: 'f', qtd: 200, total: 9, validade: '2027-01-10', forn: 'Mercado' }); await settle(c.t);
    await e.registrarUso({ insumoId: 'f', qtd: 300, receitaId: 'b', observacao: 'teste' }); await settle(c.t);
    await e.registrarUso({ insumoId: 'f', qtd: 99999 }); await settle(c.t);                       // falta de estoque: baixa só o que há
    e.$doCheck(); await settle(c.t);
    const saida = e.saidas[0]; await e.editarSaida(saida, { quantidade: 10, receitaId: 'b', observacao: 'ajuste' }); await settle(c.t);
    await e.excluirSaida(e.saidas[0]); await settle(c.t);
    e.$doCheck(); const entrada = e.entradas.find(x => x.insumoNome === 'Cacau' || x.loteId); 
    await e.registrarCompra({ insumoId: 'c', qtd: 50, total: 5 }); await settle(c.t); e.$doCheck();
    const nova = e.entradas.find(x => x.quantidade === 50 && x.id.indexOf('lote-') !== 0);
    await e.editarEntrada(nova, { quantidade: 60, valor: 6, fornecedor: 'Z', validade: '2027-05-05', observacao: 'o', data: '2026-12-01' }); await settle(c.t);
    await e.excluirEntrada(nova); await settle(c.t);
    await e.atualizarInsumo({ id: 'c' }, { nome: 'Cacau 100%', un: 'g', min: 5, tipo: 'Ingrediente', vegano: true, alerg: '' }); await settle(c.t);
    await e.ajustarLote({ id: 'f1' }, { qtdAtual: 800, validade: '2027-08-01', valor: 12 }); await settle(c.t);                   // lote do seed: ajuste completo
    await e.ajustarLote({ id: 'c1' }, { qtdAtual: 0, validade: '' }); await settle(c.t);                                           // só quantidade e validade
    await e.ajustarLote({ id: Object.keys(c.fb.dados).find(k => /lotes\/\w+$/.test(k) && c.fb.dados[k].qtd === 500).split('/').pop() }, { qtdAtual: 400, validade: '2027-03-01', valor: 5 }); await settle(c.t);   // compra com entrada de estoque
    await e.salvarMinimo({ id: 'c', min: 20 }); await e.descartarLote({ id: 'c1' }); await e.excluirInsumo({ id: 'c', nome: 'Cacau' }); await settle(c.t);
    expect(entrada).toBeDefined(); expect(tudoLiberado(c, 'estoque')).toBeGreaterThanOrEqual(22);
  });

  test('encomendas: criar, editar, todas as etapas, entrega, reabertura, comentário, cancelamento', async () => {
    const c = cenario(dona, 'uD'), P = c.get('Producao'), pg = c.pagina('tz-encomendas-page', 'tzEncomendasPage');
    const base = { cliente: 'Ana', tel: '1199', entrega: '2026-12-24T15:30', forma: 'cartao', sinal: 5, observacoes: 'caixa', itens: [{ prodId: 'b', qtd: 3 }], comentarioInicial: 'sem nozes' };
    const { id } = await P.criar(base); await settle(c.t);
    await P.editar(id, Object.assign({}, base, { cliente: 'Ana M.', itens: [{ prodId: 'b', qtd: 4, preco: 5 }] })); await settle(c.t);
    for (const st of ['em_producao', 'pronta', 'pedido', 'pronta', 'entregue', 'entregue', 'em_producao', 'pronta', 'entregue', 'cancelada', 'pedido']) { await P.mudarStatus(id, st); await settle(c.t); }
    await pg.comentar(id, 'ligou'); await settle(c.t);
    await P.mudarStatus('e1', 'entregue'); await settle(c.t);                                  // fiado entregue
    await pg.comentar('e1', 'cobrar'); await settle(c.t);
    await P.excluir(id); await settle(c.t);
    expect(tudoLiberado(c, 'encomendas')).toBeGreaterThanOrEqual(15);
  });

  test('financeiro: despesa, edição, exclusão, compra, fiado recebido e configuração fiscal', async () => {
    const c = cenario(dona, 'uD'), f = c.pagina('tz-financeiro-page', 'tzFinanceiroPage');
    f.novaDespesa = { descricao: 'Caixas', valor: 40, categoria: 'Embalagens', data: c.hoje }; await f.salvarDespesa(); await settle(c.t);
    const d = f.lancamentos.find(x => x.descricao === 'Caixas'); f.iniciarEdicaoLancamento(d); d.edicao.valor = 45; d.edicao.categoria = 'Outros'; await f.salvarEdicaoLancamento(d); await settle(c.t);
    await f.excluirLancamento(d); await settle(c.t);
    await c.get('Producao').mudarStatus('e1', 'entregue'); await settle(c.t);
    await f.receberFiado({ id: 'e1', cliente: 'Maria' }); await settle(c.t);
    await f.salvarConfig({ regime: 'mei', taxaCartao: 2.5, inicioAtividade: '2026-03-10' }); await settle(c.t);
    await f.salvarConfig({ regime: 'simples1', taxaCartao: 0, inicioAtividade: '' }); await settle(c.t);
    const compra = f.lancamentos.find(x => x.origem === 'compra');
    f.iniciarEdicaoLancamento(compra); compra.edicao.valor = 12; compra.edicao.data = '2026-12-02'; await f.salvarEdicaoLancamento(compra); await settle(c.t);
    expect(tudoLiberado(c, 'financeiro')).toBeGreaterThanOrEqual(8);
  });

  test('equipe: criar funcionário, ajustar permissões, remover', async () => {
    const c = cenario(dona, 'uD'), q = c.pagina('tz-equipe-page', 'tzEquipePage');
    await q.criar({ nome: 'Bia', email: 'bia@t.com', cargo: 'Confeiteira', senha: 'segredo123', perms: { encomendas: true, estoque: true, editar: false } }); await settle(c.t);
    const uid = Object.keys(c.fb.dados).find(k => k.startsWith('usuarios/') && k !== 'usuarios/uD'); const func = Object.assign({ id: uid.split('/')[1] }, c.fb.dados[uid]);
    await q.salvar(Object.assign(func, { perms: { encomendas: true, financeiro: true }, cargo: 'Sócia' })); await settle(c.t);
    await q.remover(func); await settle(c.t);
    expect(tudoLiberado(c, 'equipe')).toBe(3);
  });
});

describe('Configurações da conta: o que a tela grava é liberado pelas regras (dona e funcionário)', () => {
  const base = { email: 'p@t.com', lojaId: 'L1', cargo: '' };
  test('a dona altera o próprio nome e função', async () => {
    const c = cenario(Object.assign({ nome: 'Dona', papel: 'dono', perms: {} }, base), 'uD'), p = c.pagina('tz-configuracoes-page', 'tzConfiguracoesPage');
    expect(await p.salvarPerfil({ nome: 'Ana Souza', cargo: 'Sócia' })).toBe(true); await settle(c.t);
    expect(tudoLiberado(c, 'dona configurações')).toBe(1); expect(c.fb.dados['usuarios/uD']).toMatchObject({ nome: 'Ana Souza', cargo: 'Sócia', papel: 'dono', lojaId: 'L1' });
  });
  test('o funcionário altera o próprio nome e função, sem tocar em papel, loja, e-mail nem permissões', async () => {
    const perms = { encomendas: true }, c = cenario(Object.assign({ nome: 'Bia', papel: 'func', perms }, base), 'uF'), p = c.pagina('tz-configuracoes-page', 'tzConfiguracoesPage');
    expect(await p.salvarPerfil({ nome: 'Bia Silva', cargo: 'Confeiteira' })).toBe(true); await settle(c.t);
    expect(tudoLiberado(c, 'func configurações')).toBe(1);
    expect(c.fb.dados['usuarios/uF']).toMatchObject({ nome: 'Bia Silva', cargo: 'Confeiteira', papel: 'func', lojaId: 'L1', email: 'p@t.com', perms });
  });
  test('a troca de senha não grava nada no Firestore (acontece só no Firebase Auth)', async () => {
    const c = cenario(Object.assign({ nome: 'Bia', papel: 'func', perms: {} }, base), 'uF'); c.fb.conta('p@t.com', 'segredo123', 'uF');
    await c.get('Auth').login('p@t.com', 'segredo123'); await settle(c.t); c.fb.escritas.length = 0;
    const p = c.pagina('tz-configuracoes-page', 'tzConfiguracoesPage'); expect(await p.alterarSenha({ atual: 'segredo123', nova: 'NovaSenha2026' })).toBe(true); await settle(c.t);
    expect(c.fb.escritas).toHaveLength(0);
  });
});

describe('Funcionários: o que o app faz para cada perfil é liberado (e só isso)', () => {
  const func = perms => ({ nome: 'Bia', papel: 'func', perms, lojaId: 'L1', email: 'b@t.com', cargo: '' });

  test('só "encomendas": cria, edita, move, entrega, reabre, comenta e recebe fiado', async () => {
    const c = cenario(func({ encomendas: true }), 'uF'), P = c.get('Producao'), pg = c.pagina('tz-encomendas-page', 'tzEncomendasPage');
    const { id } = await P.criar({ cliente: 'Ana', entrega: '2026-12-24T15:30', forma: 'fiado', sinal: 0, itens: [{ prodId: 'b', qtd: 2 }] }); await settle(c.t);
    await P.editar(id, { cliente: 'Ana M.', entrega: '2026-12-24T16:00', forma: 'fiado', sinal: 0, itens: [{ prodId: 'b', qtd: 3, preco: 5 }] }); await settle(c.t);
    for (const st of ['em_producao', 'pronta', 'entregue', 'pronta', 'entregue']) { await P.mudarStatus(id, st); await settle(c.t); }
    await pg.comentar(id, 'entregue ok'); await settle(c.t);
    const g = c.pagina('tz-financeiro-page', 'tzFinanceiroPage'); await g.receberFiado({ id, cliente: 'Ana' }); await settle(c.t);
    expect(tudoLiberado(c, 'func encomendas')).toBeGreaterThanOrEqual(12);
  });

  test('"estoque" com "editar": compra, usa, corrige e exclui', async () => {
    const c = cenario(func({ estoque: true, editar: true }), 'uF'), e = c.pagina('tz-estoque-page', 'tzEstoquePage');
    await e.registrarCompra({ insumoId: 'f', qtd: 100, total: 8, validade: '2027-02-02' }); await settle(c.t);
    await e.registrarUso({ insumoId: 'f', qtd: 120 }); await settle(c.t); e.$doCheck();
    await e.editarSaida(e.saidas[0], { quantidade: 30, receitaId: 'b', observacao: '' }); await settle(c.t);
    await e.excluirSaida(e.saidas[0]); await settle(c.t); e.$doCheck();
    const compra = e.entradas.find(x => x.quantidade === 100 && x.id.indexOf('lote-') !== 0);
    await e.editarEntrada(compra, { quantidade: 90, valor: 7, fornecedor: '', validade: '2027-02-02', observacao: '', data: c.hoje }); await settle(c.t);
    await e.excluirEntrada(compra); await settle(c.t);
    await e.ajustarLote({ id: 'f1' }, { qtdAtual: 900, validade: '2027-09-09', valor: 11 }); await settle(c.t);
    expect(tudoLiberado(c, 'func estoque')).toBeGreaterThanOrEqual(13);
  });

  test('"financeiro": registra, edita e exclui despesa; configurações ficam só com a dona', async () => {
    const c = cenario(func({ financeiro: true, encomendas: true }), 'uF'), f = c.pagina('tz-financeiro-page', 'tzFinanceiroPage');
    f.novaDespesa = { descricao: 'Gás', valor: 70, categoria: 'Energia, água e gás' }; await f.salvarDespesa(); await settle(c.t);
    const d = f.lancamentos.find(x => x.descricao === 'Gás'); f.iniciarEdicaoLancamento(d); d.edicao.valor = 75; await f.salvarEdicaoLancamento(d); await settle(c.t);
    await f.excluirLancamento(d); await settle(c.t);
    expect(tudoLiberado(c, 'func financeiro')).toBe(3);
    expect(f.podeConfigurar).toBe(false);
  });
});

describe('Cadastro da primeira dona sob as regras', () => {
  test('com o cadastro aberto, o que Auth.registrar grava é liberado; o cadastro fecha depois de apagar o marcador', async () => {
    const t = cria(['taiste.auth']); const Auth = t.get('Auth'); t.fb.semear('cadastro/aberto', { ativo: true });
    Auth.registrar({ nome: 'Ana', loja: 'Doceria', email: 'ana@t.com', senha: 'segredo123' }); await settle(t);
    const uid = t.fb.usuarioLogado().uid, r = conferir(t.fb.escritas, uid, R);
    expect(r.map(x => x.metodo + ' ' + x.caminho.split('/')[0])).toEqual(expect.arrayContaining(['create lojas', 'create usuarios']));
    expect({ negadas: resumo(r) }).toEqual({ negadas: [] });
    // agora com o marcador apagado, as MESMAS gravações seriam recusadas
    const fechado = t.fb.escritas.map(e => Object.assign({}, e, { banco: Object.assign({}, e.banco, { 'cadastro/aberto': undefined }), bancoDepois: e.bancoDepois }));
    fechado.forEach(e => { delete e.banco['cadastro/aberto']; if (e.bancoDepois) { e.bancoDepois = Object.assign({}, e.bancoDepois); delete e.bancoDepois['cadastro/aberto']; } });
    expect(conferir(fechado, uid, R).every(x => !x.ok)).toBe(true);
  });
});
