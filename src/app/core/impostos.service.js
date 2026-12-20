(function () {
  'use strict';
  // Cálculo de impostos de pequeno negócio: MEI e Simples Nacional (Anexos I e II, que cobrem doceria).
  // São ESTIMATIVAS para o dia a dia: a guia oficial e o enquadramento correto são do contador.
  //
  // COMO ATUALIZAR (uma vez por ano, em janeiro, ou quando a lei mudar): só mexer em PARAMETROS abaixo.
  //   - Quando sair o decreto do salário mínimo do ano, acrescente o valor em mei.salarioMinimo.
  //   - O resto do sistema (telas e testes) lê tudo daqui.
  var PARAMETROS = {
    revisadoEm: '2026-12-13',
    mei: {
      // DAS do MEI = 5% do salário mínimo (INSS) + R$ 1 de ICMS (comércio/indústria; é o caso da doceria).
      // 2026: Decreto 12.797/2025. 2027: ainda sem decreto (o orçamento prevê cerca de R$ 1.741).
      salarioMinimo: { 2026: 1621 },
      inssPercentual: 0.05,
      icms: 1,
      // Teto anual de faturamento: LC 238/2026 (21/10/2026) escalonou 81 mil → 110 mil (2027) → 140 mil (2028 em diante).
      limiteAnual: { 2026: 81000, 2027: 110000, 2028: 140000 },
      // Passar até 20% do teto é tolerado (paga imposto sobre o excesso); acima disso, desenquadra com efeito retroativo.
      tolerancia: 0.20
    },
    simples: {
      teto: 4800000,
      // Cada faixa: [vai até (RBT12), alíquota nominal, parcela a deduzir]. Fonte: LC 123/2006, vigente em 2026.
      anexos: {
        simples1: { nome: 'Anexo I (comércio)', faixas: [[180000, 0.04, 0], [360000, 0.073, 5940], [720000, 0.095, 13860], [1800000, 0.107, 22500], [3600000, 0.143, 87300], [4800000, 0.19, 378000]] },
        simples2: { nome: 'Anexo II (indústria)', faixas: [[180000, 0.045, 0], [360000, 0.078, 5940], [720000, 0.10, 13860], [1800000, 0.112, 22500], [3600000, 0.147, 85500], [4800000, 0.30, 720000]] }
      }
    }
  };

  // Opções do seletor de regime (a chave é o que fica salvo em config/fiscal).
  var REGIMES = [
    { chave: 'nenhum', nome: 'Ainda não sei / não calcular' },
    { chave: 'mei', nome: 'MEI' },
    { chave: 'simples1', nome: 'Simples Nacional — Anexo I (venda direta ao consumidor)' },
    { chave: 'simples2', nome: 'Simples Nacional — Anexo II (venda para revenda ou empresas)' }
  ];

  angular.module('taiste.core').factory('Impostos', function (Util) {
    function arred(n) { return Util.centavos(n); }

    // Valor de uma tabela por ano. Se o ano ainda não está cadastrado, usa o último ano conhecido e avisa (exato:false).
    function porAno(tabela, ano) {
      var anos = Object.keys(tabela).map(Number).sort(), usado = anos[0];
      anos.forEach(function (a) { if (a <= ano) usado = a; });
      return { valor: tabela[usado], ano: usado, exato: usado === ano };
    }

    // ---------------- MEI ----------------
    function dasMei(ano) {
      var sm = porAno(PARAMETROS.mei.salarioMinimo, ano), inss = arred(sm.valor * PARAMETROS.mei.inssPercentual);
      return { inss: inss, icms: PARAMETROS.mei.icms, total: arred(inss + PARAMETROS.mei.icms), salarioMinimo: sm.valor, baseAno: sm.ano, estimado: !sm.exato };
    }

    // Situação do faturamento do MEI no ano frente ao teto. hoje: "aaaa-mm-dd" (padrão: hoje).
    // inicio: data de abertura, só importa se foi neste mesmo ano (o teto passa a ser proporcional aos meses de atividade).
    function mei(ano, faturamento, inicio, hoje) {
      var lim = porAno(PARAMETROS.mei.limiteAnual, ano), ref = (hoje || Util.hoje()).split('-').map(Number);
      var abriuNoAno = /^\d{4}/.test(inicio || '') && +inicio.slice(0, 4) === ano;
      var mesInicial = abriuNoAno ? +inicio.slice(5, 7) : 1;
      var mesesAtivos = 13 - mesInicial;                                  // o mês da abertura conta inteiro
      var limite = arred(lim.valor / 12 * mesesAtivos);
      // Ritmo atual: quantos meses já correram dentro do período de atividade (no ano corrente) e quanto isso projeta.
      var decorridos = ref[0] === ano ? Math.max(1, Math.min(mesesAtivos, ref[1] - mesInicial + 1)) : mesesAtivos;
      var projecao = arred(faturamento / decorridos * mesesAtivos);
      var pct = limite ? faturamento / limite : 0, tol = PARAMETROS.mei.tolerancia, situacao, mensagem;
      if (pct <= 0.8) { situacao = 'ok'; mensagem = 'Dentro do limite.'; }
      else if (pct <= 1) { situacao = 'atencao'; mensagem = 'Você já usou mais de 80% do limite do ano. Acompanhe de perto.'; }
      else if (pct <= 1 + tol) { situacao = 'excedeu'; mensagem = 'Passou do limite em até 20%: o excesso paga imposto adicional e, no ano seguinte, a empresa deixa de ser MEI. Fale com o contador.'; }
      else { situacao = 'desenquadrado'; mensagem = 'Passou de 20% do limite: o desenquadramento vale desde 1º de janeiro. Fale com o contador agora.'; }
      return { ano: ano, limite: limite, limiteAnual: lim.valor, limiteExato: lim.exato, mesesAtivos: mesesAtivos, usado: arred(faturamento),
        restante: arred(Math.max(0, limite - faturamento)), pct: pct, projecao: projecao, situacao: situacao, mensagem: mensagem };
    }

    // ---------------- Simples Nacional ----------------
    // Receita bruta dos últimos 12 meses (RBT12) até o mês anterior a "hoje".
    // mensal: { 'aaaa-mm': receita }. Com menos de 12 meses de histórico, projeta a média mensal (regra do 1º ano);
    // sem nenhum histórico, usa o faturamento do mês corrente × 12.
    function rbt12(mensal, receitaMes, hoje) {
      var ref = (hoje || Util.hoje()).split('-').map(Number), chaves = [], i, a = ref[0], m = ref[1];
      for (i = 0; i < 12; i++) { m--; if (m === 0) { m = 12; a--; } chaves.push(a + '-' + ('0' + m).slice(-2)); }   // mais recente → mais antigo
      var comReceita = chaves.filter(function (k) { return mensal[k] > 0; });
      if (!comReceita.length) return { valor: arred(receitaMes * 12), base: 'mes', meses: 0 };
      var meses = chaves.indexOf(comReceita[comReceita.length - 1]) + 1;       // meses desde a 1ª venda até o mês passado
      var soma = chaves.slice(0, meses).reduce(function (s, k) { return s + (+mensal[k] || 0); }, 0);
      return { valor: arred(meses === 12 ? soma : soma / meses * 12), base: meses === 12 ? '12meses' : 'proporcional', meses: meses };
    }

    // Alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12; DAS = receita do mês × alíquota efetiva.
    function simples(chave, rbt, receitaMes) {
      var anexo = PARAMETROS.simples.anexos[chave];
      if (!anexo) return null;
      if (rbt > PARAMETROS.simples.teto) return { anexo: anexo.nome, foraDoSimples: true, rbt12: rbt, das: 0, efetiva: 0, faixa: 0, nominal: 0 };
      var idx = 0;
      while (idx < anexo.faixas.length - 1 && rbt > anexo.faixas[idx][0]) idx++;
      var f = anexo.faixas[idx], efetiva = rbt > 0 ? (rbt * f[1] - f[2]) / rbt : f[1];
      return { anexo: anexo.nome, faixa: idx + 1, nominal: f[1], deduzir: f[2], efetiva: efetiva, rbt12: rbt, das: arred(receitaMes * efetiva), foraDoSimples: false };
    }

    return {
      PARAMETROS: PARAMETROS, REGIMES: REGIMES,
      dasMei: dasMei, mei: mei, rbt12: rbt12, simples: simples,
      // Texto fixo que acompanha qualquer valor de imposto mostrado na tela
      aviso: function () { return 'Estimativa com as regras e tabelas vigentes em 2026 (revisadas em ' + Util.dataBr(PARAMETROS.revisadoEm) + '). Confirme com seu contador antes de pagar.'; }
    };
  });
})();
