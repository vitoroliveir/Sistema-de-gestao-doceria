const { carrega, cria } = require('../../helpers/injector');
carrega('core');

describe('Impostos (MEI e Simples Nacional, tabelas vigentes em 2026)', () => {
  let I; beforeEach(() => { I = cria(['taiste.core']).get('Impostos'); });

  describe('DAS do MEI', () => {
    test('2026: 5% de R$ 1.621 de INSS + R$ 1 de ICMS = R$ 82,05', () => {
      expect(I.dasMei(2026)).toMatchObject({ inss: 81.05, icms: 1, total: 82.05, salarioMinimo: 1621, estimado: false });
    });
    test('2027: salário mínimo ainda não decretado → usa o de 2026 e marca como estimado', () => {
      expect(I.dasMei(2027)).toMatchObject({ total: 82.05, baseAno: 2026, estimado: true });
    });
  });

  describe('limite de faturamento do MEI (LC 238/2026)', () => {
    const hoje = '2026-12-13';
    test('teto escalonado: 81 mil (2026), 110 mil (2027), 140 mil (2028 em diante)', () => {
      expect(I.mei(2026, 0, '', hoje).limiteAnual).toBe(81000); expect(I.mei(2027, 0, '', '2027-03-01').limiteAnual).toBe(110000);
      expect(I.mei(2028, 0, '', '2028-03-01').limiteAnual).toBe(140000); expect(I.mei(2031, 0, '', '2031-03-01').limiteAnual).toBe(140000);
    });
    test.each([
      [40000, 'ok'], [64800, 'ok'], [64801, 'atencao'], [81000, 'atencao'], [81001, 'excedeu'], [97200, 'excedeu'], [97201, 'desenquadrado']
    ])('faturou %i em 2026 → %s', (valor, situacao) => expect(I.mei(2026, valor, '', hoje).situacao).toBe(situacao));
    test('quem abriu no meio do ano tem teto proporcional (R$ 6.750 por mês, mês da abertura inteiro)', () => {
      const r = I.mei(2026, 20000, '2026-09-20', hoje);
      expect(r.mesesAtivos).toBe(4); expect(r.limite).toBe(27000); expect(r.restante).toBe(7000);
    });
    test('abertura em outro ano não reduz o teto', () => expect(I.mei(2026, 0, '2025-09-20', hoje).limite).toBe(81000));
    test('projeção usa o ritmo do período de atividade', () => {
      expect(I.mei(2026, 30000, '', '2026-06-15').projecao).toBe(60000);            // 30 mil em 6 meses → 60 mil no ano
      expect(I.mei(2026, 10000, '2026-10-01', hoje).projecao).toBe(10000 / 3 * 3); // abriu em outubro: 3 meses ativos, 3 decorridos
    });
    test('calcula o percentual usado e o que resta', () => {
      const r = I.mei(2026, 20250, '', hoje); expect(r.pct).toBeCloseTo(0.25, 6); expect(r.restante).toBe(60750);
    });
  });

  describe('Simples Nacional', () => {
    test('exemplo conhecido: Anexo I, RBT12 de R$ 500.000 → alíquota efetiva de 6,728%', () => {
      const r = I.simples('simples1', 500000, 40000);
      expect(r).toMatchObject({ faixa: 3, nominal: 0.095, deduzir: 13860 }); expect(r.efetiva).toBeCloseTo(0.06728, 5); expect(r.das).toBe(2691.2);
    });
    test('1ª faixa não tem dedução: Anexo I paga 4% e Anexo II, 4,5%', () => {
      expect(I.simples('simples1', 100000, 10000)).toMatchObject({ faixa: 1, efetiva: 0.04, das: 400 });
      expect(I.simples('simples2', 100000, 10000)).toMatchObject({ faixa: 1, efetiva: 0.045, das: 450 });
    });
    test('limites das faixas pertencem à faixa de baixo', () => {
      expect(I.simples('simples1', 180000, 1).faixa).toBe(1); expect(I.simples('simples1', 180000.01, 1).faixa).toBe(2);
      expect(I.simples('simples2', 4800000, 1).faixa).toBe(6);
    });
    test('alíquota efetiva no teto de cada faixa bate com as tabelas publicadas', () => {
      expect(I.simples('simples1', 360000, 1).efetiva).toBeCloseTo(0.0565, 4); expect(I.simples('simples2', 360000, 1).efetiva).toBeCloseTo(0.0615, 4);
      expect(I.simples('simples2', 4800000, 1).efetiva).toBeCloseTo(0.15, 4);
    });
    test('acima de R$ 4,8 milhões não é Simples', () => expect(I.simples('simples1', 4800001, 1000)).toMatchObject({ foraDoSimples: true, das: 0 }));
    test('sem RBT12 (zero) usa a alíquota da 1ª faixa', () => expect(I.simples('simples1', 0, 1000).efetiva).toBe(0.04));
    test('regime desconhecido devolve null', () => expect(I.simples('mei', 1000, 1000)).toBeNull());
  });

  describe('RBT12 (receita dos 12 meses anteriores)', () => {
    const hoje = '2026-12-13';
    test('com 12 meses de histórico soma os 12 meses anteriores (sem o mês corrente)', () => {
      const m = { '2026-12': 99999 }; for (let i = 1; i <= 11; i++) m['2026-' + ('0' + i).slice(-2)] = 1000; m['2025-12'] = 1000;
      expect(I.rbt12(m, 99999, hoje)).toEqual({ valor: 12000, base: '12meses', meses: 12 });
    });
    test('com menos de 12 meses projeta a média mensal', () => {
      expect(I.rbt12({ '2026-10': 3000, '2026-11': 6000 }, 5000, hoje)).toEqual({ valor: 54000, base: 'proporcional', meses: 2 });
    });
    test('mês sem venda no meio do histórico entra como zero na média', () => {
      expect(I.rbt12({ '2026-09': 3000, '2026-11': 3000 }, 0, hoje)).toMatchObject({ meses: 3, valor: 24000 });
    });
    test('sem histórico usa o mês atual × 12', () => expect(I.rbt12({}, 2500, hoje)).toEqual({ valor: 30000, base: 'mes', meses: 0 }));
    test('virada de ano busca dezembro do ano anterior', () => expect(I.rbt12({ '2026-12': 1200 }, 0, '2027-01-10')).toMatchObject({ meses: 1, valor: 14400 }));
  });

  test('o aviso informa a data da revisão em formato brasileiro e manda confirmar com o contador', () => {
    expect(I.aviso()).toContain('13/12/2026'); expect(I.aviso()).toContain('contador');
  });
  test('parâmetros oficiais conferidos (tabelas de 2026)', () => {
    const t = I.PARAMETROS.simples.anexos; expect(t.simples1.faixas).toHaveLength(6); expect(t.simples2.faixas[5]).toEqual([4800000, 0.30, 720000]);
    expect(I.PARAMETROS.mei.limiteAnual[2026]).toBe(81000);
  });
});
