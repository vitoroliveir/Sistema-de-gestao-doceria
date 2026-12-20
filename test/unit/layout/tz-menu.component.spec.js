const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('tz-menu', () => {
  const itens = [{ rota: '/', rotulo: 'Início' }, { rota: '/estoque', rotulo: 'Estoque' }];
  const html = '<tz-menu itens="itens" atual="atual"></tz-menu>';
  test('lista os itens com o link correto', () => {
    const m = montar(cria(['taiste.layout']), html, { itens, atual: '/' });
    expect(m.$$('a').map(a => a.textContent)).toEqual(['Início', 'Estoque']);
    expect(m.$$('a').map(a => a.getAttribute('href'))).toEqual(['#!/', '#!/estoque']);
  });
  test('marca só o item da rota atual', () => {
    const m = montar(cria(['taiste.layout']), html, { itens, atual: '/estoque' });
    expect(m.$$('a.on').map(a => a.textContent)).toEqual(['Estoque']);
    m.scope.atual = '/'; m.scope.$digest(); expect(m.$$('a.on').map(a => a.textContent)).toEqual(['Início']);
  });
  test('reage à mudança da lista (menu por permissão)', () => {
    const m = montar(cria(['taiste.layout']), html, { itens: [itens[0]], atual: '/' });
    expect(m.$$('a')).toHaveLength(1); m.scope.itens = itens; m.scope.$digest(); expect(m.$$('a')).toHaveLength(2);
  });
  describe('item ativo em subseções', () => {
    const lista = [{ rota: '/', rotulo: 'Início' }, { rota: '/estoque/atual', base: '/estoque', rotulo: 'Estoque' }, { rota: '/encomendas', rotulo: 'Encomendas' },
      { rota: '/encomendas/quadro', rotulo: 'Produção' }, { rota: '/financeiro', rotulo: 'Financeiro' }];
    const ativo = atual => montar(cria(['taiste.layout']), html, { itens: lista, atual }).$$('a.on').map(a => a.textContent);
    test.each([['/', ['Início']], ['/estoque/entrada', ['Estoque']], ['/estoque/validade', ['Estoque']], ['/financeiro/impostos', ['Financeiro']], ['/financeiro/anual', ['Financeiro']],
      ['/encomendas', ['Encomendas']], ['/encomendas/quadro', ['Produção']], ['/financeiroX', []]])('em %s fica ativo %j', (caminho, esperado) => expect(ativo(caminho)).toEqual(esperado));
    test('o item ativo avisa os leitores de tela (aria-current)', () => {
      const m = montar(cria(['taiste.layout']), html, { itens: lista, atual: '/financeiro/anual' }); expect(m.$('a.on').getAttribute('aria-current')).toBe('page');
    });
  });
});
