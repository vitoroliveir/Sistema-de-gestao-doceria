// Ataques e abusos contra o firestore.rules REAL, avaliados pelo avaliador de regras. Cada teste descreve o que um usuário
// mal-intencionado (ou descuidado) tentaria; a regra correta é NEGAR. Também há o contraponto: o uso legítimo continua liberado.
const { regrasDoProjeto, tentar } = require('../../helpers/auditoria-regras');
const R = regrasDoProjeto();

const perfil = (papel, perms = {}, loja = 'L1') => ({ nome: 'N', email: 'n@t.com', cargo: '', lojaId: loja, papel, perms });
const BANCO = (extra = {}) => Object.assign({
  'usuarios/uD': perfil('dono'), 'usuarios/uO': perfil('dono', {}, 'L2'), 'lojas/L1': { nome: 'A', donoUid: 'uD' }, 'lojas/L2': { nome: 'B', donoUid: 'uO' }
}, extra);
const comPerms = (perms, id = 'uF') => BANCO({ ['usuarios/' + id]: perfil('func', perms) });
const L = 'lojas/L1/';
const hoje = '2026-12-15';

const mov = (o) => Object.assign({ tipo: 'despesa', descricao: 'Luz', valor: 10, data: hoje, categoria: 'Outros', criadoEm: 1 }, o);
const venda = { tipo: 'receita', descricao: 'Encomenda Ana', valor: 50, data: hoje, encomendaId: 'e1', criadoEm: 1 };
const entrada = { tipo: 'entrada', insumoId: 'f', insumoNome: 'Farinha', quantidade: 10, valor: 5, fornecedor: '', validade: '', observacao: '', data: hoje, criadoEm: 1, loteId: 'l1' };
const saida = { tipo: 'saida', insumoId: 'f', insumoNome: 'Farinha', unidade: 'g', quantidade: 5, solicitada: 5, data: hoje, criadoEm: 1, lotes: [], receitaId: '', receitaNome: 'x', observacao: '' };
const produto = (o = {}) => Object.assign({ nome: 'Brownie', preco: 5, rend: 6, observacao: '', ficha: [] }, o);
const insumo = (o = {}) => Object.assign({ nome: 'Farinha', un: 'g', min: 0, tipo: 'Ingrediente', marca: '', fornecedor: '', vegano: true, alerg: [] }, o);
const pedido = (o = {}) => Object.assign({ cliente: 'Ana', tel: '', entrega: '2026-12-24T15:30', forma: 'pix', sinal: 0, observacoes: '', itens: [{ prodId: 'b', qtd: 1, preco: 5, nome: 'B' }], total: 5, status: 'pedido', criadoEm: 1, comentarios: [] }, o);

const t = (nome, esperado, args) => test((esperado ? 'LIBERA: ' : 'NEGA: ') + nome, () => expect(tentar(R, Object.assign({ uid: 'uF' }, args))).toBe(esperado));

describe('Cadastro de lojas (nada de estranhos criando lojas)', () => {
  const novoDono = { nome: 'Ana', email: 'a@t.com', lojaId: 'LX', papel: 'dono', perms: {} };
  const lojaNova = { nome: 'Doce', donoUid: 'uX', criadoEm: 1 };
  const lote = (aberto) => { const antes = aberto ? { 'cadastro/aberto': { ativo: true } } : {}; const depois = Object.assign({}, antes, { 'usuarios/uX': novoDono, 'lojas/LX': lojaNova }); return { antes, depois }; };
  const cadastro = (aberto) => { const { antes, depois } = lote(aberto);
    return [tentar(R, { uid: 'uX', metodo: 'create', caminho: 'lojas/LX', depois: lojaNova, banco: antes, bancoDepois: depois }),
      tentar(R, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uX', depois: novoDono, banco: antes, bancoDepois: depois })]; };

  test('NEGA: com o cadastro fechado, ninguém cria loja nem perfil de dona', () => expect(cadastro(false)).toEqual([false, false]));
  test('LIBERA: com o cadastro aberto (documento cadastro/aberto), a primeira dona consegue se cadastrar', () => expect(cadastro(true)).toEqual([true, true]));
  t('um estranho cria só o documento da loja (sem perfil de dona junto), mesmo com cadastro aberto', false,
    { uid: 'uX', metodo: 'create', caminho: 'lojas/LX', depois: lojaNova, banco: { 'cadastro/aberto': {} }, bancoDepois: { 'cadastro/aberto': {} } });
  t('quem já tem loja cria outra loja', false, { uid: 'uD', metodo: 'create', caminho: 'lojas/LY', depois: { nome: 'Y', donoUid: 'uD', criadoEm: 1 }, banco: BANCO({ 'cadastro/aberto': {} }), bancoDepois: BANCO({ 'cadastro/aberto': {} }) });
  t('um estranho se declara dono de uma loja que já existe', false, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uX', depois: Object.assign({}, novoDono, { lojaId: 'L1' }), banco: BANCO({ 'cadastro/aberto': {} }) });
  t('perfil de dona com permissões ou campos extras (tentativa de escalada)', false, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uX', depois: Object.assign({}, novoDono, { admin: true }), banco: { 'cadastro/aberto': {} } });
  t('perfil de dona com perms preenchidas', false, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uX', depois: Object.assign({}, novoDono, { perms: { dono: true } }), banco: { 'cadastro/aberto': {} } });
  t('criar o perfil de outra pessoa como dono', false, { uid: 'uX', metodo: 'create', caminho: 'usuarios/uY', depois: novoDono, banco: { 'cadastro/aberto': {} } });
  t('alterar ou apagar a loja depois de criada', false, { uid: 'uD', metodo: 'update', caminho: 'lojas/L1', antes: { nome: 'A', donoUid: 'uD' }, depois: { nome: 'Z', donoUid: 'uD' }, banco: BANCO() });
  t('apagar a loja', false, { uid: 'uD', metodo: 'delete', caminho: 'lojas/L1', antes: { nome: 'A', donoUid: 'uD' }, banco: BANCO() });
  t('qualquer um consulta se o cadastro está aberto (a tela de login usa isso)', true, { uid: null, metodo: 'get', caminho: 'cadastro/aberto', antes: {}, banco: {} });
  t('mas ninguém lista a coleção de cadastro', false, { uid: null, metodo: 'list', caminho: 'cadastro/x', antes: {}, banco: {} });
  t('mas ninguém grava o marcador de cadastro pelo app', false, { uid: 'uD', metodo: 'create', caminho: 'cadastro/aberto', depois: { ativo: true }, banco: BANCO() });
});

describe('Escalada de privilégio e equipe', () => {
  const func = perfil('func', { encomendas: true });
  t('funcionário vira dono do próprio perfil', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { papel: 'dono' }), banco: comPerms({ encomendas: true }) });
  t('funcionário se dá novas permissões', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { perms: { financeiro: true } }), banco: comPerms({ encomendas: true }) });
  t('funcionário troca de loja', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { lojaId: 'L2' }), banco: comPerms({ encomendas: true }) });
  t('funcionário cria outro funcionário', false, { uid: 'uF', metodo: 'create', caminho: 'usuarios/uN', depois: Object.assign({}, func), banco: comPerms({ encomendas: true }) });
  t('funcionário apaga a dona', false, { uid: 'uF', metodo: 'delete', caminho: 'usuarios/uD', antes: perfil('dono'), banco: comPerms({ encomendas: true }) });
  t('a dona cria funcionário com permissão válida', true, { uid: 'uD', metodo: 'create', caminho: 'usuarios/uN', depois: func, banco: BANCO() });
  t('a dona cria outro DONO dentro da loja', false, { uid: 'uD', metodo: 'create', caminho: 'usuarios/uN', depois: perfil('dono'), banco: BANCO() });
  t('a dona cria funcionário com permissão inventada (dono/admin)', false, { uid: 'uD', metodo: 'create', caminho: 'usuarios/uN', depois: perfil('func', { dono: true }), banco: BANCO() });
  t('a dona cria funcionário em outra loja', false, { uid: 'uD', metodo: 'create', caminho: 'usuarios/uN', depois: perfil('func', {}, 'L2'), banco: BANCO() });
  t('a dona apaga o próprio perfil (deixaria a loja sem dona)', false, { uid: 'uD', metodo: 'delete', caminho: 'usuarios/uD', antes: perfil('dono'), banco: BANCO() });
  t('a dona edita funcionário de OUTRA loja', false, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uZ', antes: perfil('func', {}, 'L2'), depois: perfil('func', { financeiro: true }, 'L2'), banco: BANCO({ 'usuarios/uZ': perfil('func', {}, 'L2') }) });
  t('a dona apaga funcionário de OUTRA loja', false, { uid: 'uD', metodo: 'delete', caminho: 'usuarios/uZ', antes: perfil('func', {}, 'L2'), banco: BANCO({ 'usuarios/uZ': perfil('func', {}, 'L2') }) });
  t('a dona ajusta permissões de funcionário da própria loja', true, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { perms: { financeiro: true }, cargo: 'Sócia' }), banco: comPerms({ encomendas: true }) });
  t('a dona edita o NOME do funcionário', true, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'Bia Silva' }), banco: comPerms({ encomendas: true }) });
  t('a dona deixa o nome do funcionário vazio', false, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: '' }), banco: comPerms({ encomendas: true }) });
  t('a dona troca o e-mail do funcionário pelo banco', false, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { email: 'outro@t.com' }), banco: comPerms({ encomendas: true }) });
  // Configurações da própria conta: só nome e função, só do próprio perfil
  t('funcionário edita o próprio nome e a própria função (Configurações)', true, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'Bia Silva', cargo: 'Confeiteira' }), banco: comPerms({ encomendas: true }) });
  t('a dona edita o próprio nome e a própria função (Configurações)', true, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uD', antes: perfil('dono'), depois: Object.assign({}, perfil('dono'), { nome: 'Ana Souza', cargo: 'Sócia' }), banco: BANCO() });
  t('a dona edita o próprio perfil quando ele ainda não tem o campo função', true, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uD', antes: { nome: 'N', email: 'n@t.com', lojaId: 'L1', papel: 'dono', perms: {} }, depois: { nome: 'Ana', cargo: 'Sócia', email: 'n@t.com', lojaId: 'L1', papel: 'dono', perms: {} }, banco: BANCO() });
  t('funcionário deixa o próprio nome vazio', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: '' }), banco: comPerms({ encomendas: true }) });
  t('funcionário usa nome com mais de 120 letras', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'x'.repeat(121) }), banco: comPerms({ encomendas: true }) });
  t('funcionário usa função com mais de 60 letras', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { cargo: 'x'.repeat(61) }), banco: comPerms({ encomendas: true }) });
  t('funcionário troca o próprio e-mail pelo banco', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { email: 'outro@t.com' }), banco: comPerms({ encomendas: true }) });
  t('funcionário aproveita a edição do nome para virar dono', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'Chefe', papel: 'dono' }), banco: comPerms({ encomendas: true }) });
  t('funcionário aproveita a edição do nome para ganhar permissões', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'Bia', perms: { financeiro: true, custos: true } }), banco: comPerms({ encomendas: true }) });
  t('funcionário aproveita a edição do nome para trocar de loja', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'Bia', lojaId: 'L2' }), banco: comPerms({ encomendas: true }) });
  t('a dona aproveita a edição do próprio nome para trocar de loja', false, { uid: 'uD', metodo: 'update', caminho: 'usuarios/uD', antes: perfil('dono'), depois: Object.assign({}, perfil('dono'), { nome: 'Ana', lojaId: 'L2' }), banco: BANCO() });
  t('funcionário edita o nome de OUTRO funcionário', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uG', antes: perfil('func'), depois: Object.assign({}, perfil('func'), { nome: 'Outro' }), banco: comPerms({ encomendas: true, }) });
  t('funcionário edita o nome da dona', false, { uid: 'uF', metodo: 'update', caminho: 'usuarios/uD', antes: perfil('dono'), depois: Object.assign({}, perfil('dono'), { nome: 'Chefe' }), banco: comPerms({ encomendas: true }) });
  t('sem login edita um perfil', false, { uid: null, metodo: 'update', caminho: 'usuarios/uF', antes: func, depois: Object.assign({}, func, { nome: 'X' }), banco: comPerms({ encomendas: true }) });
  t('a dona remove funcionário da própria loja', true, { uid: 'uD', metodo: 'delete', caminho: 'usuarios/uF', antes: func, banco: comPerms({ encomendas: true }) });
  t('funcionário lê o perfil de outro funcionário', false, { uid: 'uF', metodo: 'get', caminho: 'usuarios/uG', antes: perfil('func'), banco: comPerms({ encomendas: true }) });
  t('funcionário lê o próprio perfil', true, { uid: 'uF', metodo: 'get', caminho: 'usuarios/uF', antes: func, banco: comPerms({ encomendas: true }) });
});

describe('Isolamento entre lojas e acesso sem login', () => {
  const colecoes = ['insumos', 'lotes', 'custos', 'movimentos', 'produtos', 'encomendas', 'config'];
  colecoes.forEach(c => {
    t('dona da loja B lê ' + c + ' da loja A', false, { uid: 'uO', metodo: 'get', caminho: L + c + '/x', antes: { a: 1 }, banco: BANCO() });
    t('dona da loja B grava em ' + c + ' da loja A', false, { uid: 'uO', metodo: 'create', caminho: L + c + '/x', depois: { a: 1 }, banco: BANCO() });
    t('sem login lê ' + c, false, { uid: null, metodo: 'get', caminho: L + c + '/x', antes: { a: 1 }, banco: BANCO() });
    t('sem login grava em ' + c, false, { uid: null, metodo: 'create', caminho: L + c + '/x', depois: { a: 1 }, banco: BANCO() });
  });
  t('sem login lê perfis', false, { uid: null, metodo: 'get', caminho: 'usuarios/uD', antes: perfil('dono'), banco: BANCO() });
  t('sem login lê a loja', false, { uid: null, metodo: 'get', caminho: 'lojas/L1', antes: {}, banco: BANCO() });
  t('conta sem perfil (ex.: funcionário removido) não lê nem grava nada', false, { uid: 'uRemovido', metodo: 'get', caminho: L + 'produtos/b', antes: produto(), banco: BANCO() });
  t('conta sem perfil não grava', false, { uid: 'uRemovido', metodo: 'create', caminho: L + 'movimentos/m', depois: mov(), banco: BANCO() });
  t('coleção desconhecida é negada', false, { uid: 'uD', metodo: 'create', caminho: L + 'segredos/x', depois: { a: 1 }, banco: BANCO() });
  t('documento fora de /lojas e /usuarios é negado', false, { uid: 'uD', metodo: 'create', caminho: 'qualquer/x', depois: { a: 1 }, banco: BANCO() });
});

describe('Financeiro: cada permissão só mexe no que lhe cabe', () => {
  const so = k => comPerms({ [k]: true });
  // quem só tem "encomendas": só a receita da própria entrega
  t('encomendas cria a receita da entrega', true, { metodo: 'create', caminho: L + 'movimentos/e1-receita', depois: venda, banco: so('encomendas') });
  t('encomendas atualiza a receita da entrega', true, { metodo: 'update', caminho: L + 'movimentos/e1-receita', antes: venda, depois: Object.assign({}, venda, { valor: 60 }), banco: so('encomendas') });
  t('encomendas apaga a receita da entrega (reabrir pedido)', true, { metodo: 'delete', caminho: L + 'movimentos/e1-receita', antes: venda, banco: so('encomendas') });
  t('encomendas apaga receita que já não existe', true, { metodo: 'delete', caminho: L + 'movimentos/e9-receita', antes: null, banco: so('encomendas') });
  t('encomendas cria despesa', false, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov(), banco: so('encomendas') });
  t('encomendas apaga despesa', false, { metodo: 'delete', caminho: L + 'movimentos/m1', antes: mov(), banco: so('encomendas') });
  t('encomendas apaga entrada de estoque', false, { metodo: 'delete', caminho: L + 'movimentos/m1', antes: entrada, banco: so('encomendas') });
  t('encomendas transforma a receita em despesa', false, { metodo: 'update', caminho: L + 'movimentos/e1-receita', antes: venda, depois: Object.assign({}, venda, { tipo: 'despesa' }), banco: so('encomendas') });
  t('encomendas altera estoque (lote)', false, { metodo: 'update', caminho: L + 'lotes/l1', antes: { insumoId: 'f', qtd: 10, qtdAtual: 10 }, depois: { insumoId: 'f', qtd: 10, qtdAtual: 0 }, banco: so('encomendas') });
  // quem só tem "estoque"
  t('estoque registra entrada e saída', true, { metodo: 'create', caminho: L + 'movimentos/m1', depois: entrada, banco: so('estoque') });
  t('estoque registra saída', true, { metodo: 'create', caminho: L + 'movimentos/m2', depois: saida, banco: so('estoque') });
  t('estoque forja uma receita (venda falsa)', false, { metodo: 'create', caminho: L + 'movimentos/m3', depois: mov({ tipo: 'receita', descricao: 'Venda', valor: 9999 }), banco: so('estoque') });
  t('estoque forja uma despesa', false, { metodo: 'create', caminho: L + 'movimentos/m3', depois: mov(), banco: so('estoque') });
  t('estoque (sem editar) altera uma saída', false, { metodo: 'update', caminho: L + 'movimentos/m2', antes: saida, depois: Object.assign({}, saida, { quantidade: 1 }), banco: so('estoque') });
  t('estoque apaga despesa do financeiro', false, { metodo: 'delete', caminho: L + 'movimentos/m1', antes: mov(), banco: comPerms({ estoque: true, editar: true }) });
  t('estoque apaga a receita de uma venda', false, { metodo: 'delete', caminho: L + 'movimentos/e1-receita', antes: venda, banco: comPerms({ estoque: true, editar: true }) });
  t('estoque com editar corrige uma saída', true, { metodo: 'update', caminho: L + 'movimentos/m2', antes: saida, depois: Object.assign({}, saida, { quantidade: 1, solicitada: 1 }), banco: comPerms({ estoque: true, editar: true }) });
  t('estoque com editar apaga uma entrada', true, { metodo: 'delete', caminho: L + 'movimentos/m1', antes: entrada, banco: comPerms({ estoque: true, editar: true }) });
  // quem tem "custos" ou "financeiro"
  ['custos', 'financeiro'].forEach(k => {
    t(k + ' registra despesa', true, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov(), banco: so(k) });
    t(k + ' edita despesa manual', true, { metodo: 'update', caminho: L + 'movimentos/m1', antes: mov(), depois: mov({ valor: 12, categoria: 'Aluguel' }), banco: so(k) });
    t(k + ' apaga despesa manual', true, { metodo: 'delete', caminho: L + 'movimentos/m1', antes: mov(), banco: so(k) });
    t(k + ' inventa uma receita manual', false, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov({ tipo: 'receita', valor: 5000 }), banco: so(k) });
    t(k + ' apaga a receita gerada por encomenda', false, { metodo: 'delete', caminho: L + 'movimentos/e1-receita', antes: venda, banco: so(k) });
    t(k + ' edita a receita gerada por encomenda', false, { metodo: 'update', caminho: L + 'movimentos/e1-receita', antes: venda, depois: Object.assign({}, venda, { valor: 1 }), banco: so(k) });
    t(k + ' apaga entrada/saída de estoque', false, { metodo: 'delete', caminho: L + 'movimentos/m1', antes: entrada, banco: so(k) });
    t(k + ' edita saída de estoque', false, { metodo: 'update', caminho: L + 'movimentos/m2', antes: saida, depois: Object.assign({}, saida, { quantidade: 0 }), banco: so(k) });
    t(k + ' muda o tipo do lançamento', false, { metodo: 'update', caminho: L + 'movimentos/m1', antes: mov(), depois: mov({ tipo: 'receita' }), banco: so(k) });
  });
  // dados inválidos
  t('despesa com valor negativo', false, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov({ valor: -50 }), banco: so('financeiro') });
  t('despesa com data fora do padrão aaaa-mm-dd', false, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov({ data: '15/12/2026' }), banco: so('financeiro') });
  t('despesa com descrição gigante', false, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov({ descricao: 'x'.repeat(5000) }), banco: so('financeiro') });
  t('lançamento com tipo inventado', false, { metodo: 'create', caminho: L + 'movimentos/m1', depois: mov({ tipo: 'bonus' }), banco: so('financeiro') });
  t('a dona grava despesa válida', true, { uid: 'uD', metodo: 'create', caminho: L + 'movimentos/m1', depois: mov(), banco: BANCO() });
});

describe('Configurações fiscais', () => {
  const cfg = { regime: 'mei', taxaCartao: 2.5, inicioAtividade: '2026-03-10' };
  t('a dona salva as configurações', true, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: cfg, banco: BANCO() });
  t('a dona altera as configurações', true, { uid: 'uD', metodo: 'update', caminho: L + 'config/fiscal', antes: cfg, depois: Object.assign({}, cfg, { regime: 'simples1' }), banco: BANCO() });
  t('funcionário com financeiro altera as configurações', false, { metodo: 'update', caminho: L + 'config/fiscal', antes: cfg, depois: Object.assign({}, cfg, { regime: 'nenhum' }), banco: comPerms({ financeiro: true }) });
  t('funcionário com financeiro lê as configurações', true, { metodo: 'get', caminho: L + 'config/fiscal', antes: cfg, banco: comPerms({ financeiro: true }) });
  t('funcionário só com encomendas lê as configurações', false, { metodo: 'get', caminho: L + 'config/fiscal', antes: cfg, banco: comPerms({ encomendas: true }) });
  t('regime inventado', false, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: Object.assign({}, cfg, { regime: 'isento' }), banco: BANCO() });
  t('taxa de cartão absurda', false, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: Object.assign({}, cfg, { taxaCartao: 90 }), banco: BANCO() });
  t('taxa de cartão negativa', false, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: Object.assign({}, cfg, { taxaCartao: -1 }), banco: BANCO() });
  t('campo extra nas configurações', false, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: Object.assign({}, cfg, { x: 1 }), banco: BANCO() });
  t('data de início fora do padrão', false, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: Object.assign({}, cfg, { inicioAtividade: '10/03/2026' }), banco: BANCO() });
  t('início da atividade vazio é permitido', true, { uid: 'uD', metodo: 'create', caminho: L + 'config/fiscal', depois: Object.assign({}, cfg, { inicioAtividade: '' }), banco: BANCO() });
});

describe('Cadastros: produtos, insumos, lotes e custos', () => {
  const edita = comPerms({ estoque: true, produtos: true, editar: true });
  const semEditar = comPerms({ estoque: true, produtos: true });
  t('produto válido com permissão de editar', true, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto(), banco: edita });
  t('produto sem a permissão de editar', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto(), banco: semEditar });
  t('produto com preço negativo', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ preco: -5 }), banco: edita });
  t('produto com rendimento zero', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ rend: 0 }), banco: edita });
  t('produto sem nome', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ nome: '' }), banco: edita });
  t('produto com nome gigante', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ nome: 'x'.repeat(1000) }), banco: edita });
  t('produto com preço como texto', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ preco: '5' }), banco: edita });
  t('editar produto (ficha técnica)', true, { metodo: 'update', caminho: L + 'produtos/p1', antes: produto(), depois: produto({ ficha: [{ insumoId: 'f', qtd: 10 }] }), banco: edita });
  t('apagar produto', true, { metodo: 'delete', caminho: L + 'produtos/p1', antes: produto(), banco: edita });
  t('apagar produto sem editar', false, { metodo: 'delete', caminho: L + 'produtos/p1', antes: produto(), banco: semEditar });
  t('insumo válido', true, { metodo: 'create', caminho: L + 'insumos/i1', depois: insumo(), banco: edita });
  t('insumo com estoque mínimo negativo', false, { metodo: 'create', caminho: L + 'insumos/i1', depois: insumo({ min: -3 }), banco: edita });
  t('insumo sem nome', false, { metodo: 'create', caminho: L + 'insumos/i1', depois: insumo({ nome: '' }), banco: edita });
  t('insumo com lista de alérgenos gigante', false, { metodo: 'create', caminho: L + 'insumos/i1', depois: insumo({ alerg: new Array(500).fill('a') }), banco: edita });
  t('insumo sem a permissão de editar', false, { metodo: 'create', caminho: L + 'insumos/i1', depois: insumo(), banco: semEditar });
  t('apagar insumo', true, { metodo: 'delete', caminho: L + 'insumos/i1', antes: insumo(), banco: edita });
  t('lote novo válido', true, { metodo: 'create', caminho: L + 'lotes/l1', depois: { insumoId: 'f', qtd: 10, qtdAtual: 10, validade: '2027-01-01', fornecedor: '', data: hoje }, banco: semEditar });
  t('lote com validade fora do padrão', false, { metodo: 'create', caminho: L + 'lotes/l1', depois: { insumoId: 'f', qtd: 10, qtdAtual: 10, validade: '01/01/2027', fornecedor: '', data: hoje }, banco: semEditar });
  t('lote novo sem validade (vazia) é permitido', true, { metodo: 'create', caminho: L + 'lotes/l1', depois: { insumoId: 'f', qtd: 10, qtdAtual: 10, validade: '', fornecedor: '', data: hoje }, banco: semEditar });
  t('lote com saldo maior que o comprado', false, { metodo: 'create', caminho: L + 'lotes/l1', depois: { insumoId: 'f', qtd: 10, qtdAtual: 99, validade: '', fornecedor: '', data: hoje }, banco: semEditar });
  t('consumir lote (saída)', true, { metodo: 'update', caminho: L + 'lotes/l1', antes: { insumoId: 'f', qtd: 10, qtdAtual: 10, validade: '', fornecedor: '', data: hoje }, depois: { insumoId: 'f', qtd: 10, qtdAtual: 4, validade: '', fornecedor: '', data: hoje }, banco: semEditar });
  t('saldo negativo no lote', false, { metodo: 'update', caminho: L + 'lotes/l1', antes: { insumoId: 'f', qtd: 10, qtdAtual: 10 }, depois: { insumoId: 'f', qtd: 10, qtdAtual: -1 }, banco: semEditar });
  t('trocar o insumo de um lote', false, { metodo: 'update', caminho: L + 'lotes/l1', antes: { insumoId: 'f', qtd: 10, qtdAtual: 10 }, depois: { insumoId: 'c', qtd: 10, qtdAtual: 10 }, banco: semEditar });
  const lote = { insumoId: 'f', qtd: 1000, qtdAtual: 600, validade: '2027-01-10', fornecedor: '', data: hoje };
  t('ajuste de lote: quantidade e validade (estoque)', true, { metodo: 'update', caminho: L + 'lotes/l1', antes: lote, depois: Object.assign({}, lote, { qtdAtual: 300, validade: '2027-05-05' }), banco: semEditar });
  t('ajuste de lote: quantidade acima do que foi comprado', false, { metodo: 'update', caminho: L + 'lotes/l1', antes: lote, depois: Object.assign({}, lote, { qtdAtual: 1001 }), banco: semEditar });
  t('ajuste de lote: validade fora do padrão', false, { metodo: 'update', caminho: L + 'lotes/l1', antes: lote, depois: Object.assign({}, lote, { validade: '05/05/2027' }), banco: semEditar });
  t('ajuste do valor pago (custo do lote) com permissão de editar', true, { metodo: 'update', caminho: L + 'custos/l1', antes: { loteId: 'l1', custo: 0.01 }, depois: { loteId: 'l1', custo: 0.012 }, banco: edita });
  t('ajuste do valor pago sem a permissão de editar', false, { metodo: 'update', caminho: L + 'custos/l1', antes: { loteId: 'l1', custo: 0.01 }, depois: { loteId: 'l1', custo: 0.001 }, banco: semEditar });
  t('ajuste do valor da entrada de estoque com permissão de editar', true, { metodo: 'update', caminho: L + 'movimentos/m1', antes: entrada, depois: Object.assign({}, entrada, { valor: 12 }), banco: edita });
  t('ajuste do valor da entrada de estoque sem a permissão de editar', false, { metodo: 'update', caminho: L + 'movimentos/m1', antes: entrada, depois: Object.assign({}, entrada, { valor: 1 }), banco: semEditar });
  t('produto novo já com ingredientes na ficha', true, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ ficha: [{ insumoId: 'f', qtd: 300 }, { insumoId: 'c', qtd: 20 }] }), banco: edita });
  t('produto com ficha gigante', false, { metodo: 'create', caminho: L + 'produtos/p1', depois: produto({ ficha: new Array(500).fill({ insumoId: 'f', qtd: 1 }) }), banco: edita });
  t('custo válido na compra', true, { metodo: 'create', caminho: L + 'custos/l1', depois: { loteId: 'l1', custo: 0.5 }, banco: semEditar });
  t('custo negativo', false, { metodo: 'create', caminho: L + 'custos/l1', depois: { loteId: 'l1', custo: -1 }, banco: semEditar });
  t('custo como texto', false, { metodo: 'create', caminho: L + 'custos/l1', depois: { loteId: 'l1', custo: '0.5' }, banco: semEditar });
});

describe('Encomendas', () => {
  const so = comPerms({ encomendas: true });
  t('pedido válido', true, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido(), banco: so });
  t('pedido sem a permissão de encomendas', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido(), banco: comPerms({ estoque: true }) });
  t('pedido já nascendo entregue', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ status: 'entregue' }), banco: so });
  t('pedido com campos financeiros plantados (valorFinanceiro/dataFinanceiro)', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ valorFinanceiro: 999, dataFinanceiro: hoje, finalizadoEm: 1 }), banco: so });
  t('pedido com campo recebidoEm plantado', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ recebidoEm: 1 }), banco: so });
  t('pedido com forma de pagamento inventada', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ forma: 'boleto' }), banco: so });
  t('pedido sem cliente', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ cliente: '' }), banco: so });
  t('pedido com cliente gigante', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ cliente: 'x'.repeat(2000) }), banco: so });
  t('pedido com entrega em formato errado', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ entrega: '24/12/2026 15:30' }), banco: so });
  t('pedido com sinal maior que o total', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ sinal: 99 }), banco: so });
  t('pedido sem itens', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ itens: [] }), banco: so });
  t('pedido com milhares de itens', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ itens: new Array(1000).fill({ prodId: 'b', qtd: 1, preco: 1 }) }), banco: so });
  t('pedido com total negativo', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ total: -5, sinal: 0 }), banco: so });
  t('pedido com observação gigante', false, { metodo: 'create', caminho: L + 'encomendas/e1', depois: pedido({ observacoes: 'x'.repeat(5000) }), banco: so });
  t('ninguém apaga pedido (nem a dona)', false, { uid: 'uD', metodo: 'delete', caminho: L + 'encomendas/e1', antes: pedido(), banco: BANCO() });
  const ped = pedido(), ent = Object.assign({}, ped, { status: 'entregue', dataFinanceiro: hoje, finalizadoEm: 5, valorFinanceiro: 5 });
  t('entregar (valor = total do pedido)', true, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: ent, banco: so });
  t('entregar com valor diferente do total (fraude)', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ent, { valorFinanceiro: 1 }), banco: so });
  t('alterar o valor de um pedido já entregue', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { valorFinanceiro: 1 }), banco: so });
  t('alterar a data de um pedido já entregue', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { dataFinanceiro: '2020-01-01' }), banco: so });
  t('alterar o total de um pedido já entregue', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { total: 1, sinal: 0 }), banco: so });
  t('comentar em pedido entregue', true, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { comentarios: [{ texto: 'ok', criadoEm: 1, autor: 'x' }] }), banco: so });
  t('comentário que vira lista gigante', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ped, { comentarios: new Array(5000).fill({ texto: 'a' }) }), banco: so });
  t('comentários trocados por texto', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ped, { comentarios: 'oi' }), banco: so });
  t('marcar fiado como recebido (pedido entregue)', true, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { recebidoEm: 123 }), banco: so });
  t('marcar recebido em pedido que não foi entregue', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ped, { recebidoEm: 123 }), banco: so });
  t('recebidoEm com texto', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { recebidoEm: 'sim' }), banco: so });
  t('reabrir entregue limpa financeiro e recebimento', true, { metodo: 'update', caminho: L + 'encomendas/e1', antes: Object.assign({}, ent, { recebidoEm: 9 }), depois: Object.assign({}, ent, { status: 'pronta', dataFinanceiro: null, finalizadoEm: null, valorFinanceiro: null, recebidoEm: null }), banco: so });
  t('reabrir mantendo o valor financeiro', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ent, depois: Object.assign({}, ent, { status: 'pronta' }), banco: so });
  t('editar detalhes com forma inválida', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ped, { forma: 'cripto' }), banco: so });
  t('editar detalhes com entrega inválida', false, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ped, { entrega: 'amanhã' }), banco: so });
  t('editar detalhes válidos', true, { metodo: 'update', caminho: L + 'encomendas/e1', antes: ped, depois: Object.assign({}, ped, { cliente: 'Ana M.', total: 10, sinal: 5 }), banco: so });
  t('funcionário sem encomendas lê pedidos', false, { metodo: 'get', caminho: L + 'encomendas/e1', antes: ped, banco: comPerms({ estoque: true }) });
});
