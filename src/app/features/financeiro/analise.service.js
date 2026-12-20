(function () {
  'use strict';
  // Análises do financeiro: contas sobre os dados já carregados em Data (nada é gravado aqui).
  // Separar isso da tela deixa cada conta pequena, nomeada e testável.
  //
  // Dois jeitos de ver o dinheiro, que não se misturam:
  //   - CAIXA (já existia): vendas entregues − compras de estoque − despesas.
  //   - LUCRO ESTIMADO (novo): vendas − custo dos ingredientes do que foi vendido (pela ficha técnica) − taxa de cartão − despesas.
  angular.module('taiste.financeiro').factory('Analise', function (Data, Util, Impostos) {
    var FORMAS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro', fiado: 'Fiado' };
    var CATEGORIAS = ['Aluguel', 'Energia, água e gás', 'Embalagens', 'Marketing e divulgação', 'Taxas e tarifas', 'Transporte e entrega',
      'Salários e pró-labore', 'Equipamentos', 'Impostos (DAS)', 'Outros'];
    var CATEGORIA_INGREDIENTES = 'Ingredientes (compras de estoque)';
    var CATEGORIA_IMPOSTOS = 'Impostos (DAS)';   // fica fora do lucro estimado: o imposto é calculado à parte

    // ---------- Pedidos entregues ----------
    function dataDe(e) { return e.dataFinanceiro || (e.entrega || '').slice(0, 10); }
    function valorDe(e) { return e.valorFinanceiro != null ? +e.valorFinanceiro : Data.totalEnc(e); }
    // A receita de uma encomenda é lida do próprio pedido; o lançamento "<id>-receita" em movimentos não pode ser somado de novo.
    function deEncomenda(m) { return !!m.encomendaId || /-receita$/.test(m.id || ''); }
    function entregues(de, ate) {
      return Data.encomendas.filter(function (e) { var d = dataDe(e); return e.status === 'entregue' && d >= de && d <= ate; });
    }
    function soma(lista, f) { return lista.reduce(function (a, x) { return a + f(x); }, 0); }

    // ---------- Série mensal (base do acompanhamento anual e dos impostos) ----------
    function chaveMes(data) { return typeof data === 'string' && /^\d{4}-\d{2}/.test(data) ? data.slice(0, 7) : ''; }
    // Devolve { mapa: { 'aaaa-mm': { receitas, compras, despesas } }, anos: [2026, 2025, …] }
    function mensal(verEncomendas) {
      var mapa = {}, anos = {};
      anos[new Date().getFullYear()] = true;
      function mes(chave) {
        anos[chave.slice(0, 4)] = true;
        return mapa[chave] || (mapa[chave] = { chave: chave, receitas: 0, compras: 0, despesas: 0 });
      }
      Data.movimentos.forEach(function (m) {
        var chave = chaveMes(m.data); if (!chave) return;
        if (m.tipo === 'despesa') mes(chave).despesas += +m.valor || 0;
        else if (m.tipo === 'receita' && (!verEncomendas || !deEncomenda(m))) mes(chave).receitas += +m.valor || 0;
      });
      if (verEncomendas) Data.encomendas.forEach(function (e) {
        var chave = chaveMes(dataDe(e));
        if (e.status === 'entregue' && chave) mes(chave).receitas += valorDe(e);
      });
      Data.lotesAtivos().forEach(function (l) {
        var chave = chaveMes(l.data);
        if (chave && Data.custos[l.id] != null) mes(chave).compras += (+Data.custos[l.id] || 0) * (+l.qtd || 0);
      });
      return { mapa: mapa, anos: Object.keys(anos).map(Number).sort(function (a, b) { return b - a; }) };
    }

    // ---------- Indicadores do período ----------
    // lista: pedidos entregues; receitas/despesas: totais do período; taxaCartaoPct: % cobrada pela maquininha (0 se não informada)
    function indicadores(lista, receitas, despesasLista, taxaCartaoPct) {
      var vendas = soma(lista, valorDe);
      // Custo estimado = quantidade vendida × custo por unidade da ficha técnica (custo médio ATUAL dos ingredientes)
      var custo = soma(lista, function (e) {
        return soma(e.itens || [], function (i) { return (+i.qtd || 0) * Data.custoProd(Data.produto(i.prodId)); });
      });
      var vendasCartao = soma(lista.filter(function (e) { return e.forma === 'cartao'; }), valorDe);
      var taxaCartao = Util.centavos(vendasCartao * (+taxaCartaoPct || 0) / 100);
      var despesas = soma(despesasLista.filter(function (m) { return m.categoria !== CATEGORIA_IMPOSTOS; }), function (m) { return +m.valor || 0; });
      return {
        pedidos: lista.length, vendas: vendas, ticketMedio: lista.length ? Util.centavos(vendas / lista.length) : 0,
        custoProdutos: Util.centavos(custo), margemBruta: vendas ? (vendas - custo) / vendas : 0,
        taxaCartao: taxaCartao, despesas: despesas, lucro: Util.centavos(receitas - custo - taxaCartao - despesas)
      };
    }

    function porPagamento(lista) {
      var total = soma(lista, valorDe), mapa = {};
      lista.forEach(function (e) {
        var chave = FORMAS[e.forma] ? e.forma : 'outro';
        var linha = mapa[chave] || (mapa[chave] = { chave: chave, nome: FORMAS[chave] || 'Outro', valor: 0, pedidos: 0 });
        linha.valor += valorDe(e); linha.pedidos++;
      });
      return Object.keys(mapa).map(function (k) { return mapa[k]; })
        .sort(function (a, b) { return b.valor - a.valor; })
        .map(function (l) { l.pct = total ? l.valor / total : 0; return l; });
    }

    // Produtos que mais vendem. O lucro só é calculado se quem está olhando pode ver custos.
    function topProdutos(lista, quantos, comCustos) {
      var mapa = {};
      lista.forEach(function (e) {
        (e.itens || []).forEach(function (i) {
          var qtd = +i.qtd || 0, p = Data.produto(i.prodId);
          var linha = mapa[i.prodId] || (mapa[i.prodId] = { nome: p.nome || i.nome || '(produto excluído)', qtd: 0, receita: 0, custo: 0 });
          linha.qtd += qtd; linha.receita += qtd * (+i.preco || 0); linha.custo += qtd * Data.custoProd(p);
        });
      });
      return Object.keys(mapa).map(function (k) { var l = mapa[k]; l.lucro = comCustos ? Util.centavos(l.receita - l.custo) : null; return l; })
        .sort(function (a, b) { return b.receita - a.receita; }).slice(0, quantos);
    }

    // Para onde foi o dinheiro: as despesas lançadas por categoria MAIS o que se gastou comprando ingredientes
    // (compras de estoque do período), que entra como a categoria "Ingredientes".
    function despesasPorCategoria(despesas, comprasDeIngredientes) {
      var mapa = {}, ingredientes = +comprasDeIngredientes || 0;
      var total = soma(despesas, function (m) { return +m.valor || 0; }) + ingredientes;
      despesas.forEach(function (m) {
        var nome = m.categoria || 'Outros';
        mapa[nome] = (mapa[nome] || 0) + (+m.valor || 0);
      });
      if (ingredientes > 0) mapa[CATEGORIA_INGREDIENTES] = (mapa[CATEGORIA_INGREDIENTES] || 0) + ingredientes;
      return Object.keys(mapa).map(function (nome) { return { nome: nome, valor: mapa[nome], pct: total ? mapa[nome] / total : 0 }; })
        .sort(function (a, b) { return b.valor - a.valor; });
    }

    // ---------- A receber ----------
    // fiado: pedidos entregues "no fiado" ainda não marcados como recebidos.
    // abertos: o que falta receber (total − sinal) dos pedidos ainda não entregues.
    function aReceber() {
      var hoje = Util.hoje();
      var fiado = Data.encomendas.filter(function (e) { return e.status === 'entregue' && e.forma === 'fiado' && !e.recebidoEm; })
        .map(function (e) { return { id: e.id, cliente: e.cliente || '', valor: valorDe(e), data: dataDe(e), dias: Util.diasEntre(dataDe(e), hoje) }; })
        .sort(function (a, b) { return a.data.localeCompare(b.data); });
      var abertos = Data.encomendas.filter(function (e) { return ['pedido', 'em_producao', 'pronta'].indexOf(e.status) !== -1; })
        .map(function (e) { return { id: e.id, cliente: e.cliente || '', entrega: e.entrega, forma: e.forma, saldo: Util.centavos((typeof e.total === 'number' ? e.total : Data.totalEnc(e)) - (+e.sinal || 0)) }; })
        .filter(function (e) { return e.saldo > 0; })
        .sort(function (a, b) { return (a.entrega || '').localeCompare(b.entrega || ''); });
      return { fiado: fiado, totalFiado: soma(fiado, function (f) { return f.valor; }),
        abertos: abertos, totalAbertos: soma(abertos, function (a) { return a.saldo; }) };
    }

    // ---------- Impostos do mês corrente ----------
    // cfg: Data.config.fiscal ({ regime, inicioAtividade }); mapa: resultado de mensal().mapa
    function impostos(cfg, mapa, hoje) {
      hoje = hoje || Util.hoje();
      var ano = +hoje.slice(0, 4), regime = (cfg && cfg.regime) || 'nenhum';
      var receitas = {};   // { 'aaaa-mm': receita } — só o que o cálculo de RBT12 precisa
      Object.keys(mapa).forEach(function (k) { receitas[k] = mapa[k].receitas; });
      var receitaMes = receitas[hoje.slice(0, 7)] || 0;
      var receitaAno = soma(Object.keys(receitas).filter(function (k) { return +k.slice(0, 4) === ano; }), function (k) { return receitas[k]; });
      var r = { regime: regime, ano: ano, receitaMes: receitaMes, receitaAno: receitaAno, das: 0, pctFaturamento: 0, aviso: Impostos.aviso(), mei: null, simples: null };
      if (regime === 'mei') {
        r.dasMei = Impostos.dasMei(ano); r.das = r.dasMei.total;
        r.mei = Impostos.mei(ano, receitaAno, cfg.inicioAtividade, hoje);
      } else if (Impostos.PARAMETROS.simples.anexos[regime]) {
        r.rbt = Impostos.rbt12(receitas, receitaMes, hoje);
        r.simples = Impostos.simples(regime, r.rbt.valor, receitaMes); r.das = r.simples.das;
      }
      r.pctFaturamento = receitaMes ? r.das / receitaMes : 0;
      // O DAS de um mês vence no dia 20 do mês seguinte
      var proximo = new Date(ano, +hoje.slice(5, 7), 20);
      r.vencimento = Util.iso(proximo);
      return r;
    }

    // ---------- Exportação para o contador ----------
    // CSV com ";" e vírgula decimal (abre direto no Excel em português), datas dd/mm/aaaa e BOM para acentos.
    // SEGURANÇA: o Excel executa células que começam com = + - @ (injeção de fórmula). Textos digitados por pessoas
    // (descrição, categoria) ganham um apóstrofo na frente; o valor numérico é montado pelo sistema e não precisa.
    function csv(lancamentos) {
      function neutro(v) { v = String(v == null ? '' : v); return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
      function celula(v) { v = String(v == null ? '' : v); return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
      function valor(m) { return (Math.round((m.tipo === 'receita' ? m.valor : -m.valor) * 100) / 100).toFixed(2).replace('.', ','); }
      var linhas = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Valor (R$)']].concat(lancamentos.map(function (m) {
        return [Util.dataBr(m.data), m.rotulo, neutro(m.descricao), neutro(m.categoria), valor(m)];
      }));
      return '\ufeff' + linhas.map(function (l) { return l.map(celula).join(';'); }).join('\r\n');
    }

    return { FORMAS: FORMAS, CATEGORIAS: CATEGORIAS, CATEGORIA_IMPOSTOS: CATEGORIA_IMPOSTOS, CATEGORIA_INGREDIENTES: CATEGORIA_INGREDIENTES,
      dataDe: dataDe, valorDe: valorDe, deEncomenda: deEncomenda, entregues: entregues, chaveMes: chaveMes, mensal: mensal,
      indicadores: indicadores, porPagamento: porPagamento, topProdutos: topProdutos, despesasPorCategoria: despesasPorCategoria,
      aReceber: aReceber, impostos: impostos, csv: csv };
  });
})();
