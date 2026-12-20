(function () {
  'use strict';
  // Container do Financeiro. As contas ficam em Analise/Impostos; aqui há só o que depende da tela:
  // período escolhido, lista de lançamentos, edição/exclusão e salvar configurações.
  angular.module('taiste.financeiro').component('tzFinanceiroPage', {
    bindings: { secao: '@' },
    controller: function ($q, $window, Auth, Data, Db, Est, Aviso, Util, Confirmacao, Analise, Impostos) {
      var $ctrl = this, versao = -1, serie;
      var MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

      // Seções da tela (cada uma é uma rota: /financeiro, /financeiro/lancamentos…). "exige" = condição de permissão.
      var SECOES = [
        { chave: 'resumo', rota: '/financeiro', rotulo: 'Resumo', descricao: 'Receitas, compras e despesas do período, com os principais indicadores.' },
        { chave: 'lancamentos', rota: '/financeiro/lancamentos', rotulo: 'Lançamentos', descricao: 'Registre despesas e consulte tudo o que entrou e saiu no período.' },
        { chave: 'receber', rota: '/financeiro/receber', rotulo: 'A receber', exige: 'verEncomendas', descricao: 'Fiado e pedidos em aberto: o dinheiro que ainda vai entrar.' },
        { chave: 'impostos', rota: '/financeiro/impostos', rotulo: 'Impostos', exige: 'verImpostos', descricao: 'Estimativa do imposto do mês e configurações fiscais da empresa.' },
        { chave: 'anual', rota: '/financeiro/anual', rotulo: 'Visão anual', descricao: 'Evolução mês a mês e comparação entre os anos.' }
      ];

      $ctrl.periodo = 'mes'; $ctrl.limiteLancamentos = 10;
      $ctrl.mostrarAcompanhamentoAnual = true; $ctrl.mostrarLancamentos = true;
      $ctrl.categorias = Analise.CATEGORIAS; $ctrl.regimes = Impostos.REGIMES;
      $ctrl.novaDespesa = { categoria: 'Outros' };

      $ctrl.$onInit = function () {
        $ctrl.podeRegistrar = Auth.can('custos') || Auth.can('financeiro');   // quem pode gravar despesa (firestore.rules)
        $ctrl.verEncomendas = Auth.can('encomendas') || Auth.can('financeiro');
        $ctrl.verCustos = Auth.can('custos');            // custo dos ingredientes, margem e lucro
        $ctrl.verImpostos = Auth.can('financeiro');
        $ctrl.podeConfigurar = Auth.can('dono');         // só a dona altera regime de imposto e taxa de cartão
        $ctrl.podeReceber = Auth.can('encomendas');      // marcar fiado como recebido altera o pedido
        // Só aparecem as seções que a pessoa pode usar; um endereço de seção sem permissão cai no Resumo
        $ctrl.secoes = SECOES.filter(function (s) { return !s.exige || $ctrl[s.exige]; });
        definirSecao();
      };
      // "secao" vem do endereço (binding @, que o AngularJS reaplica a cada mudança); a seção realmente mostrada fica em "ativa"
      function definirSecao() {
        if (!$ctrl.secoes) return;
        var atual = $ctrl.secoes.filter(function (s) { return s.chave === $ctrl.secao; })[0] || $ctrl.secoes[0];
        $ctrl.ativa = atual.chave; $ctrl.descricaoSecao = atual.descricao;
      }
      $ctrl.$onChanges = definirSecao;
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao; atualizar();
      };

      // ---------- Ações permitidas em cada lançamento ----------
      $ctrl.podeAcoesLancamento = function (m) {
        if (m.origem === 'compra') return Auth.can('estoque') && Auth.can('editar');
        // vendas vindas de encomenda não são editadas aqui (mudam pela etapa do pedido)
        return m.origem === 'movimento' && !m.encomendaId && (Auth.can('financeiro') || Auth.can('custos'));
      };

      // ---------- Período ----------
      // "semana" começa na segunda-feira; "mês" no dia 1.
      function inicioDoPeriodo() {
        var d = new Date();
        if ($ctrl.periodo === 'semana') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); else d.setDate(1);
        return Util.iso(d);
      }
      function instante(item) {
        var v = item.finalizadoEm || item.criadoEm;
        if (typeof v === 'number' && isFinite(v)) return v;
        if (typeof v === 'string' && v.indexOf('T') !== -1) return Date.parse(v) || 0;
        return 0;
      }
      // Mais recente primeiro: pela data e, no mesmo dia, pelo horário do lançamento.
      function maisRecentePrimeiro(a, b) { return (b.data || '').slice(0, 10).localeCompare((a.data || '').slice(0, 10)) || instante(b) - instante(a); }

      function somar(lista, campo) { return lista.reduce(function (a, x) { return a + (+x[campo] || 0); }, 0); }
      function registroDaEntrada(m) {
        // Compra antiga (sem movimento de entrada) é tratada como se tivesse um, para poder ser editada/excluída
        return Data.movimentos.filter(function (x) { return x.tipo === 'entrada' && x.loteId === m.loteId; })[0]
          || { id: 'lote-' + m.loteId, loteId: m.loteId, insumoId: m.insumoId, quantidade: m.quantidade, data: m.data };
      }

      // ---------- Acompanhamento mensal e anual ----------
      function montarAcompanhamento() {
        var mapa = serie.mapa;
        $ctrl.anosFinanceiros = serie.anos;
        $ctrl.historicoAnual = serie.anos.map(function (ano) {
          var t = { ano: ano, receitas: 0, compras: 0, despesas: 0 };
          for (var m = 1; m <= 12; m++) {
            var d = mapa[ano + '-' + ('0' + m).slice(-2)] || {};
            t.receitas += d.receitas || 0; t.compras += d.compras || 0; t.despesas += d.despesas || 0;
          }
          t.resultado = t.receitas - t.compras - t.despesas;
          return t;
        });
        if (!$ctrl.anoSelecionado || serie.anos.indexOf(+$ctrl.anoSelecionado) === -1) $ctrl.anoSelecionado = new Date().getFullYear();
        var maximo = 0, acumulado = 0;
        $ctrl.mesesFinanceiros = MESES.map(function (nome, i) {
          var d = mapa[$ctrl.anoSelecionado + '-' + ('0' + (i + 1)).slice(-2)] || {};
          var mes = { nome: nome, receitas: d.receitas || 0, compras: d.compras || 0, despesas: d.despesas || 0 };
          mes.resultado = mes.receitas - mes.compras - mes.despesas; acumulado += mes.resultado; mes.acumulado = acumulado;
          maximo = Math.max(maximo, mes.receitas, mes.compras + mes.despesas);
          return mes;
        });
        // Altura das barras do gráfico (mínimo de 2% para valores pequenos continuarem visíveis)
        function altura(v) { return maximo ? Math.max(v ? 2 : 0, v / maximo * 100) : 0; }
        $ctrl.mesesFinanceiros.forEach(function (m) { m.receitaPct = altura(m.receitas); m.saidaPct = altura(m.compras + m.despesas); });
        $ctrl.resumoAnual = $ctrl.historicoAnual.filter(function (a) { return a.ano === +$ctrl.anoSelecionado; })[0]
          || { ano: $ctrl.anoSelecionado, receitas: 0, compras: 0, despesas: 0, resultado: 0 };
      }

      // ---------- Tudo que depende dos dados e do período ----------
      function atualizar() {
        $ctrl.erroMovimentos = Data.erros.movimentos || Data.erros.custos || '';
        var de = inicioDoPeriodo(), ate = Util.hoje(), ver = $ctrl.verEncomendas;
        var noPeriodo = function (data) { return data >= de && data <= ate; };

        // Lançamentos manuais (despesas e receitas avulsas). A receita de encomenda vem do próprio pedido, não daqui.
        var manuais = Data.movimentos.filter(function (m) {
          return noPeriodo(m.data) && (m.tipo === 'despesa' || m.tipo === 'receita') && !(m.tipo === 'receita' && ver && Analise.deEncomenda(m));
        });
        var despesasLista = manuais.filter(function (m) { return m.tipo === 'despesa'; });
        var vendas = ver ? Analise.entregues(de, ate) : [];
        var comprasDoPeriodo = Data.lotesAtivos().filter(function (l) { return noPeriodo(l.data); });

        var receitas = somar(manuais.filter(function (m) { return m.tipo === 'receita'; }), 'valor') + vendas.reduce(function (a, e) { return a + Analise.valorDe(e); }, 0);
        var despesas = somar(despesasLista, 'valor');
        var compras = comprasDoPeriodo.reduce(function (a, l) { return a + (+Data.custos[l.id] || 0) * (+l.qtd || 0); }, 0);
        $ctrl.resumo = { de: de, ate: ate, receitas: receitas, despesas: despesas, compras: compras, resultado: receitas - despesas - compras };

        // Indicadores novos
        var fiscal = Data.config.fiscal || {};
        $ctrl.config = { regime: fiscal.regime || 'nenhum', taxaCartao: +fiscal.taxaCartao || 0, inicioAtividade: fiscal.inicioAtividade || '' };
        $ctrl.ind = ver ? Analise.indicadores(vendas, receitas, despesasLista, $ctrl.config.taxaCartao) : null;
        $ctrl.pagamentos = Analise.porPagamento(vendas);
        $ctrl.topProdutos = Analise.topProdutos(vendas, 5, $ctrl.verCustos);
        $ctrl.categoriasDespesa = Analise.despesasPorCategoria(despesasLista, compras);   // ingredientes = compras de estoque do período
        $ctrl.receber = ver ? Analise.aReceber() : null;

        serie = Analise.mensal(ver);
        montarAcompanhamento();
        $ctrl.imposto = $ctrl.verImpostos ? Analise.impostos(fiscal, serie.mapa) : null;

        // Lista única de lançamentos: manuais + vendas entregues + compras de estoque
        var lista = manuais.map(function (m) { return angular.extend({}, m, { origem: 'movimento', rotulo: m.tipo === 'receita' ? 'Venda' : 'Despesa' }); });
        vendas.forEach(function (e) {
          lista.push({ id: 'venda-' + e.id, data: Analise.dataDe(e), finalizadoEm: e.finalizadoEm, tipo: 'receita', rotulo: 'Venda', descricao: 'Encomenda ' + (e.cliente || ''), valor: Analise.valorDe(e) });
        });
        comprasDoPeriodo.filter(function (l) { return Data.custos[l.id] != null; }).forEach(function (l) {
          var entrada = Data.movimentos.filter(function (m) { return m.tipo === 'entrada' && m.loteId === l.id; })[0] || {};
          lista.push({ id: 'compra-' + l.id, loteId: l.id, insumoId: l.insumoId, origem: 'compra', data: l.data, criadoEm: entrada.criadoEm || l.criadoEm,
            tipo: 'compra', rotulo: 'Compra', descricao: Data.insumo(l.insumoId).nome || 'Estoque', quantidade: +l.qtd || 0,
            fornecedor: l.fornecedor || '', validade: l.validade || '', valor: (+Data.custos[l.id] || 0) * (+l.qtd || 0) });
        });
        $ctrl.lancamentos = lista.sort(maisRecentePrimeiro);
        $ctrl.lancamentosVisiveis = $ctrl.lancamentos.slice(0, $ctrl.limiteLancamentos);
        $ctrl.temAcoesLancamento = $ctrl.lancamentosVisiveis.some($ctrl.podeAcoesLancamento);
      }
      $ctrl.mudarPeriodo = function () { $ctrl.limiteLancamentos = 10; atualizar(); };
      $ctrl.escolherPeriodo = function (periodo) { $ctrl.periodo = periodo; $ctrl.mudarPeriodo(); };
      $ctrl.mudarAno = montarAcompanhamento;
      $ctrl.verMaisLancamentos = function () { $ctrl.limiteLancamentos += 10; atualizar(); };

      // ---------- Edição e exclusão de lançamentos ----------
      function falhou(erro) { Aviso.dizer(Util.msgErro(erro)); return false; }
      function dataValida(data) {
        var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data || '');
        if (!p) return false;
        var d = new Date(+p[1], +p[2] - 1, +p[3]);
        return d.getFullYear() === +p[1] && d.getMonth() === +p[2] - 1 && d.getDate() === +p[3];
      }
      $ctrl.iniciarEdicaoLancamento = function (m) {
        if (!$ctrl.podeAcoesLancamento(m)) return;
        m.edicao = m.origem === 'compra'
          ? { quantidade: m.quantidade, valor: m.valor, data: m.data, fornecedor: m.fornecedor, validade: m.validade }
          : { descricao: m.descricao || '', valor: +m.valor || 0, data: m.data || '', categoria: m.categoria || 'Outros' };
        m.editando = true;
      };
      $ctrl.salvarEdicaoLancamento = function (m) {
        var e = m.edicao || {};
        if (!dataValida(e.data) || !isFinite(+e.valor) || +e.valor < 0) { Aviso.dizer('Confira a data e o valor do lançamento.'); return false; }
        if (m.origem === 'compra') {
          if (!(+e.quantidade > 0) || !isFinite(+e.quantidade)) { Aviso.dizer('Informe uma quantidade válida para a compra.'); return false; }
          var lote = Data.lotes.filter(function (l) { return l.id === m.loteId; })[0] || {};
          return Est.editarCompra(registroDaEntrada(m), { quantidade: +e.quantidade, valor: +e.valor, data: e.data,
            fornecedor: e.fornecedor || '', validade: e.validade || lote.validade || '' })
            .then(function () { m.editando = false; Aviso.dizer('Compra atualizada.'); return true; }).catch(falhou);
        }
        if (!String(e.descricao || '').trim()) { Aviso.dizer('Informe a descrição do lançamento.'); return false; }
        var campos = { descricao: String(e.descricao).trim(), valor: +e.valor, data: e.data };
        if (m.tipo === 'despesa') campos.categoria = e.categoria || 'Outros';
        return Db.set('movimentos', m.id, campos).then(function () { m.editando = false; Aviso.dizer('Lançamento atualizado.'); return true; }).catch(falhou);
      };
      $ctrl.excluirLancamento = function (m) {
        if (!$ctrl.podeAcoesLancamento(m)) return;
        var compra = m.origem === 'compra';
        return Confirmacao.perguntar({ titulo: compra ? 'Excluir compra' : 'Excluir lançamento', acao: compra ? 'Excluir compra' : 'Excluir lançamento', perigosa: true,
          mensagem: compra ? 'A compra e o custo sairão do financeiro. A exclusão só é possível se o lote não tiver sido consumido.' : 'Excluir “' + (m.descricao || 'este lançamento') + '” do financeiro?' })
          .then(function (ok) {
            if (!ok) return null;
            return (compra ? Est.removerCompra(registroDaEntrada(m)) : Db.del('movimentos', m.id)).catch(falhou);
          });
      };

      // ---------- Despesas ----------
      $ctrl.salvarDespesa = function () {
        var d = $ctrl.novaDespesa || {};
        if (!d.descricao || !(+d.valor > 0)) return;
        return Db.add('movimentos', { tipo: 'despesa', descricao: d.descricao, valor: +d.valor, data: d.data || Util.hoje(), categoria: d.categoria || 'Outros', criadoEm: Date.now() })
          .then(function () { $ctrl.novaDespesa = { categoria: 'Outros' }; Aviso.dizer('Despesa registrada.'); }).catch(falhou);
      };

      // ---------- Fiado e configurações ----------
      $ctrl.receberFiado = function (item) {
        return Db.set('encomendas', item.id, { recebidoEm: Date.now() }).then(function () { Aviso.dizer('Recebimento de ' + item.cliente + ' registrado.'); return true; }).catch(falhou);
      };
      $ctrl.salvarConfig = function (cfg) {
        var taxa = cfg.taxaCartao === '' || cfg.taxaCartao == null ? 0 : +cfg.taxaCartao;
        // br-date devolve undefined para data inválida
        if (!isFinite(taxa) || taxa < 0 || taxa > 20 || cfg.inicioAtividade === undefined) { Aviso.dizer('Confira a taxa do cartão (de 0 a 20%) e a data de início (dd/mm/aaaa).'); return $q.when(false); }
        return Db.set('config', 'fiscal', { regime: cfg.regime || 'nenhum', taxaCartao: taxa, inicioAtividade: cfg.inicioAtividade || '' })
          .then(function () { Aviso.dizer('Configurações salvas.'); return true; }).catch(falhou);
      };

      // ---------- Exportar para o contador ----------
      $ctrl.exportar = function () {
        var arquivo = new $window.Blob([Analise.csv($ctrl.lancamentos)], { type: 'text/csv;charset=utf-8' });
        var url = $window.URL.createObjectURL(arquivo), a = $window.document.createElement('a');
        a.href = url; a.download = 'financeiro-' + Util.dataBr($ctrl.resumo.de).replace(/\//g, '-') + '-a-' + Util.dataBr($ctrl.resumo.ate).replace(/\//g, '-') + '.csv';
        $window.document.body.appendChild(a); a.click(); a.remove(); $window.URL.revokeObjectURL(url);
      };
    },
    templateUrl: 'src/app/features/financeiro/financeiro-page.component.html'
  });
})();
