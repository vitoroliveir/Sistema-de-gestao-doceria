const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-lotes-tabela (somente leitura, com prazo de validade)', () => {
  const html = '<tz-lotes-tabela lotes="lotes" pode-editar="editar" on-descartar="desc(lote)"></tz-lotes-tabela>';
  const prazo = (t, texto, estado) => ({ texto, estado });
  const lotes = () => [
    { id: 'a', insumoNome: 'Farinha', un: 'g', qtdAtual: 400, validade: '2028-03-04', prazo: { texto: 'Falta 1 ano, 2 meses e 20 dias para vencer', estado: 'ok' }, fornecedor: 'Mercado' },
    { id: 'b', insumoNome: 'Ovo', un: 'un', qtdAtual: 6, validade: '2026-12-01', prazo: { texto: 'Vencido há 12 dias', estado: 'vencido' }, fornecedor: '' }
  ];
  const monta = (v = {}) => { const t = cria(['taiste.estoque']); return montar(t, html, Object.assign({ lotes: lotes(), editar: true, desc: jest.fn() }, v)); };

  test('sem lotes não desenha nada', () => expect(monta({ lotes: [] }).$('section')).toBeNull());
  test('mostra item, saldo, fornecedor e validade em dd/mm/aaaa', () => {
    const m = monta(); expect(m.texto()).toContain('Farinha'); expect(m.texto()).toContain('400,00 g'); expect(m.texto()).toContain('Mercado');
    expect(m.texto()).toContain('04/03/2028'); expect(m.texto()).toContain('01/12/2026'); expect(m.texto()).not.toContain('2028-03-04');
  });
  test('mostra o prazo calculado, com a cor do estado', () => {
    const m = monta(); const pilulas = m.$$('.prazo');
    expect(pilulas[0].textContent).toBe('Falta 1 ano, 2 meses e 20 dias para vencer'); expect(pilulas[0].className).toContain('prazo-ok');
    expect(pilulas[1].textContent).toBe('Vencido há 12 dias'); expect(pilulas[1].className).toContain('prazo-vencido');
  });
  test('a validade NÃO pode ser editada nesta tela (nenhum campo de data)', () => {
    const m = monta(); expect(m.$$('input')).toHaveLength(0); expect(m.$$('[br-date]')).toHaveLength(0);
  });
  test('Descartar emite on-descartar', () => { const m = monta(); m.clica('button'); expect(m.scope.desc.mock.calls[0][0].id).toBe('a'); });
  test('sem permissão: sem botão Descartar', () => expect(monta({ editar: false }).$$('button')).toHaveLength(0));
});
