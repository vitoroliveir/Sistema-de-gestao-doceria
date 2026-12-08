(function () {
  'use strict';
  // Ciclo de vida da encomenda e seu efeito no estoque:
  // Reserva lotes por FEFO ao criar; cancelamento ou exclusão devolve o que foi reservado.
  angular.module('taiste.encomendas').factory('Producao', function ($q, Auth, Data, Db, Est, Fb, Util) {
    var TRANSICOES = {
      pedido: ['em_producao', 'cancelada'],
      em_producao: ['pedido', 'pronta', 'cancelada'],
      pronta: ['em_producao', 'entregue', 'cancelada'],
      cancelada: ['pedido'],
      entregue: []
    };
    function achar(id) { return Data.encomendas.filter(function (e) { return e.id === id; })[0]; }
    function rejeitar(mensagem) { return $q.reject({ message: mensagem }); }
    function validarEntrega(entrega) {
      var partes = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(entrega || '');
      if (!partes) return false;
      var data = new Date(+partes[1], +partes[2] - 1, +partes[3]);
      return data.getFullYear() === +partes[1] && data.getMonth() === +partes[2] - 1 && data.getDate() === +partes[3];
    }
    function transicaoPermitida(atual, proximo) {
      return atual === proximo || !!(TRANSICOES[atual] && TRANSICOES[atual].indexOf(proximo) !== -1);
    }
    function devolver(b, ref, e) {
      (e.consumo || []).forEach(function (c) { b.update(ref('lotes', c.loteId), { qtdAtual: Fb.FV.increment(c.qtd) }); });
    }
    return {
      // Salvar o pedido não consome ingredientes; a baixa ocorre ao iniciar a produção.
      criar: function (d) {
        if (!d || !String(d.cliente || '').trim() || !validarEntrega(d.entrega) || !Array.isArray(d.itens) || !d.itens.length) {
          return rejeitar('Informe cliente, data e hora válidas e ao menos um item.');
        }
        var pagamentos = ['pix', 'cartao', 'dinheiro', 'fiado'];
        if (pagamentos.indexOf(d.forma) === -1) return rejeitar('Selecione uma forma de pagamento válida.');
        var itens = [];
        for (var n = 0; n < d.itens.length; n++) {
          var i = d.itens[n] || {};
          var p = Data.produtos.filter(function (x) { return x.id === i.prodId; })[0];
          var qtd = +i.qtd, preco = p && +p.preco;
          if (!p || !isFinite(qtd) || qtd <= 0 || !isFinite(preco) || preco < 0) {
            return rejeitar('Confira os produtos e quantidades da encomenda.');
          }
          itens.push({ prodId: p.id, qtd: qtd, nome: p.nome || '', preco: preco });
        }
        var pedido = angular.extend({}, d, { itens: itens });
        var total = pedido.itens.reduce(function (a, i) { return a + i.qtd * i.preco; }, 0);
        var sinal = d.sinal == null || d.sinal === '' ? 0 : +d.sinal;
        if (!isFinite(total) || total < 0) return rejeitar('O total da encomenda é inválido. Confira as quantidades.');
        if (!isFinite(sinal) || sinal < 0 || sinal > total) return rejeitar('O sinal deve estar entre zero e o total do pedido.');
        var comentarioInicial = String(d.comentarioInicial || '').trim();
        var dados = {
          cliente: String(pedido.cliente).trim(), tel: String(pedido.tel || ''), entrega: pedido.entrega, sinal: sinal, forma: pedido.forma,
          observacoes: String(pedido.observacoes || '').trim(),
          itens: pedido.itens, total: total,
          status: 'pedido', baixado: false, consumo: [], comentarios: comentarioInicial ? [{ texto: comentarioInicial,
            criadoEm: Date.now(), autor: Auth.perfil && Auth.perfil.nome || 'Equipe' }] : [], criadoEm: Date.now()
        };
        var id;
        return Db.batch(function (b, ref) {
          var er = ref('encomendas'); id = er.id; b.set(er, dados);
        }).then(function () { return { id: id, falta: [] }; });
      },
      // Resolve com { falta: [nomes dos insumos sem saldo suficiente] }
      mudarStatus: function (id, status) {
        var e = achar(id); if (!e) return $q.reject({ message: 'Encomenda não encontrada.' });
        if (!transicaoPermitida(e.status, status)) return rejeitar('Etapa inválida. Siga a ordem: Pedido, Em produção, Pronto e Entregue.');
        if (e.status === status && status !== 'entregue') return $q.when({ falta: [] });
        if (status === 'em_producao' && !e.baixado) {
          var r = Est.baixa(e);
          if (r.falta.length) {
            var nomes = r.falta.map(function (i) { return Data.insumo(i).nome || 'Insumo'; });
            return rejeitar('Estoque insuficiente para iniciar a produção: ' + nomes.join(', ') + '.');
          }
          return Db.batch(function (b, ref) {
            r.cons.forEach(function (c) { b.update(ref('lotes', c.loteId), { qtdAtual: Fb.FV.increment(-c.qtd) }); });
            b.update(ref('encomendas', id), { status: status, baixado: true, consumo: r.cons });
          }).then(function () { return { falta: [] }; });
        }
        if ((status === 'cancelada' || status === 'pedido') && e.baixado) {
          return Db.batch(function (b, ref) {
            devolver(b, ref, e);
            b.update(ref('encomendas', id), { status: status, baixado: false, consumo: [] });
          }).then(function () { return { falta: [] }; });
        }
        if (status === 'entregue') {
          if (e.status !== 'entregue' && !e.baixado) return rejeitar('Inicie a produção e registre a baixa do estoque antes de entregar.');
          var data = e.dataFinanceiro || Util.hoje();
          var valor = e.valorFinanceiro != null ? +e.valorFinanceiro : Data.totalEnc(e);
          return Db.set('encomendas', id, { status: status, dataFinanceiro: data, finalizadoEm: e.finalizadoEm || Date.now(), valorFinanceiro: valor }).then(function () {
            return Db.set('movimentos', id + '-receita', { tipo: 'receita', descricao: 'Encomenda ' + (e.cliente || ''), valor: valor, data: data, encomendaId: id, criadoEm: Date.now() })
              .then(function () { return { falta: [] }; }).catch(function (erro) {
                console.warn('O pedido foi entregue, mas o lançamento financeiro não foi salvo.', erro);
                return { falta: [], financeiroPendente: true };
              });
          });
        }
        if (e.status === 'entregue' && status !== 'entregue') {
          return Db.set('encomendas', id, { status: status, dataFinanceiro: null, finalizadoEm: null, valorFinanceiro: null }).then(function () {
            return apagarReceita(id).then(function (pendente) { return { falta: [], financeiroPendente: pendente }; });
          });
        }
        return Db.set('encomendas', id, { status: status }).then(function () { return { falta: [] }; });
      },
      excluir: function (id) {
        var e = achar(id); if (!e) return $q.when();
        if (e.status === 'entregue') return rejeitar('Pedidos entregues não podem ser excluídos para preservar o histórico financeiro.');
        return Db.batch(function (b, ref) { if (e.baixado) devolver(b, ref, e); b.delete(ref('encomendas', id)); });
      }
    };
  });
})();
