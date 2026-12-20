(function () {
  'use strict';
  // Regras de estoque (toda gravação passa por aqui; as telas só chamam estes métodos):
  //   compra  → cria o lote, o custo unitário e o movimento de "entrada", juntos
  //   saída   → consome os lotes pela validade mais próxima (FEFO: first expired, first out)
  //   edições → devolvem e reconsomem lotes, sempre em lote atômico (ou tudo muda, ou nada)
  angular.module('taiste.data').factory('Est', function ($q, Data, Db, Fb, Util) {
    var SEM_RECEITA = 'Sem receita informada';

    function rejeitar(mensagem) { return $q.reject({ message: mensagem }); }
    function quantidadeValida(n) { return n > 0 && isFinite(n); }
    function lotePorId(id) { return Data.lotes.filter(function (l) { return l.id === id; })[0]; }
    function aumentar(n) { return Fb.FV.increment(n); }   // soma no servidor: duas pessoas mexendo juntas não se atropelam

    // Quanto sai de cada lote para atender "qtd" do insumo, do lote que vence primeiro para o que vence por último.
    // Lote sem validade vai para o fim da fila ('9999'). mem = saldos "virtuais" (usado ao editar uma saída, em que
    // o que ela já consumiu conta como disponível). Devolve { cons: [{ loteId, qtd }], falta } — falta > 0 se o estoque não bastou.
    function fefo(insumoId, qtd, mem) {
      var precisa = qtd, consumos = [];
      Data.lotesAtivos().filter(function (l) { return l.insumoId === insumoId; })
        .sort(function (a, b) { return (a.validade || '9999').localeCompare(b.validade || '9999'); })
        .forEach(function (lote) {
          var disponivel = mem[lote.id] != null ? mem[lote.id] : lote.qtdAtual, tirar = Math.min(disponivel, precisa);
          if (tirar > 0) { consumos.push({ loteId: lote.id, qtd: tirar }); mem[lote.id] = disponivel - tirar; precisa -= tirar; }
        });
      return { cons: consumos, falta: precisa > 1e-4 ? precisa : 0 };   // 1e-4: ignora poeira de ponto flutuante
    }

    // Campos que a saída e a edição da saída gravam do mesmo jeito
    function dadosDaReceita(d) { return { receitaId: d.receitaId || '', receitaNome: d.receitaNome || SEM_RECEITA, observacao: (d.observacao || '').trim() }; }

    return {
      fefo: fefo,

      // ---------- Compra (entrada) ----------
      comprar: function (c) {
        var insumo = Data.insumo(c.insumoId), qtd = +c.qtd, total = c.total == null || c.total === '' ? 0 : +c.total;
        if (!quantidadeValida(qtd)) return rejeitar('Informe uma quantidade maior que zero.');
        if (!isFinite(total) || total < 0) return rejeitar('Informe um valor pago válido.');   // 0 vale: doação/brinde
        return Db.batch(function (b, ref) {
          var lote = ref('lotes'), fornecedor = c.forn || insumo.fornecedor || '', validade = c.validade || '';
          b.set(lote, { insumoId: c.insumoId, qtd: qtd, qtdAtual: qtd, validade: validade, fornecedor: fornecedor, data: Util.hoje() });
          b.set(ref('custos', lote.id), { loteId: lote.id, custo: total / qtd });              // custo unitário do lote
          b.set(ref('movimentos'), { tipo: 'entrada', insumoId: c.insumoId, insumoNome: c.insumoNome || insumo.nome || '', quantidade: qtd,
            valor: total, fornecedor: fornecedor, validade: validade, observacao: (c.observacao || '').trim(),
            data: Util.hoje(), criadoEm: Date.now(), loteId: lote.id });
        });
      },

      // ---------- Saída (uso) ----------
      usar: function (id, qtd, detalhes) {
        qtd = +qtd;
        if (!quantidadeValida(qtd)) return rejeitar('Informe uma quantidade maior que zero.');
        if (!Data.temInsumo(id)) return rejeitar('Item não encontrado no estoque.');
        var r = fefo(id, qtd, {}), insumo = Data.insumo(id), saidaId;
        return Db.batch(function (b, ref) {
          r.cons.forEach(function (c) { b.update(ref('lotes', c.loteId), { qtdAtual: aumentar(-c.qtd) }); });
          var registro = ref('movimentos'); saidaId = registro.id;
          // quantidade = o que realmente saiu; solicitada = o que foi pedido (a diferença é a falta de estoque)
          b.set(registro, angular.extend({ tipo: 'saida', insumoId: id, insumoNome: insumo.nome || '', unidade: insumo.un || '',
            quantidade: Math.max(0, qtd - r.falta), solicitada: qtd, data: Util.hoje(), criadoEm: Date.now(), lotes: r.cons }, dadosDaReceita(detalhes || {})));
        }).then(function () { r.id = saidaId; return r; });
      },

      // Editar uma saída = devolver o que ela tirou e consumir de novo a quantidade nova.
      editarUso: function (mov, dados) {
        var qtd = +dados.quantidade, saldoVirtual = {};
        if (!quantidadeValida(qtd)) return rejeitar('Informe uma quantidade válida.');
        // O que esta saída já consumiu volta a contar como disponível (só na conta, nada é gravado ainda)
        (mov.lotes || []).forEach(function (l) { var atual = lotePorId(l.loteId); if (atual) saldoVirtual[l.loteId] = (+atual.qtdAtual || 0) + (+l.qtd || 0); });
        var r = fefo(mov.insumoId, qtd, saldoVirtual);
        if (r.falta) return rejeitar('Não há saldo suficiente para corrigir esta saída.');
        return Db.batch(function (b, ref) {
          // Variação por lote = (o que devolve) − (o que passa a consumir); só grava quem mudou
          var variacao = {};
          (mov.lotes || []).forEach(function (l) { variacao[l.loteId] = (variacao[l.loteId] || 0) + (+l.qtd || 0); });
          r.cons.forEach(function (l) { variacao[l.loteId] = (variacao[l.loteId] || 0) - l.qtd; });
          Object.keys(variacao).forEach(function (id) { if (variacao[id]) b.update(ref('lotes', id), { qtdAtual: aumentar(variacao[id]) }); });
          b.update(ref('movimentos', mov.id), angular.extend({ quantidade: qtd, solicitada: qtd, lotes: r.cons }, dadosDaReceita(dados)));
        });
      },

      removerUso: function (mov) {
        return Db.batch(function (b, ref) {
          (mov.lotes || []).forEach(function (l) { b.update(ref('lotes', l.loteId), { qtdAtual: aumentar(+l.qtd || 0) }); });
          b.delete(ref('movimentos', mov.id));
        });
      },

      // ---------- Correção de compra ----------
      // Compras antigas não têm movimento de entrada: o histórico as representa com id "lote-<id>" e nada é gravado em movimentos.
      editarCompra: function (mov, dados) {
        var qtd = +dados.quantidade, valor = +dados.valor, lote = lotePorId(mov.loteId), antes = +mov.quantidade || 0;
        if (!quantidadeValida(qtd) || valor < 0 || !isFinite(valor)) return rejeitar('Informe quantidade e valor válidos.');
        // O saldo do lote muda na mesma medida da quantidade comprada; não pode ficar negativo (já saiu mais do que a nova quantidade)
        if (lote && (+lote.qtdAtual || 0) + (qtd - antes) < -1e-6) return rejeitar('A quantidade não pode ficar abaixo do que já saiu deste lote.');
        var data = dados.data || mov.data || Util.hoje(), semMovimento = mov.id.indexOf('lote-') === 0;
        return Db.batch(function (b, ref) {
          if (mov.loteId) {
            // A data vai também para o lote: é dela que o financeiro lê o dia da compra
            if (lote) b.update(ref('lotes', mov.loteId), { qtd: qtd, qtdAtual: aumentar(qtd - antes), validade: dados.validade || '', fornecedor: dados.fornecedor || '', data: data });
            b.set(ref('custos', mov.loteId), { loteId: mov.loteId, custo: valor / qtd });
          }
          if (!semMovimento) b.update(ref('movimentos', mov.id), { quantidade: qtd, valor: valor, fornecedor: dados.fornecedor || '',
            validade: dados.validade || '', observacao: (dados.observacao || '').trim(), data: data });
        });
      },

      // ---------- Ajuste manual de um lote ----------
      // Correção direta (contagem de estoque, validade ou valor pago). Não é consumo: não gera saída.
      //   qtdAtual: nova quantidade em estoque (0 até o que foi comprado)   validade: '' ou aaaa-mm-dd (undefined = data inválida)
      //   valor (opcional): total pago pelo lote; atualiza o custo unitário e a entrada de estoque, então o financeiro acompanha.
      ajustarLote: function (id, d) {
        var lote = lotePorId(id), temValor = d.valor !== undefined && d.valor !== null && d.valor !== '', valor = +d.valor;
        if (!lote) return rejeitar('Lote não encontrado.');
        // Campo em branco não vale zero: zerar o estoque tem que ser digitado. Lote muito antigo sem "qtd" usa o saldo como comprado.
        var qtdAtual = d.qtdAtual === '' || d.qtdAtual == null ? NaN : +d.qtdAtual, comprado = +lote.qtd || lote.qtdAtual;
        if (!(qtdAtual >= 0) || !isFinite(qtdAtual)) return rejeitar('Informe uma quantidade em estoque válida.');
        if (qtdAtual > comprado + 1e-6) return rejeitar('A quantidade não pode passar do que foi comprado neste lote (' + Util.numero(comprado) + '). Para somar mais, registre uma compra.');
        if (d.validade === undefined || (d.validade && !/^\d{4}-\d{2}-\d{2}$/.test(d.validade))) return rejeitar('Confira a data de validade (dd/mm/aaaa).');
        if (temValor && (!isFinite(valor) || valor < 0)) return rejeitar('Informe um valor pago válido.');
        var entrada = Data.movimentos.filter(function (m) { return m.tipo === 'entrada' && m.loteId === id; })[0];
        return Db.batch(function (b, ref) {
          b.update(ref('lotes', id), { qtdAtual: qtdAtual, validade: d.validade || '' });
          if (!temValor) return;
          b.set(ref('custos', id), { loteId: id, custo: valor / comprado });
          if (entrada) b.update(ref('movimentos', entrada.id), { valor: valor });   // compras antigas podem não ter a entrada
        });
      },

      // Só exclui compra intacta; se algo do lote já saiu, as saídas precisam ser ajustadas antes.
      removerCompra: function (mov) {
        var lote = lotePorId(mov.loteId);
        if (lote && (+lote.qtdAtual || 0) + 1e-6 < +lote.qtd) return rejeitar('Não é possível excluir: parte deste lote já foi consumida. Ajuste ou exclua as saídas primeiro.');
        return Db.batch(function (b, ref) {
          if (mov.loteId) { b.delete(ref('lotes', mov.loteId)); b.delete(ref('custos', mov.loteId)); }
          if (mov.id.indexOf('lote-') !== 0) b.delete(ref('movimentos', mov.id));
        });
      }
    };
  });
})();
