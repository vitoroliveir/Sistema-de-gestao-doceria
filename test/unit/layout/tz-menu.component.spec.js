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
});
