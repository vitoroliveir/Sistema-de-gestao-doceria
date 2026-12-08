(function () {
  'use strict';
  angular.module('taiste.financeiro').component('tzFinanceiroPage', {
    controller: function (Auth, Data, Db, Aviso, Util) {
      var $ctrl = this, versao = -1;
      $ctrl.periodo = 'mes'; $ctrl.limiteLancamentos = 10;
      $ctrl.mostrarAcompanhamentoAnual = true; $ctrl.mostrarLancamentos = true;
      $ctrl.$onInit = function () { $ctrl.podeRegistrar = Auth.can('estoque') || Auth.can('custos') || Auth.can('financeiro'); $ctrl.verEncomendas = Auth.can('encomendas') || Auth.can('financeiro'); };
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao; atualizar();
      };
      function inicio() {
        var d = new Date();
        if ($ctrl.periodo === 'semana') { d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); }
        else d.setDate(1);
        return Util.iso(d);
      }
      var mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      function chaveMes(data) { return typeof data === 'string' && /^\d{4}-\d{2}/.test(data) ? data.slice(0, 7) : ''; }
      function movimentoDeEncomenda(m) { return !!m.encomendaId || /-receita$/.test(m.id || ''); }
      function criarMes(mapa, chave) {
        if (!mapa[chave]) mapa[chave] = { chave: chave, receitas: 0, compras: 0, despesas: 0 };
        return mapa[chave];
      }
      function montarAcompanhamento() {
        var mapa = {}, anos = {}, anoAtual = new Date().getFullYear();
        anos[anoAtual] = true;
        Data.movimentos.forEach(function (m) {
          var chave = chaveMes(m.data); if (!chave) return;
          if (m.tipo === 'despesa' || (m.tipo === 'receita' && (!$ctrl.verEncomendas || !movimentoDeEncomenda(m)))) {
            var mes = criarMes(mapa, chave);
            mes[m.tipo === 'receita' ? 'receitas' : 'despesas'] += +m.valor || 0;
            anos[chave.slice(0, 4)] = true;
          }
        });
        if ($ctrl.verEncomendas) Data.encomendas.forEach(function (e) {
          if (e.status !== 'entregue') return;
          var chave = chaveMes(e.dataFinanceiro || e.entrega || ''); if (!chave) return;
          criarMes(mapa, chave).receitas += e.valorFinanceiro != null ? +e.valorFinanceiro : Data.totalEnc(e);
          anos[chave.slice(0, 4)] = true;
        });
        Data.lotes.forEach(function (l) {
          var chave = chaveMes(l.data); if (!chave || Data.custos[l.id] == null) return;
          criarMes(mapa, chave).compras += (+Data.custos[l.id] || 0) * (+l.qtd || 0);
          anos[chave.slice(0, 4)] = true;
        });
        $ctrl.anosFinanceiros = Object.keys(anos).map(Number).sort(function (a, b) { return b - a; });
        $ctrl.historicoAnual = $ctrl.anosFinanceiros.map(function (ano) {
          var totais = { ano: ano, receitas: 0, compras: 0, despesas: 0, resultado: 0 };
          for (var m = 1; m <= 12; m++) {
            var chave = ano + '-' + ('0' + m).slice(-2), dados = mapa[chave] || {};
            totais.receitas += +dados.receitas || 0; totais.compras += +dados.compras || 0; totais.despesas += +dados.despesas || 0;
          }
          totais.resultado = totais.receitas - totais.compras - totais.despesas;
          return totais;
        });
        if (!$ctrl.anoSelecionado || $ctrl.anosFinanceiros.indexOf(+$ctrl.anoSelecionado) === -1) $ctrl.anoSelecionado = anoAtual;
        var maximo = 0, acumulado = 0;
        $ctrl.mesesFinanceiros = [];
        for (var mesNumero = 1; mesNumero <= 12; mesNumero++) {
          var mesChave = $ctrl.anoSelecionado + '-' + ('0' + mesNumero).slice(-2), registro = mapa[mesChave] || {};
          var dadosMes = { nome: mesesNomes[mesNumero - 1], receitas: +registro.receitas || 0, compras: +registro.compras || 0, despesas: +registro.despesas || 0 };
          dadosMes.resultado = dadosMes.receitas - dadosMes.compras - dadosMes.despesas;
          acumulado += dadosMes.resultado; dadosMes.acumulado = acumulado;
          maximo = Math.max(maximo, dadosMes.receitas, dadosMes.compras + dadosMes.despesas);
          $ctrl.mesesFinanceiros.push(dadosMes);
        }
        $ctrl.mesesFinanceiros.forEach(function (m) {
          m.receitaPct = maximo ? Math.max(m.receitas ? 2 : 0, m.receitas / maximo * 100) : 0;
          m.saidaPct = maximo ? Math.max(m.compras + m.despesas ? 2 : 0, (m.compras + m.despesas) / maximo * 100) : 0;
        });
        $ctrl.resumoAnual = $ctrl.historicoAnual.filter(function (a) { return a.ano === +$ctrl.anoSelecionado; })[0]
          || { ano: $ctrl.anoSelecionado, receitas: 0, compras: 0, despesas: 0, resultado: 0 };
      }
      function atualizar() {
        $ctrl.erroMovimentos = Data.erros.movimentos || Data.erros.custos || '';
        var de = inicio(), ate = Util.hoje();
        var movimentosPeriodo = Data.movimentos.filter(function (m) { return m.data >= de && m.data <= ate; });
        var mov = movimentosPeriodo.filter(function (m) { return m.tipo === 'receita' || m.tipo === 'despesa'; });
        var entregues = $ctrl.verEncomendas ? Data.encomendas.filter(function (e) {
          var data = e.dataFinanceiro || (e.entrega || '').slice(0, 10);
          return e.status === 'entregue' && data >= de && data <= ate;
        }) : [];
        var receitas = mov.filter(function (m) { return m.tipo === 'receita' && (!$ctrl.verEncomendas || !movimentoDeEncomenda(m)); })
          .reduce(function (a, m) { return a + (+m.valor || 0); }, 0);
        if ($ctrl.verEncomendas) receitas += entregues.reduce(function (a, e) { return a + (e.valorFinanceiro != null ? +e.valorFinanceiro : Data.totalEnc(e)); }, 0);
        var despesas = mov.filter(function (m) { return m.tipo === 'despesa'; }).reduce(function (a, m) { return a + (+m.valor || 0); }, 0);
        var compras = Data.lotes.filter(function (l) { return l.data >= de && l.data <= ate; }).reduce(function (a, l) { return a + (+Data.custos[l.id] || 0) * (+l.qtd || 0); }, 0);
        $ctrl.resumo = { de: de, ate: ate, receitas: receitas, despesas: despesas, compras: compras, resultado: receitas - despesas - compras };
        montarAcompanhamento();
        $ctrl.lancamentos = mov.filter(function (m) { return !(m.tipo === 'receita' && $ctrl.verEncomendas && movimentoDeEncomenda(m)); })
          .map(function (m) { return angular.extend({}, m, { rotulo: m.tipo === 'receita' ? 'Venda' : 'Despesa' }); });
        entregues.forEach(function (e) {
          $ctrl.lancamentos.push({ id: 'venda-' + e.id, data: e.dataFinanceiro || (e.entrega || '').slice(0, 10), tipo: 'receita', rotulo: 'Venda',
            descricao: 'Encomenda ' + (e.cliente || ''), valor: e.valorFinanceiro != null ? +e.valorFinanceiro : Data.totalEnc(e) });
        });
        Data.lotes.filter(function (l) { return l.data >= de && l.data <= ate && Data.custos[l.id] != null; }).forEach(function (l) {
          $ctrl.lancamentos.push({ id: 'compra-' + l.id, data: l.data, tipo: 'compra', rotulo: 'Compra', descricao: Data.insumo(l.insumoId).nome || 'Estoque', valor: (+Data.custos[l.id] || 0) * (+l.qtd || 0) });
        });
        $ctrl.lancamentos.sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
        $ctrl.lancamentosVisiveis = $ctrl.lancamentos.slice(0, $ctrl.limiteLancamentos);
      }
      $ctrl.mudarPeriodo = function () { $ctrl.limiteLancamentos = 10; atualizar(); };
      $ctrl.mudarAno = function () { montarAcompanhamento(); };
      $ctrl.verMaisLancamentos = function () { $ctrl.limiteLancamentos += 10; atualizar(); };
      $ctrl.salvarDespesa = function () {
        var d = $ctrl.novaDespesa || {};
        if (!d.descricao || !(+d.valor > 0)) return;
        return Db.add('movimentos', { tipo: 'despesa', descricao: d.descricao, valor: +d.valor, data: d.data || Util.hoje(), criadoEm: Date.now() })
          .then(function () { $ctrl.novaDespesa = {}; Aviso.dizer('Despesa registrada.'); }).catch(function (e) { Aviso.dizer(Util.msgErro(e)); });
      };
    },
    templateUrl: 'src/app/features/financeiro/financeiro-page.component.html'
  });
})();
