(function () {
  'use strict';
  // Regras de estoque: compra gera lote + custo; saída consome o lote que vence primeiro (FEFO).
  angular.module('taiste.data').factory('Est', function ($q, Data, Db, Fb, Util) {
    function fefo(id, qtd, mem) {
      var need = qtd, cons = [];
      Data.lotesAtivos().filter(function (l) { return l.insumoId === id; })
        .sort(function (a, b) { return (a.validade || '9999').localeCompare(b.validade || '9999'); })
        .forEach(function (l) {
          var av = mem[l.id] != null ? mem[l.id] : l.qtdAtual, t = Math.min(av, need);
          if (t > 0) { cons.push({ loteId: l.id, qtd: t }); mem[l.id] = av - t; need -= t; }
        });
      return { cons: cons, falta: need > 1e-4 ? need : 0 };
    }
    return {
      fefo: fefo,
      comprar: function (c) {
        var insumo = Data.insumo(c.insumoId);
        return Db.batch(function (b, ref) {
          var lr = ref('lotes'), q = +c.qtd;
          var fornecedor = c.forn || insumo.fornecedor || '';
          b.set(lr, { insumoId: c.insumoId, qtd: q, qtdAtual: q, validade: c.validade || '', fornecedor: fornecedor, data: Util.hoje() });
          b.set(ref('custos', lr.id), { loteId: lr.id, custo: (+c.total || 0) / q });
          var entrada = ref('movimentos');
          b.set(entrada, { tipo: 'entrada', insumoId: c.insumoId, insumoNome: c.insumoNome || insumo.nome || '', quantidade: q,
            valor: +c.total || 0, fornecedor: fornecedor, validade: c.validade || '', observacao: (c.observacao || '').trim(),
            data: Util.hoje(), criadoEm: Date.now(), loteId: lr.id });
        });
      },
      usar: function (id, qtd, detalhes) {
        var r = fefo(id, qtd, {});
        detalhes = detalhes || {};
        var insumo = Data.insumo(id), saidaId;
        return Db.batch(function (b, ref) {
          r.cons.forEach(function (c) { b.update(ref('lotes', c.loteId), { qtdAtual: Fb.FV.increment(-c.qtd) }); });
          var registro = ref('movimentos'); saidaId = registro.id;
          b.set(registro, {
            tipo: 'saida', insumoId: id, insumoNome: insumo.nome || '', unidade: insumo.un || '',
            quantidade: Math.max(0, (+qtd || 0) - r.falta), solicitada: +qtd || 0,
            receitaId: detalhes.receitaId || '', receitaNome: detalhes.receitaNome || 'Sem receita informada',
            observacao: (detalhes.observacao || '').trim(),
            data: Util.hoje(), criadoEm: Date.now(), lotes: r.cons
          });
        }).then(function () { r.id = saidaId; return r; });
      },
      editarUso: function (mov, dados) {
        var qtd = +dados.quantidade, mem = {}, r, insumo = Data.insumo(mov.insumoId);
        if (!(qtd > 0) || !isFinite(qtd)) return $q.reject({ message: 'Informe uma quantidade válida.' });
        (mov.lotes || []).forEach(function (l) { var atual = Data.lotes.filter(function (x) { return x.id === l.loteId; })[0]; if (atual) mem[l.loteId] = (+atual.qtdAtual || 0) + (+l.qtd || 0); });
        r = fefo(mov.insumoId, qtd, mem);
        if (r.falta) return $q.reject({ message: 'Não há saldo suficiente para corrigir esta saída.' });
        return Db.batch(function (b, ref) {
          var delta = {};
          (mov.lotes || []).forEach(function (l) { delta[l.loteId] = (delta[l.loteId] || 0) + (+l.qtd || 0); });
          r.cons.forEach(function (l) { delta[l.loteId] = (delta[l.loteId] || 0) - l.qtd; });
          Object.keys(delta).forEach(function (id) { if (delta[id]) b.update(ref('lotes', id), { qtdAtual: Fb.FV.increment(delta[id]) }); });
          b.update(ref('movimentos', mov.id), { quantidade: qtd, solicitada: qtd, receitaId: dados.receitaId || '', receitaNome: dados.receitaNome || 'Sem receita informada', observacao: (dados.observacao || '').trim(), lotes: r.cons });
        });
      },
      removerUso: function (mov) {
        return Db.batch(function (b, ref) {
          (mov.lotes || []).forEach(function (l) { b.update(ref('lotes', l.loteId), { qtdAtual: Fb.FV.increment(+l.qtd || 0) }); });
          b.delete(ref('movimentos', mov.id));
        });
      },
      editarCompra: function (mov, dados) {
        var qtd = +dados.quantidade, valor = +dados.valor, lote = Data.lotes.filter(function (l) { return l.id === mov.loteId; })[0];
        if (!(qtd > 0) || !isFinite(qtd) || valor < 0 || !isFinite(valor)) return $q.reject({ message: 'Informe quantidade e valor válidos.' });
        if (lote && (+lote.qtdAtual || 0) + 1e-6 < qtd - (+mov.quantidade || 0)) return $q.reject({ message: 'A quantidade não pode ficar abaixo do que já saiu deste lote.' });
        var custo = valor / qtd, data = dados.data || mov.data || Util.hoje();
        return Db.batch(function (b, ref) {
          if (mov.loteId) {
            if (lote) b.update(ref('lotes', mov.loteId), { qtd: qtd, qtdAtual: Fb.FV.increment(qtd - (+mov.quantidade || 0)), validade: dados.validade || '', fornecedor: dados.fornecedor || '' });
            b.set(ref('custos', mov.loteId), { loteId: mov.loteId, custo: custo });
          }
          if (mov.id.indexOf('lote-') !== 0) b.update(ref('movimentos', mov.id), { quantidade: qtd, valor: valor, fornecedor: dados.fornecedor || '', validade: dados.validade || '', observacao: (dados.observacao || '').trim(), data: data });
        });
      },
      removerCompra: function (mov) {
        var lote = Data.lotes.filter(function (l) { return l.id === mov.loteId; })[0];
        if (lote && (+lote.qtdAtual || 0) + 1e-6 < +lote.qtd) return $q.reject({ message: 'Não é possível excluir: parte deste lote já foi consumida. Ajuste ou exclua as saídas primeiro.' });
        return Db.batch(function (b, ref) {
          if (mov.loteId) { b.delete(ref('lotes', mov.loteId)); b.delete(ref('custos', mov.loteId)); }
          if (mov.id.indexOf('lote-') !== 0) b.delete(ref('movimentos', mov.id));
        });
      }
    };
  });
})();
