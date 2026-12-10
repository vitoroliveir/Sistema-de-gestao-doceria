const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-lotes-tabela', () => {
  const html = '<tz-lotes-tabela lotes="lotes" pode-editar="editar" on-validade="val(lote)" on-descartar="desc(lote)"></tz-lotes-tabela>';
  const lotes = () => [{ id: 'a', insumoNome: 'Farinha', un: 'g', qtdAtual: 400, validade: '2026-12-10', fornecedor: 'Mercado' }, { id: 'b', insumoNome: 'Ovo', un: 'un', qtdAtual: 6, validade: '', fornecedor: '' }];
  const monta = (v = {}) => { const t = cria(['taiste.estoque']); return { t, m: montar(t, html, Object.assign({ lotes: lotes(), editar: true, val: jest.fn(), desc: jest.fn() }, v)) }; };

  test('sem lotes não desenha nada', () => expect(monta({ lotes: [] }).m.$('section')).toBeNull());
  test('mostra item, saldo, validade em dd/mm/aaaa e fornecedor', () => {
    const { m } = monta(); expect(m.texto()).toContain('Farinha'); expect(m.texto()).toContain('400,00 g'); expect(m.texto()).toContain('Mercado');
    expect(m.$$('input')[0].value).toBe('10/12/2026'); expect(m.$$('input')[1].value).toBe('');
  });
  test('editar a validade e sair do campo emite on-validade com a data ISO', async () => {
    const { t, m } = monta(); m.digita('input', '31122026'); await settle(t); m.sai('input');
    expect(m.scope.val.mock.calls[0][0]).toMatchObject({ id: 'a', validade: '2026-12-31' });
  });
  test('data inválida deixa a validade indefinida (o container ignora)', async () => {
    const { t, m } = monta(); m.digita('input', '31022026'); await settle(t); m.sai('input'); expect(m.scope.val.mock.calls[0][0].validade).toBeUndefined();
  });
  test('Descartar emite on-descartar', () => { const { m } = monta(); m.clica('button'); expect(m.scope.desc.mock.calls[0][0].id).toBe('a'); });
  test('sem permissão: campos travados e sem Descartar', () => { const { m } = monta({ editar: false }); expect(m.$('input').disabled).toBe(true); expect(m.$$('button')).toHaveLength(0); });
});
