const { carrega, cria, montar, settle } = require('../../../helpers/injector');
carrega();

describe('tz-fin-impostos', () => {
  const html = '<tz-fin-impostos imp="imp" config="cfg" regimes="reg" pode-configurar="dona" on-salvar="salvar(cfg)"></tz-fin-impostos>';
  const mk = (extra = {}) => { const t = cria(['taiste.financeiro']); const I = t.get('Impostos');
    return { t, I, reg: I.REGIMES, A: t.get('Analise') }; };
  function monta(regime, receitas, v = {}) {
    const { t, reg, A } = mk(); const mapa = { '2026-12': { receitas: receitas.mes }, '2026-11': { receitas: receitas.ant || 0 } };
    return { t, m: montar(t, html, Object.assign({ imp: A.impostos({ regime }, mapa, '2026-12-13'), cfg: { regime, taxaCartao: 0, inicioAtividade: '' }, reg, dona: true, salvar: jest.fn() }, v)) };
  }

  test('sem regime pede para escolher o regime', () => expect(monta('nenhum', { mes: 1000 }).m.texto()).toContain('Escolha o regime da empresa'));
  test('MEI: DAS de R$ 82,05, vencimento em dd/mm/aaaa, limite e aviso de confirmar com o contador', () => {
    const t = monta('mei', { mes: 5000 }).m.texto();
    expect(t).toContain('R$ 82,05'); expect(t).toContain('20/01/2027'); expect(t).toContain('R$ 81.000,00'); expect(t).toContain('Lei Complementar 238/2026'); expect(t).toContain('contador');
  });
  test('MEI perto do limite mostra o alerta e a barra limitada a 100%', () => {
    const { m } = monta('mei', { mes: 90000 }); expect(m.texto()).toContain('Passou do limite em até 20%'); expect(m.$('.barra-limite').className).toContain('barra-excedeu');
    expect(m.$('.barra-limite i').style.width).toBe('100%');
  });
  test('MEI em ano sem salário mínimo cadastrado explica que o valor é estimado', () => {
    const { t, reg, A } = mk(); const imp = A.impostos({ regime: 'mei' }, { '2027-01': { receitas: 1000 } }, '2027-01-10');
    expect(montar(t, html, { imp, cfg: { regime: 'mei' }, reg, dona: false, salvar: jest.fn() }).texto()).toContain('ainda não está cadastrado');
  });
  test('Simples: faixa, alíquota efetiva e DAS estimado', () => {
    const t = monta('simples1', { mes: 5000, ant: 4000 }).m.texto();
    expect(t).toContain('DAS estimado do mês'); expect(t).toContain('R$ 200,00'); expect(t).toContain('4,00%'); expect(t).toContain('1ª faixa');
  });
  test('só a dona vê o formulário; salvar emite as configurações editadas', async () => {
    const { t, m } = monta('nenhum', { mes: 0 }); expect(m.$('form')).not.toBeNull();
    m.digita('input[type=number]', '2.5'); await settle(t); m.envia('form');
    expect(m.scope.salvar.mock.calls[0][0]).toMatchObject({ regime: 'nenhum', taxaCartao: 2.5 });
    expect(monta('nenhum', { mes: 0 }, { dona: false }).m.$('form')).toBeNull();
  });
  test('o campo de início da atividade só aparece para MEI e usa data brasileira', () => {
    expect(monta('mei', { mes: 1 }).m.$('input[br-date]')).not.toBeNull(); expect(monta('simples2', { mes: 1 }).m.$('input[br-date]')).toBeNull();
  });
});
