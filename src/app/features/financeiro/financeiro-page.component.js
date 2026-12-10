(function () {
  'use strict';
  angular.module('taiste.financeiro').component('tzFinanceiroPage', {
    controller: function (Auth, Data, Db, Est, Aviso, Util, Confirmacao) {
      var $ctrl = this, versao = -1;
      $ctrl.periodo = 'mes'; $ctrl.limiteLancamentos = 10;
      $ctrl.mostrarAcompanhamentoAnual = true; $ctrl.mostrarLancamentos = true;
      $ctrl.$onInit = function () { $ctrl.podeRegistrar = Auth.can('estoque') || Auth.can('custos') || Auth.can('financeiro'); $ctrl.verEncomendas = Auth.can('encomendas') || Auth.can('financeiro'); };
      $ctrl.podeAcoesLancamento = function (m) {
        if (m.origem === 'compra') return Auth.can('estoque') && Auth.can('editar');
        return m.origem === 'movimento' && !m.encomendaId && (Auth.can('financeiro') || Auth.can('custos') || (Auth.can('estoque') && Auth.can('editar')));
      };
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
      function instanteLancamento(item) {
        var valor = item.finalizadoEm || item.criadoEm;
        if (typeof valor === 'number' && isFinite(valor)) return valor;
        if (typeof valor === 'string' && valor.indexOf('T') !== -1) return Date.parse(valor) || 0;
        return 0;
      }
      function maisRecentePrimeiro(a, b) {
        var porData = (b.data || '').slice(0, 10).localeCompare((a.data || '').slice(0, 10));
        return porData || instanteLancamento(b) - instanteLancamento(a);
      }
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
        Data.lotesAtivos().forEach(function (l) {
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
        var compras = Data.lotesAtivos().filter(function (l) { return l.data >= de && l.data <= ate; }).reduce(function (a, l) { return a + (+Data.custos[l.id] || 0) * (+l.qtd || 0); }, 0);
        $ctrl.resumo = { de: de, ate: ate, receitas: receitas, despesas: despesas, compras: compras, resultado: receitas - despesas - compras };
        montarAcompanhamento();
        $ctrl.lancamentos = mov.filter(function (m) { return !(m.tipo === 'receita' && $ctrl.verEncomendas && movimentoDeEncomenda(m)); })
          .map(function (m) { return angular.extend({}, m, { origem: 'movimento', rotulo: m.tipo === 'receita' ? 'Venda' : 'Despesa' }); });
        entregues.forEach(function (e) {
          $ctrl.lancamentos.push({ id: 'venda-' + e.id, data: e.dataFinanceiro || (e.entrega || '').slice(0, 10), finalizadoEm: e.finalizadoEm, tipo: 'receita', rotulo: 'Venda',
            descricao: 'Encomenda ' + (e.cliente || ''), valor: e.valorFinanceiro != null ? +e.valorFinanceiro : Data.totalEnc(e) });
        });
        Data.lotesAtivos().filter(function (l) { return l.data >= de && l.data <= ate && Data.custos[l.id] != null; }).forEach(function (l) {
          var entrada = Data.movimentos.filter(function (m) { return m.tipo === 'entrada' && m.loteId === l.id; })[0] || {};
          $ctrl.lancamentos.push({ id: 'compra-' + l.id, loteId: l.id, insumoId: l.insumoId, origem: 'compra', data: l.data,
            criadoEm: entrada.criadoEm || l.criadoEm, tipo: 'compra', rotulo: 'Compra', descricao: Data.insumo(l.insumoId).nome || 'Estoque',
            quantidade: +l.qtd || 0, fornecedor: l.fornecedor || '', validade: l.validade || '',
            valor: (+Data.custos[l.id] || 0) * (+l.qtd || 0) });
        });
        $ctrl.lancamentos.sort(maisRecentePrimeiro);
        $ctrl.lancamentosVisiveis = $ctrl.lancamentos.slice(0, $ctrl.limiteLancamentos);
        $ctrl.temAcoesLancamento = $ctrl.lancamentosVisiveis.some(function (m) { return $ctrl.podeAcoesLancamento(m); });
      }
      $ctrl.mudarPeriodo = function () { $ctrl.limiteLancamentos = 10; atualizar(); };
      $ctrl.mudarAno = function () { montarAcompanhamento(); };
      $ctrl.verMaisLancamentos = function () { $ctrl.limiteLancamentos += 10; atualizar(); };
      function dataValida(data) {
        var partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data || '');
        if (!partes) return false;
        var d = new Date(+partes[1], +partes[2] - 1, +partes[3]);
        return d.getFullYear() === +partes[1] && d.getMonth() === +partes[2] - 1 && d.getDate() === +partes[3];
      }
      $ctrl.iniciarEdicaoLancamento = function (m) {
        if (!$ctrl.podeAcoesLancamento(m)) return;
        m.edicao = m.origem === 'compra'
          ? { quantidade: m.quantidade, valor: m.valor, data: m.data, fornecedor: m.fornecedor, validade: m.validade }
          : { descricao: m.descricao || '', valor: +m.valor || 0, data: m.data || '' };
        m.editando = true;
      };
      $ctrl.salvarEdicaoLancamento = function (m) {
        var e = m.edicao || {};
        if (!dataValida(e.data) || !isFinite(+e.valor) || +e.valor < 0) { Aviso.dizer('Confira a data e o valor do lançamento.'); return false; }
        if (m.origem === 'compra') {
          if (!(+e.quantidade > 0) || !isFinite(+e.quantidade)) { Aviso.dizer('Informe uma quantidade válida para a compra.'); return false; }
          var lote = Data.lotes.filter(function (l) { return l.id === m.loteId; })[0] || {};
          var registro = Data.movimentos.filter(function (x) { return x.tipo === 'entrada' && x.loteId === m.loteId; })[0]
            || { id: 'lote-' + m.loteId, loteId: m.loteId, insumoId: m.insumoId, quantidade: m.quantidade, data: m.data };
          return Est.editarCompra(registro, { quantidade: +e.quantidade, valor: +e.valor, data: e.data,
            fornecedor: e.fornecedor || '', validade: e.validade || lote.validade || '' }).then(function () {
            m.editando = false; Aviso.dizer('Compra atualizada.'); return true;
          }).catch(function (erro) { Aviso.dizer(Util.msgErro(erro)); return false; });
        }
        if (!String(e.descricao || '').trim()) { Aviso.dizer('Informe a descrição do lançamento.'); return false; }
        return Db.set('movimentos', m.id, { descricao: String(e.descricao).trim(), valor: +e.valor, data: e.data })
          .then(function () { m.editando = false; Aviso.dizer('Lançamento atualizado.'); return true; })
          .catch(function (erro) { Aviso.dizer(Util.msgErro(erro)); return false; });
      };
      $ctrl.excluirLancamento = function (m) {
        if (!$ctrl.podeAcoesLancamento(m)) return;
        var compra = m.origem === 'compra';
        return Confirmacao.perguntar({ titulo: compra ? 'Excluir compra' : 'Excluir lançamento',
          mensagem: compra ? 'A compra e o custo sairão do financeiro. A exclusão só é possível se o lote não tiver sido consumido.' : 'Excluir “' + (m.descricao || 'este lançamento') + '” do financeiro?',
          acao: compra ? 'Excluir compra' : 'Excluir lançamento', perigosa: true }).then(function (ok) {
          if (!ok) return null;
          if (!compra) return Db.del('movimentos', m.id).catch(function (erro) { Aviso.dizer(Util.msgErro(erro)); return false; });
          var registro = Data.movimentos.filter(function (x) { return x.tipo === 'entrada' && x.loteId === m.loteId; })[0]
            || { id: 'lote-' + m.loteId, loteId: m.loteId, insumoId: m.insumoId, quantidade: m.quantidade, data: m.data };
          return Est.removerCompra(registro).catch(function (erro) { Aviso.dizer(Util.msgErro(erro)); return false; });
        });
      };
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
