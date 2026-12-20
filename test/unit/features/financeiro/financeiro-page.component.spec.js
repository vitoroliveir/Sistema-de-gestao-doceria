const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('Financeiro × ingrediente excluído', () => {
  function montarFinanceiro(secao = 'resumo') {
    const t = cria(['taiste.financeiro']);
    const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (colecao, id, dados) => t.fb.semear(`lojas/L1/${colecao}/${id}`, dados);
    const hoje = t.get('Util').hoje();
    s('insumos', 'ativo', { nome: 'Farinha', un: 'g' });
    s('insumos', 'removido', { nome: 'Cacau', un: 'g' });
    s('lotes', 'lote-ativo', { insumoId: 'ativo', qtd: 100, qtdAtual: 100, data: hoje });
    s('lotes', 'lote-removido', { insumoId: 'removido', qtd: 50, qtdAtual: 50, data: hoje });
    s('custos', 'lote-ativo', { loteId: 'lote-ativo', custo: 0.1 });
    s('custos', 'lote-removido', { loteId: 'lote-removido', custo: 1 });
    t.get('Data').start(); t.root.$digest();
    const tela = montar(t, `<tz-financeiro-page secao="${secao}"></tz-financeiro-page>`);
    return { t, tela, ctrl: tela.ctrl('tz-financeiro-page', 'tzFinanceiroPage') };
  }

  test('compras e lançamentos consideram só ingredientes cadastrados', () => {
    const { ctrl } = montarFinanceiro();
    expect(ctrl.resumo.compras).toBe(60);
    expect(ctrl.lancamentos.filter(x => x.tipo === 'compra').map(x => x.id)).toEqual(['compra-lote-ativo', 'compra-lote-removido']);
  });

  test('excluir o ingrediente retira seu custo do resumo mensal e anual', async () => {
    const { t, tela, ctrl } = montarFinanceiro();
    await t.get('Db').del('insumos', 'removido'); await settle(t);
    expect(ctrl.resumo.compras).toBe(10);
    expect(ctrl.resumoAnual.compras).toBe(10);
    expect(ctrl.lancamentos.filter(x => x.tipo === 'compra').map(x => x.id)).toEqual(['compra-lote-ativo']);
  });
  test('exibe despesas negativas nos lançamentos do período', () => {
    const { t, tela } = montarFinanceiro('lancamentos');
    t.fb.semear('lojas/L1/movimentos/aluguel', { tipo: 'despesa', descricao: 'Aluguel', valor: 32.5, data: t.get('Util').hoje() }); t.root.$digest();
    expect(tela.texto()).toContain('Aluguel'); expect(tela.texto()).toMatch(/-\s*R\$\s*32,50|R\$\s*-\s*32,50/);
  });
  test('ordena lançamentos pela data e pelo horário mais recente', () => {
    const { t, ctrl } = montarFinanceiro(), hoje = t.get('Util').hoje();
    t.fb.semear('lojas/L1/movimentos/cedo', { tipo: 'despesa', descricao: 'Cedo', valor: 1, data: hoje, criadoEm: 1000 });
    t.fb.semear('lojas/L1/movimentos/tarde', { tipo: 'despesa', descricao: 'Tarde', valor: 2, data: hoje, criadoEm: 2000 });
    t.root.$digest();
    expect(ctrl.lancamentos.slice(0, 2).map(x => x.id)).toEqual(['tarde', 'cedo']);
  });
  test('edita uma despesa manual na própria lista', async () => {
    const { t, ctrl } = montarFinanceiro(), hoje = t.get('Util').hoje();
    t.fb.semear('lojas/L1/movimentos/aluguel', { tipo: 'despesa', descricao: 'Aluguel', valor: 30, data: hoje }); t.root.$digest();
    const linha = ctrl.lancamentos.find(x => x.id === 'aluguel'); ctrl.iniciarEdicaoLancamento(linha);
    linha.edicao = { descricao: 'Aluguel atualizado', valor: 45, data: hoje };
    await ctrl.salvarEdicaoLancamento(linha); await settle(t);
    expect(t.fb.dados['lojas/L1/movimentos/aluguel']).toMatchObject({ descricao: 'Aluguel atualizado', valor: 45, data: hoje });
  });
  test('exclui uma despesa manual após confirmação', async () => {
    const { t, ctrl } = montarFinanceiro();
    jest.spyOn(t.get('Confirmacao'), 'perguntar').mockResolvedValue(true);
    t.fb.semear('lojas/L1/movimentos/aluguel', { tipo: 'despesa', descricao: 'Aluguel', valor: 30, data: t.get('Util').hoje() }); t.root.$digest();
    await ctrl.excluirLancamento(ctrl.lancamentos.find(x => x.id === 'aluguel')); await settle(t);
    expect(t.fb.dados['lojas/L1/movimentos/aluguel']).toBeUndefined();
  });
  test('edita uma compra e atualiza o lote e o custo financeiro', async () => {
    const { t, ctrl } = montarFinanceiro(), linha = ctrl.lancamentos.find(x => x.id === 'compra-lote-ativo');
    ctrl.iniciarEdicaoLancamento(linha); linha.edicao = { quantidade: 80, valor: 24, data: t.get('Util').hoje(), fornecedor: 'Atacado', validade: '2027-01-01' };
    await ctrl.salvarEdicaoLancamento(linha); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/lote-ativo']).toMatchObject({ qtd: 80, qtdAtual: 80, fornecedor: 'Atacado' });
    expect(t.fb.dados['lojas/L1/custos/lote-ativo'].custo).toBeCloseTo(0.3);
  });
});

describe('Financeiro: indicadores, fiado, impostos, categorias e exportação', () => {
  function loja(perfil = { papel: 'dono', nome: 'Dona' }) {
    const t = cria(['taiste.financeiro']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    const hoje = t.get('Util').hoje(); const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('insumos', 'f', { nome: 'Farinha', un: 'g' }); s('lotes', 'f1', { insumoId: 'f', qtd: 600, qtdAtual: 600, data: hoje }); s('custos', 'f1', { loteId: 'f1', custo: 0.01 });
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 6, ficha: [{ insumoId: 'f', qtd: 600 }] });   // custo por unidade: R$ 1,00
    s('encomendas', 'e1', { cliente: 'Lu', status: 'entregue', forma: 'fiado', dataFinanceiro: hoje, finalizadoEm: 1, valorFinanceiro: 50, total: 50, sinal: 0, entrega: hoje + 'T10:00', itens: [{ prodId: 'b', qtd: 10, preco: 5, nome: 'Brownie' }] });
    s('encomendas', 'e2', { cliente: 'Ana', status: 'entregue', forma: 'cartao', dataFinanceiro: hoje, finalizadoEm: 2, valorFinanceiro: 100, total: 100, sinal: 0, entrega: hoje + 'T11:00', itens: [{ prodId: 'b', qtd: 20, preco: 5, nome: 'Brownie' }] });
    t.get('Data').start(); t.root.$digest();
    const tela = montar(t, '<tz-financeiro-page></tz-financeiro-page>');
    return { t, tela, hoje, c: tela.ctrl('tz-financeiro-page', 'tzFinanceiroPage'), dados: t.fb.dados };
  }

  test('indicadores do período: pedidos, ticket médio, custo pela ficha, lucro e pagamentos', () => {
    const { c } = loja();
    expect(c.ind).toMatchObject({ pedidos: 2, vendas: 150, ticketMedio: 75, custoProdutos: 30, lucro: 120 });
    expect(c.pagamentos.map(p => p.nome)).toEqual(['Cartão', 'Fiado']); expect(c.topProdutos[0]).toMatchObject({ nome: 'Brownie', qtd: 30, receita: 150, lucro: 120 });
  });

  test('fiado a receber: marcar como recebido tira da lista e grava recebidoEm no pedido', async () => {
    const { t, c, dados } = loja(); expect(c.receber.fiado.map(f => f.cliente)).toEqual(['Lu']);
    await c.receberFiado(c.receber.fiado[0]); await settle(t);
    expect(typeof dados['lojas/L1/encomendas/e1'].recebidoEm).toBe('number'); expect(c.receber.fiado).toEqual([]);
  });

  test('reabrir um pedido entregue limpa o "recebido" (para o fiado voltar a valer na próxima entrega)', async () => {
    const { t, c, dados } = loja(); await c.receberFiado(c.receber.fiado[0]); await settle(t);
    await t.get('Db').set('encomendas', 'e1', { status: 'pronta', dataFinanceiro: null, finalizadoEm: null, valorFinanceiro: null, recebidoEm: null }); await settle(t);
    expect(dados['lojas/L1/encomendas/e1'].recebidoEm).toBeNull();
  });

  test('configuração fiscal: valida taxa e data, grava em config/fiscal e recalcula o imposto', async () => {
    const { t, c, dados } = loja();
    expect(c.imposto.regime).toBe('nenhum');
    for (const ruim of [{ regime: 'mei', taxaCartao: -1 }, { regime: 'mei', taxaCartao: 25 }, { regime: 'mei', taxaCartao: 3, inicioAtividade: undefined }]) expect(await c.salvarConfig(ruim)).toBe(false);
    expect(dados['lojas/L1/config/fiscal']).toBeUndefined();
    expect(await c.salvarConfig({ regime: 'mei', taxaCartao: '3', inicioAtividade: '2026-03-10' })).toBe(true); await settle(t);
    expect(dados['lojas/L1/config/fiscal']).toEqual({ regime: 'mei', taxaCartao: 3, inicioAtividade: '2026-03-10' });
    expect(c.imposto).toMatchObject({ regime: 'mei', das: 82.05 }); expect(c.ind.taxaCartao).toBe(3);   // 3% de R$ 100 em cartão
  });

  test('despesa com categoria alimenta "despesas por categoria" e é editável', async () => {
    const { t, c, dados, hoje } = loja();
    c.novaDespesa = { descricao: 'Caixas', valor: 40, categoria: 'Embalagens' }; await c.salvarDespesa(); await settle(t);
    expect(c.categoriasDespesa.map(x => [x.nome, x.valor])).toEqual([['Embalagens', 40], ['Ingredientes (compras de estoque)', 6]]);   // 600 g comprados a R$ 0,01
    const m = c.lancamentos.find(x => x.descricao === 'Caixas'); c.iniciarEdicaoLancamento(m); expect(m.edicao.categoria).toBe('Embalagens');
    m.edicao.categoria = 'Marketing e divulgação'; await c.salvarEdicaoLancamento(m); await settle(t);
    expect(Object.values(dados).find(d => d.descricao === 'Caixas').categoria).toBe('Marketing e divulgação');
  });

  test('despesa antiga sem categoria vira "Outros"', async () => {
    const { t, c } = loja(); t.fb.semear('lojas/L1/movimentos/d0', { tipo: 'despesa', descricao: 'Luz', valor: 60, data: c.resumo.ate }); t.root.$digest();
    expect(c.categoriasDespesa[0]).toMatchObject({ nome: 'Outros', valor: 60 });
  });

  test('exportar gera CSV do período com nome em formato brasileiro', async () => {
    const { c, hoje } = loja(); const partes = [], original = window.Blob, clique = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { partes.push(this.download); });
    window.Blob = function (p) { partes.push(p[0]); }; window.URL.createObjectURL = jest.fn(() => 'blob:x'); window.URL.revokeObjectURL = jest.fn();
    c.exportar(); window.Blob = original; clique.mockRestore();
    const [br] = [hoje.split('-').reverse().join('-')]; expect(partes[1]).toMatch(new RegExp('^financeiro-\\d{2}-\\d{2}-\\d{4}-a-' + br + '\\.csv$'));
    expect(partes[0]).toContain('Data;Tipo;Descrição;Categoria;Valor (R$)'); expect(partes[0]).toContain('Encomenda Ana;;100,00');
  });

  test('permissões: financeiro sem custos não vê custo/lucro; só a dona configura; sem financeiro não há imposto', () => {
    const f = loja({ papel: 'func', perms: { financeiro: true, encomendas: true } }).c;
    expect(f).toMatchObject({ verCustos: false, verImpostos: true, podeConfigurar: false, podeReceber: true }); expect(f.topProdutos[0].lucro).toBeNull();
    const e = loja({ papel: 'func', perms: { encomendas: true } }).c; expect(e.imposto).toBeNull();
  });
});

describe('Financeiro: seções da tela', () => {
  function loja(perfil = { papel: 'dono', nome: 'Dona' }) {
    const t = cria(['taiste.financeiro']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = perfil;
    const hoje = t.get('Util').hoje(), s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('produtos', 'b', { nome: 'Brownie', preco: 5, rend: 1, ficha: [] });
    s('encomendas', 'e1', { cliente: 'Lu', status: 'entregue', forma: 'fiado', dataFinanceiro: hoje, finalizadoEm: 1, valorFinanceiro: 50, total: 50, sinal: 0, entrega: hoje + 'T10:00', itens: [{ prodId: 'b', qtd: 10, preco: 5, nome: 'Brownie' }] });
    s('config', 'fiscal', { regime: 'mei', taxaCartao: 0, inicioAtividade: '' });
    s('movimentos', 'd1', { tipo: 'despesa', descricao: 'Luz', valor: 20, data: hoje, categoria: 'Energia, água e gás' });
    t.get('Data').start(); t.root.$digest();
    return t;
  }
  const abre = (t, secao) => { const tela = montar(t, `<tz-financeiro-page secao="${secao}"></tz-financeiro-page>`); return { tela, texto: tela.texto(), ctrl: tela.ctrl('tz-financeiro-page', 'tzFinanceiroPage') }; };

  test('a dona vê as 5 seções no menu e a ativa fica marcada', () => {
    const { tela } = abre(loja(), 'lancamentos'); const links = tela.$$('.subnav a');
    expect(links.map(a => a.textContent.trim())).toEqual(['Resumo', 'Lançamentos', 'A receber', 'Impostos', 'Visão anual']);
    expect(links.map(a => a.getAttribute('href'))).toEqual(['#!/financeiro', '#!/financeiro/lancamentos', '#!/financeiro/receber', '#!/financeiro/impostos', '#!/financeiro/anual']);
    expect(tela.$('.subnav a.on').textContent.trim()).toBe('Lançamentos');
  });
  test('Resumo: período, quatro números principais e indicadores; nada de lançamentos nem impostos', () => {
    const { texto, tela } = abre(loja(), 'resumo');
    ['PERÍODO', 'Esta semana', 'Este mês', 'Vendas finalizadas', 'Compras de estoque', 'Outras despesas', 'Resultado do período', 'Indicadores do período', 'Ticket médio', 'Lucro estimado', 'Despesas por categoria', 'Energia, água e gás'].forEach(x => expect(texto).toContain(x));
    ['Registrar despesa', 'Marcar como recebido', 'DAS-MEI', 'Resumo por ano'].forEach(x => expect(texto).not.toContain(x));
    expect(tela.$$('.fin-kpis .metric').length).toBeGreaterThanOrEqual(4);
  });
  test('Lançamentos: registrar despesa com categoria, lista e exportação', () => {
    const { texto, tela } = abre(loja(), 'lancamentos');
    ['Registrar despesa', 'Salvar despesa', 'Lançamentos do período', 'Exportar para o contador', 'Luz', 'Energia, água e gás', 'PERÍODO'].forEach(x => expect(texto).toContain(x));
    expect(tela.$$('select').length).toBeGreaterThanOrEqual(1); expect(texto).not.toContain('Indicadores do período');
  });
  test('A receber, Impostos e Visão anual mostram só o seu conteúdo (sem a barra de período)', () => {
    const t = loja();
    const r = abre(t, 'receber'); expect(r.texto).toContain('Marcar como recebido'); expect(r.texto).not.toContain('PERÍODO');
    const i = abre(t, 'impostos'); ['Imposto do mês', 'DAS-MEI', 'R$ 82,05', 'Configurações fiscais', 'Salvar configurações'].forEach(x => expect(i.texto).toContain(x)); expect(i.texto).not.toContain('PERÍODO');
    const a = abre(t, 'anual'); ['Visão mensal', 'Resumo por ano', 'Resultado anual'].forEach(x => expect(a.texto).toContain(x)); expect(a.texto).not.toContain('PERÍODO');
  });
  test('trocar o período pelos botões recalcula e marca o botão escolhido', () => {
    const { tela, ctrl } = abre(loja(), 'resumo'); expect(tela.$('.seg button.on').textContent).toBe('Este mês');
    tela.clica('.seg button:first-child'); expect(ctrl.periodo).toBe('semana'); expect(tela.$('.seg button.on').textContent).toBe('Esta semana');
  });
  test('sem permissão de encomendas/financeiro só há as seções liberadas; seção proibida cai no Resumo', () => {
    const t = loja({ papel: 'func', perms: { custos: true } });
    const { tela, ctrl } = abre(t, 'impostos');
    expect(tela.$$('.subnav a').map(a => a.textContent.trim())).toEqual(['Resumo', 'Lançamentos', 'Visão anual']);
    expect(ctrl.ativa).toBe('resumo'); expect(tela.texto()).not.toContain('DAS-MEI'); expect(tela.$('.subnav a.on').textContent.trim()).toBe('Resumo');
  });
  test('sem informar a seção abre o Resumo', () => expect(abre(loja(), '').ctrl.ativa).toBe('resumo'));
  test('os cartões não ficam colados: os blocos com vários cartões são grades com espaçamento', () => {
    const css = require('fs').readFileSync(require('path').join(__dirname, '../../../../src/styles/components.css'), 'utf8');
    expect(css).toMatch(/\.fin-secao, tz-fin-indicadores, tz-fin-receber, tz-fin-impostos \{ display: grid; gap: 24px/);
  });
});

describe('Estoque: aba Validades na tela completa', () => {
  test('mostra a data em dd/mm/aaaa, o prazo e nenhum campo de edição de validade', () => {
    const t = cria(['taiste.estoque']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    t.fb.semear('lojas/L1/insumos/f', { nome: 'Farinha', un: 'g', min: 0 }); t.fb.semear('lojas/L1/lotes/l1', { insumoId: 'f', qtd: 10, qtdAtual: 10, validade: t.get('Util').daquiADias(400), data: t.get('Util').hoje() });
    t.get('Data').start(); t.root.$digest();
    const tela = montar(t, '<tz-estoque-page secao="validade"></tz-estoque-page>');
    expect(tela.texto()).toMatch(/\d{2}\/\d{2}\/\d{4}/); expect(tela.texto()).toMatch(/Falta 1 ano.* para vencer/); expect(tela.$$('input[br-date]')).toHaveLength(0);
  });
});
