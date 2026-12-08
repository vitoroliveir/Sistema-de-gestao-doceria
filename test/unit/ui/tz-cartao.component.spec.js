const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('tz-cartao', () => {
  const t = () => cria(['taiste.ui']);
  test('mostra o título e o conteúdo', () => {
    const m = montar(t(), '<tz-cartao titulo="Estoque"><p id="x">conteúdo</p></tz-cartao>');
    expect(m.$('h2').textContent).toBe('Estoque'); expect(m.$('#x').textContent).toBe('conteúdo'); expect(m.$('section.card')).not.toBeNull();
  });
  test('sem título não desenha o <h2>', () => expect(montar(t(), '<tz-cartao>oi</tz-cartao>').$('h2')).toBeNull());
  test('o conteúdo enxerga o escopo de quem usou o componente', () => {
    expect(montar(t(), '<tz-cartao>{{ nome }}</tz-cartao>', { nome: 'Ana' }).texto()).toBe('Ana');
  });
});
