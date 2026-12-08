require('angular-mocks'); // só o $browser simulado: isola cada teste do window compartilhado do jsdom
const { carrega, cria, settle, montar } = require('../../helpers/injector');
carrega();

const novo = () => cria(['ngRoute', 'taiste'], [['$provide', $p => { $p.provider('$browser', angular.mock.$BrowserProvider); }]]);
const logar = async (t, perfil) => { t.fb.conta('u@t.com', 'segredo', 'u1'); t.fb.perfil('u1', Object.assign({ nome: 'Ana', lojaId: 'L1' }, perfil)); await settle(t); t.get('Auth').login('u@t.com', 'segredo'); await settle(t); };

describe('tz-app', () => {
  const itens = m => m.$$('tz-menu a').map(a => a.textContent);
  test('antes de carregar a sessão mostra "Carregando…"', () => { const t = novo(); const m = montar(t, '<tz-app></tz-app>'); expect(m.texto()).toContain('Carregando'); });
  test('dona vê todo o menu e o cabeçalho com seu nome', async () => {
    const t = novo(); await logar(t, { papel: 'dono', perms: {} }); const m = montar(t, '<tz-app></tz-app>');
    expect(itens(m)).toEqual(['Início', 'Estoque', 'Produtos', 'Encomendas', 'Equipe']); expect(m.texto()).toContain('Ana · Dona');
  });
  test('funcionário só vê no menu o que pode acessar', async () => {
    const t = novo(); await logar(t, { papel: 'func', perms: { estoque: true } }); const m = montar(t, '<tz-app></tz-app>'); expect(itens(m)).toEqual(['Início', 'Estoque']); expect(m.texto()).toContain('Ana · Funcionário');
  });
  test('o botão Sair encerra a sessão', async () => {
    const t = novo(); await logar(t, { papel: 'dono', perms: {} }); const m = montar(t, '<tz-app></tz-app>'); m.clica('tz-cabecalho button'); await settle(t); expect(t.get('Auth').user).toBeNull();
  });
  test('mostra o aviso global', async () => {
    const t = novo(); await settle(t); const m = montar(t, '<tz-app></tz-app>'); t.get('Aviso').dizer('Olá'); t.root.$digest(); expect(m.texto()).toContain('Olá');
  });
});
