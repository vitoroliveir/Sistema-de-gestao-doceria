(function () {
  'use strict';
  // Container do estoque: lê os dados, chama os serviços e avisa o resultado. Não tem HTML de formulário.
  angular.module('taiste.estoque').component('tzEstoquePage', {
    bindings: { secao: '@' },
    controller: function (Auth, Data, Db, Est, Aviso, Util, EstoqueVm, Confirmacao) {
      var $ctrl = this, versao = -1;
      function instanteLancamento(item) {
        var valor = item.criadoEm;
        if (typeof valor === 'number' && isFinite(valor)) return valor;
        if (typeof valor === 'string' && valor.indexOf('T') !== -1) return Date.parse(valor) || 0;
        return 0;
      }
      function maisRecentePrimeiro(a, b) {
        var porData = (b.data || '').slice(0, 10).localeCompare((a.data || '').slice(0, 10));
        return porData || instanteLancamento(b) - instanteLancamento(a);
      }
      $ctrl.limiteSaidas = 10; $ctrl.limiteEntradas = 10;
      $ctrl.mostrarHistoricoSaidas = true; $ctrl.mostrarHistoricoEntradas = true;
      function falhou(e) { Aviso.dizer(Util.msgErro(e)); return false; }

      $ctrl.$onInit = function () {
        $ctrl.podeEditar = Auth.can('editar'); $ctrl.verCustos = Auth.can('custos');
        $ctrl.tituloSecao = { entrada: 'Entrada de estoque', saida: 'Saída de estoque', cadastro: 'Cadastrar item', atual: 'Estoque atual', validade: 'Validades' }[$ctrl.secao] || 'Estoque';
      };
      $ctrl.$doCheck = function () {
        if (versao === Data.versao) return;
        versao = Data.versao;
        $ctrl.insumos = EstoqueVm.insumos(); $ctrl.lotes = EstoqueVm.lotes(); $ctrl.lotesValidade = $ctrl.lotes.filter(function (l) { return !!l.validade; }); $ctrl.opcoes = EstoqueVm.opcoes(); $ctrl.receitas = EstoqueVm.receitas();
        $ctrl.saidas = Data.movimentos.filter(function (m) { return m.tipo === 'saida' && Data.temInsumo(m.insumoId); }).map(function (m) { return angular.extend({}, m, { insumoNome: Data.insumo(m.insumoId).nome || m.insumoNome || '' }); }).sort(maisRecentePrimeiro);
        $ctrl.saidasVisiveis = $ctrl.saidas.slice(0, $ctrl.limiteSaidas);
        $ctrl.entradas = Data.movimentos.filter(function (m) { return m.tipo === 'entrada' && Data.temInsumo(m.insumoId); }).map(function (m) { return angular.extend({}, m, { insumoNome: Data.insumo(m.insumoId).nome || m.insumoNome || '' }); });
        var lotesComEntrada = {};
        $ctrl.entradas.forEach(function (m) { if (m.loteId) lotesComEntrada[m.loteId] = true; });
        // Lotes antigos ainda não tinham movimento de entrada; inclui-os no histórico sem duplicar os novos.
        Data.lotesAtivos().forEach(function (l) {
          if (lotesComEntrada[l.id]) return;
          var insumo = Data.insumo(l.insumoId);
          $ctrl.entradas.push({ id: 'lote-' + l.id, loteId: l.id, tipo: 'entrada', data: l.data || '', criadoEm: l.data || '',
            insumoNome: insumo.nome || '', quantidade: +l.qtd || 0, valor: (+Data.custos[l.id] || 0) * (+l.qtd || 0),
            fornecedor: l.fornecedor || '', validade: l.validade || '' });
        });
        $ctrl.entradas.sort(maisRecentePrimeiro);
        $ctrl.entradasVisiveis = $ctrl.entradas.slice(0, $ctrl.limiteEntradas);
      };

      $ctrl.registrarCompra = function (d) {
        return Est.comprar(d).then(function () { Aviso.dizer('Compra registrada.'); return true; }).catch(falhou);
      };
      $ctrl.registrarUso = function (d) {
        var id = d.insumoId, q = +d.qtd, i = Data.insumo(id), antes = Data.saldo(id); // saldo ANTES de gravar
        var receita = Data.produtos.filter(function (p) { return p.id === d.receitaId; })[0] || {};
        return Est.usar(id, q, { receitaId: receita.id, receitaNome: receita.nome, observacao: d.observacao }).then(function (r) {
          var s = antes - (q - r.falta);
          Aviso.dizer(r.falta ? 'Estoque insuficiente: faltaram ' + Util.numero(r.falta) + ' ' + i.un + ' de ' + i.nome + '.'
            : s <= 0 ? i.nome + ' acabou.'
            : (i.min > 0 && s <= i.min) ? i.nome + ' está acabando: restam ' + Util.numero(s) + ' ' + i.un + '.' : 'Saída registrada para a receita ' + receita.nome + '.');
          return true;
        }).catch(falhou);
      };
      $ctrl.maisSaidas = function () { $ctrl.limiteSaidas += 10; $ctrl.saidasVisiveis = $ctrl.saidas.slice(0, $ctrl.limiteSaidas); };
      $ctrl.maisEntradas = function () { $ctrl.limiteEntradas += 10; $ctrl.entradasVisiveis = $ctrl.entradas.slice(0, $ctrl.limiteEntradas); };
      $ctrl.prepararEdicaoEntrada = function (m) { m.edicao = { quantidade: +m.quantidade || 0, valor: +m.valor || 0, fornecedor: m.fornecedor || '', validade: m.validade || '', observacao: m.observacao || '', data: m.data || '' }; m.editando = true; };
      $ctrl.prepararEdicaoSaida = function (m) { m.edicao = { quantidade: +m.quantidade || 0, receitaId: m.receitaId || '', observacao: m.observacao || '' }; m.editando = true; };
      $ctrl.cadastrarInsumo = function (n) {
        return Db.add('insumos', {
          nome: n.nome, tipo: n.tipo, un: n.un, marca: n.marca || '', fornecedor: n.fornecedor || '', min: +n.min || 0, vegano: !!n.vegano,
          alerg: (n.alerg || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
        }).then(function (r) {
          return n.qini > 0 ? Est.comprar({ insumoId: r.id, insumoNome: n.nome, qtd: n.qini, total: n.vini, validade: n.vlini, forn: n.fornecedor }) : null;
        }).then(function () { return true; }).catch(falhou);
      };
      $ctrl.atualizarInsumo = function (item, dados) {
        if (!String(dados.nome || '').trim() || !String(dados.un || '').trim() || !(+dados.min >= 0)) return false;
        var atual = Data.insumo(item.id), usadoEmReceita = Data.produtos.some(function (p) { return (p.ficha || []).some(function (f) { return f.insumoId === item.id; }); });
        if (dados.un !== atual.un && (Data.saldo(item.id) > 0 || usadoEmReceita)) {
          Aviso.dizer('Não altere a unidade enquanto houver saldo ou uma receita vinculada; isso mudaria a quantidade real do estoque.'); return false;
        }
        return Db.set('insumos', item.id, { nome: String(dados.nome).trim(), marca: dados.marca || '', fornecedor: dados.fornecedor || '', tipo: dados.tipo || 'Ingrediente', un: dados.un, min: +dados.min, vegano: !!dados.vegano,
          alerg: String(dados.alergTexto != null ? dados.alergTexto : (dados.alerg || '')).split(',').map(function (s) { return s.trim(); }).filter(Boolean) }).then(function () { Aviso.dizer('Item atualizado.'); return true; }).catch(falhou);
      };
      $ctrl.salvarMinimo = function (i) { return Db.set('insumos', i.id, { min: +i.min || 0 }); };
      $ctrl.salvarValidade = function (l) { if (l.validade !== undefined) return Db.set('lotes', l.id, { validade: l.validade }); };
      $ctrl.excluirInsumo = function (i) {
        var mensagem = 'Excluir ' + i.nome + '? As compras e os custos ligados a este ingrediente deixarão de entrar no financeiro e nos avisos de validade.';
        return Confirmacao.perguntar({ titulo: 'Excluir item do estoque', mensagem: mensagem, acao: 'Excluir item', perigosa: true }).then(function (ok) { return ok ? Db.del('insumos', i.id) : null; }).catch(falhou);
      };
      $ctrl.descartarLote = function (l) { return Confirmacao.perguntar({ titulo: 'Descartar lote', mensagem: 'O saldo deste lote será zerado.', acao: 'Descartar', perigosa: true }).then(function (ok) { return ok ? Db.set('lotes', l.id, { qtdAtual: 0 }) : null; }); };
      $ctrl.editarSaida = function (m, d) { var receita = Data.produtos.filter(function (p) { return p.id === d.receitaId; })[0] || {}; return Est.editarUso(m, { quantidade: d.quantidade, receitaId: receita.id, receitaNome: receita.nome, observacao: d.observacao }).then(function () { Aviso.dizer('Saída atualizada.'); return true; }).catch(falhou); };
      $ctrl.excluirSaida = function (m) { return Confirmacao.perguntar({ titulo: 'Excluir saída', mensagem: 'A quantidade registrada será devolvida aos lotes de estoque.', acao: 'Excluir saída', perigosa: true }).then(function (ok) { return ok ? Est.removerUso(m).catch(falhou) : null; }); };
      $ctrl.editarEntrada = function (m, d) { return Est.editarCompra(m, d).then(function () { Aviso.dizer('Entrada atualizada.'); return true; }).catch(falhou); };
      $ctrl.excluirEntrada = function (m) { return Confirmacao.perguntar({ titulo: 'Excluir entrada', mensagem: 'A compra e seu custo serão removidos do financeiro. A exclusão só é permitida se o lote ainda não tiver saídas.', acao: 'Excluir entrada', perigosa: true }).then(function (ok) { return ok ? Est.removerCompra(m).catch(falhou) : null; }); };
      $ctrl.salvarEntradaUI = function (m) { return $ctrl.editarEntrada(m, m.edicao).then(function (ok) { if (ok !== false) m.editando = false; }); };
      $ctrl.salvarSaidaUI = function (m) { return $ctrl.editarSaida(m, m.edicao).then(function (ok) { if (ok !== false) m.editando = false; }); };
    },
    templateUrl: 'src/app/features/estoque/estoque-page.component.html'
  });
})();
