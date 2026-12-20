(function () {
  'use strict';
  // Container do Estoque: lê os dados, chama os serviços (Est) e avisa o resultado.
  // O HTML dos formulários e tabelas fica nos componentes tz-*; aqui só há decisões e chamadas.
  angular.module('taiste.estoque').component('tzEstoquePage', {
    bindings: { secao: '@' },
    controller: function ($q, Auth, Data, Db, Est, Aviso, Util, EstoqueVm, Confirmacao) {
      var $ctrl = this, versao = -1;
      var TITULOS = { entrada: 'Entrada de estoque', saida: 'Saída de estoque', cadastro: 'Cadastrar item', atual: 'Estoque atual', validade: 'Validades' };

      function falhou(erro) { Aviso.dizer(Util.msgErro(erro)); return false; }
      function virgulas(texto) { return String(texto || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }

      // ---------- Histórico: ordem e paginação ----------
      // Lançamentos antigos guardam criadoEm como texto "aaaa-mm-ddThh:mm"; os novos, como milissegundos.
      function instante(item) {
        var v = item.criadoEm;
        if (typeof v === 'number' && isFinite(v)) return v;
        if (typeof v === 'string' && v.indexOf('T') !== -1) return Date.parse(v) || 0;
        return 0;
      }
      // Mais recente primeiro: pela data do lançamento e, no mesmo dia, pelo horário.
      function maisRecentePrimeiro(a, b) {
        var porData = (b.data || '').slice(0, 10).localeCompare((a.data || '').slice(0, 10));
        return porData || instante(b) - instante(a);
      }
      // Só mostra movimentos de insumos que ainda existem, usando o nome atual do insumo.
      function movimentosDe(tipo) {
        return Data.movimentos.filter(function (m) { return m.tipo === tipo && Data.temInsumo(m.insumoId); })
          .map(function (m) { return angular.extend({}, m, { insumoNome: Data.insumo(m.insumoId).nome || m.insumoNome || '' }); });
      }
      // Lotes criados antes de existir o movimento de "entrada" também aparecem no histórico (sem duplicar os novos).
      function entradasComLotesAntigos() {
        var entradas = movimentosDe('entrada'), jaTem = {};
        entradas.forEach(function (m) { if (m.loteId) jaTem[m.loteId] = true; });
        Data.lotesAtivos().forEach(function (l) {
          if (jaTem[l.id]) return;
          entradas.push({ id: 'lote-' + l.id, loteId: l.id, tipo: 'entrada', data: l.data || '', criadoEm: l.data || '',
            insumoNome: Data.insumo(l.insumoId).nome || '', quantidade: +l.qtd || 0, valor: (+Data.custos[l.id] || 0) * (+l.qtd || 0),
            fornecedor: l.fornecedor || '', validade: l.validade || '' });
        });
        return entradas;
      }

      $ctrl.limiteSaidas = 10; $ctrl.limiteEntradas = 10;
      $ctrl.mostrarHistoricoSaidas = true; $ctrl.mostrarHistoricoEntradas = true;

      $ctrl.$onInit = function () {
        $ctrl.podeEditar = Auth.can('editar'); $ctrl.verCustos = Auth.can('custos');
        $ctrl.tituloSecao = TITULOS[$ctrl.secao] || 'Estoque';
      };

      // Recalcula as listas da tela só quando os dados mudam (Data.versao sobe a cada atualização do banco).
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao;
        $ctrl.insumos = EstoqueVm.insumos(); $ctrl.lotes = EstoqueVm.lotes(); $ctrl.opcoes = EstoqueVm.opcoes(); $ctrl.receitas = EstoqueVm.receitas();
        $ctrl.lotesValidade = $ctrl.lotes.filter(function (l) { return !!l.validade; });
        $ctrl.saidas = movimentosDe('saida').sort(maisRecentePrimeiro);
        $ctrl.entradas = entradasComLotesAntigos().sort(maisRecentePrimeiro);
        $ctrl.saidasVisiveis = $ctrl.saidas.slice(0, $ctrl.limiteSaidas);
        $ctrl.entradasVisiveis = $ctrl.entradas.slice(0, $ctrl.limiteEntradas);
      };
      $ctrl.maisSaidas = function () { $ctrl.limiteSaidas += 10; $ctrl.saidasVisiveis = $ctrl.saidas.slice(0, $ctrl.limiteSaidas); };
      $ctrl.maisEntradas = function () { $ctrl.limiteEntradas += 10; $ctrl.entradasVisiveis = $ctrl.entradas.slice(0, $ctrl.limiteEntradas); };

      // ---------- Compra (entrada) ----------
      $ctrl.registrarCompra = function (d) {
        return Est.comprar(d).then(function () { Aviso.dizer('Compra registrada.'); return true; }).catch(falhou);
      };
      $ctrl.prepararEdicaoEntrada = function (m) {
        m.edicao = { quantidade: +m.quantidade || 0, valor: +m.valor || 0, fornecedor: m.fornecedor || '', validade: m.validade || '', observacao: m.observacao || '', data: m.data || '' };
        m.editando = true;
      };
      $ctrl.editarEntrada = function (m, d) {
        // br-date devolve undefined quando a data digitada é inválida (ex.: 31/02/2026)
        if (d.data === undefined || d.validade === undefined) { Aviso.dizer('Confira as datas (dd/mm/aaaa).'); return $q.when(false); }
        return Est.editarCompra(m, d).then(function () { Aviso.dizer('Entrada atualizada.'); return true; }).catch(falhou);
      };
      $ctrl.salvarEntradaUI = function (m) { return $ctrl.editarEntrada(m, m.edicao).then(function (ok) { if (ok !== false) m.editando = false; }); };
      $ctrl.excluirEntrada = function (m) {
        return Confirmacao.perguntar({ titulo: 'Excluir entrada', acao: 'Excluir entrada', perigosa: true,
          mensagem: 'A compra e seu custo serão removidos do financeiro. A exclusão só é permitida se o lote ainda não tiver saídas.' })
          .then(function (ok) { return ok ? Est.removerCompra(m).catch(falhou) : null; });
      };

      // ---------- Saída (uso) ----------
      $ctrl.registrarUso = function (d) {
        var id = d.insumoId, qtd = +d.qtd, insumo = Data.insumo(id), saldoAntes = Data.saldo(id); // saldo ANTES de gravar
        var receita = Data.produtos.filter(function (p) { return p.id === d.receitaId; })[0] || {};
        return Est.usar(id, qtd, { receitaId: receita.id, receitaNome: receita.nome, observacao: d.observacao }).then(function (r) {
          var saldoDepois = saldoAntes - (qtd - r.falta), un = insumo.un;
          // Uma única mensagem, da mais grave para a mais simples
          Aviso.dizer(r.falta ? 'Estoque insuficiente: faltaram ' + Util.numero(r.falta) + ' ' + un + ' de ' + insumo.nome + '.'
            : saldoDepois <= 0 ? insumo.nome + ' acabou.'
            : (insumo.min > 0 && saldoDepois <= insumo.min) ? insumo.nome + ' está acabando: restam ' + Util.numero(saldoDepois) + ' ' + un + '.'
            : 'Saída registrada para a receita ' + receita.nome + '.');
          return true;
        }).catch(falhou);
      };
      $ctrl.prepararEdicaoSaida = function (m) {
        m.edicao = { quantidade: +m.quantidade || 0, receitaId: m.receitaId || '', observacao: m.observacao || '' };
        m.editando = true;
      };
      $ctrl.editarSaida = function (m, d) {
        var receita = Data.produtos.filter(function (p) { return p.id === d.receitaId; })[0] || {};
        return Est.editarUso(m, { quantidade: d.quantidade, receitaId: receita.id, receitaNome: receita.nome, observacao: d.observacao })
          .then(function () { Aviso.dizer('Saída atualizada.'); return true; }).catch(falhou);
      };
      $ctrl.salvarSaidaUI = function (m) { return $ctrl.editarSaida(m, m.edicao).then(function (ok) { if (ok !== false) m.editando = false; }); };
      $ctrl.excluirSaida = function (m) {
        return Confirmacao.perguntar({ titulo: 'Excluir saída', mensagem: 'A quantidade registrada será devolvida aos lotes de estoque.', acao: 'Excluir saída', perigosa: true })
          .then(function (ok) { return ok ? Est.removerUso(m).catch(falhou) : null; });
      };

      // ---------- Itens (insumos) ----------
      $ctrl.cadastrarInsumo = function (n) {
        return Db.add('insumos', { nome: n.nome, tipo: n.tipo, un: n.un, marca: n.marca || '', fornecedor: n.fornecedor || '',
          min: +n.min || 0, vegano: !!n.vegano, alerg: virgulas(n.alerg) })
          .then(function (ref) {
            // Estoque inicial opcional: vira uma compra normal (lote + custo + entrada)
            return n.qini > 0 ? Est.comprar({ insumoId: ref.id, insumoNome: n.nome, qtd: n.qini, total: n.vini, validade: n.vlini, forn: n.fornecedor }) : null;
          }).then(function () { return true; }).catch(falhou);
      };
      $ctrl.atualizarInsumo = function (item, dados) {
        if (!String(dados.nome || '').trim() || !String(dados.un || '').trim() || !(+dados.min >= 0)) return false;
        var atual = Data.insumo(item.id);
        var emReceita = Data.produtos.some(function (p) { return (p.ficha || []).some(function (f) { return f.insumoId === item.id; }); });
        // Trocar g por kg com saldo (ou receita) mudaria a quantidade real: só é permitido sem saldo e sem receita.
        if (dados.un !== atual.un && (Data.saldo(item.id) > 0 || emReceita)) {
          Aviso.dizer('Não altere a unidade enquanto houver saldo ou uma receita vinculada; isso mudaria a quantidade real do estoque.');
          return false;
        }
        var alergenos = dados.alergTexto != null ? dados.alergTexto : (dados.alerg || '');
        return Db.set('insumos', item.id, { nome: String(dados.nome).trim(), marca: dados.marca || '', fornecedor: dados.fornecedor || '',
          tipo: dados.tipo || 'Ingrediente', un: dados.un, min: +dados.min, vegano: !!dados.vegano, alerg: virgulas(alergenos) })
          .then(function () { Aviso.dizer('Item atualizado.'); return true; }).catch(falhou);
      };
      $ctrl.salvarMinimo = function (i) { return Db.set('insumos', i.id, { min: +i.min || 0 }); };
      $ctrl.excluirInsumo = function (i) {
        var mensagem = 'Excluir ' + i.nome + '? As compras e os custos ligados a este ingrediente deixarão de entrar no financeiro e nos avisos de validade.';
        return Confirmacao.perguntar({ titulo: 'Excluir item do estoque', mensagem: mensagem, acao: 'Excluir item', perigosa: true })
          .then(function (ok) { return ok ? Db.del('insumos', i.id) : null; }).catch(falhou);
      };

      // ---------- Lotes ----------
      // Ajuste manual de um lote na tela Estoque atual (quantidade, validade, valor pago)
      $ctrl.ajustarLote = function (lote, dados) {
        return Est.ajustarLote(lote.id, dados).then(function () { Aviso.dizer('Lote atualizado.'); return true; }).catch(falhou);
      };
      // A validade NÃO é editada na aba Validades (é a data da compra). Para corrigir um erro, edite a entrada em Estoque > Entrada.
      $ctrl.descartarLote = function (l) {
        return Confirmacao.perguntar({ titulo: 'Descartar lote', mensagem: 'O saldo deste lote será zerado.', acao: 'Descartar', perigosa: true })
          .then(function (ok) { return ok ? Db.set('lotes', l.id, { qtdAtual: 0 }) : null; });
      };
    },
    templateUrl: 'src/app/features/estoque/estoque-page.component.html'
  });
})();
