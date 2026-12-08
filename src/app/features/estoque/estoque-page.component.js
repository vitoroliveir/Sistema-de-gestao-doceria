(function () {
  'use strict';
  // Container do estoque: lê os dados, chama os serviços e avisa o resultado. Não tem HTML de formulário.
  angular.module('taiste.estoque').component('tzEstoquePage', {
    bindings: { secao: '@' },
    controller: function ($window, Auth, Data, Db, Est, Aviso, Util, EstoqueVm) {
      var $ctrl = this, versao = -1;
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
        $ctrl.saidas = Data.movimentos.filter(function (m) { return m.tipo === 'saida'; }).sort(function (a, b) { return (+b.criadoEm || 0) - (+a.criadoEm || 0); });
        $ctrl.saidasVisiveis = $ctrl.saidas.slice(0, $ctrl.limiteSaidas);
        $ctrl.entradas = Data.movimentos.filter(function (m) { return m.tipo === 'entrada'; });
        var lotesComEntrada = {};
        $ctrl.entradas.forEach(function (m) { if (m.loteId) lotesComEntrada[m.loteId] = true; });
        // Lotes antigos ainda não tinham movimento de entrada; inclui-os no histórico sem duplicar os novos.
        Data.lotes.forEach(function (l) {
          if (lotesComEntrada[l.id]) return;
          var insumo = Data.insumo(l.insumoId);
          $ctrl.entradas.push({ id: 'lote-' + l.id, loteId: l.id, tipo: 'entrada', data: l.data || '', criadoEm: l.data || '',
            insumoNome: insumo.nome || '', quantidade: +l.qtd || 0, valor: (+Data.custos[l.id] || 0) * (+l.qtd || 0),
            fornecedor: l.fornecedor || '', validade: l.validade || '' });
        });
        $ctrl.entradas.sort(function (a, b) { return (b.data || '').localeCompare(a.data || '') || (+b.criadoEm || 0) - (+a.criadoEm || 0); });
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
      $ctrl.cadastrarInsumo = function (n) {
        return Db.add('insumos', {
          nome: n.nome, tipo: n.tipo, un: n.un, marca: n.marca || '', min: +n.min || 0, vegano: !!n.vegano,
          alerg: (n.alerg || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
        }).then(function (r) {
          return n.qini > 0 ? Est.comprar({ insumoId: r.id, insumoNome: n.nome, qtd: n.qini, total: n.vini, validade: n.vlini }) : null;
        }).then(function () { return true; }).catch(falhou);
      };
      $ctrl.salvarMinimo = function (i) { return Db.set('insumos', i.id, { min: +i.min || 0 }); };
      $ctrl.salvarValidade = function (l) { if (l.validade !== undefined) return Db.set('lotes', l.id, { validade: l.validade }); };
      $ctrl.excluirInsumo = function (i) { return $window.confirm('Excluir ' + i.nome + '?') ? Db.del('insumos', i.id) : null; };
      $ctrl.descartarLote = function (l) { return $window.confirm('Descartar o saldo deste lote?') ? Db.set('lotes', l.id, { qtdAtual: 0 }) : null; };
    },
    templateUrl: 'src/app/features/estoque/estoque-page.component.html'
  });
})();
