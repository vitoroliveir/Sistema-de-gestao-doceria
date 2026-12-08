(function () {
  'use strict';
  // Regras de estoque: compra gera lote + custo; saída consome o lote que vence primeiro (FEFO).
  angular.module('taiste.data').factory('Est', function (Data, Db, Fb, Util) {
    function fefo(id, qtd, mem) {
      var need = qtd, cons = [];
      Data.lotes.filter(function (l) { return l.insumoId === id; })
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
        var insumo = Data.insumo(c.insumoId), entradaId;
        return Db.batch(function (b, ref) {
          var lr = ref('lotes'), q = +c.qtd;
          b.set(lr, { insumoId: c.insumoId, qtd: q, qtdAtual: q, validade: c.validade || '', fornecedor: c.forn || '', data: Util.hoje() });
          b.set(ref('custos', lr.id), { loteId: lr.id, custo: (+c.total || 0) / q });
          var entrada = ref('movimentos'); entradaId = entrada.id;
          b.set(entrada, { tipo: 'entrada', insumoId: c.insumoId, insumoNome: c.insumoNome || insumo.nome || '', quantidade: q,
            valor: +c.total || 0, fornecedor: c.forn || '', validade: c.validade || '', observacao: (c.observacao || '').trim(),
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
      // Quanto cada encomenda consome (receita proporcional ao rendimento) e de quais lotes sai
      baixa: function (e) {
        var need = {}, mem = {}, falta = [], cons = [];
        e.itens.forEach(function (i) {
          var p = Data.produto(i.prodId);
          (p.ficha || []).forEach(function (f) { need[f.insumoId] = (need[f.insumoId] || 0) + f.qtd * i.qtd / (p.rend || 1); });
        });
        Object.keys(need).forEach(function (id) {
          var r = fefo(id, need[id], mem); cons = cons.concat(r.cons); if (r.falta) falta.push(id);
        });
        return { cons: cons, falta: falta };
      }
    };
  });
})();
