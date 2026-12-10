(function () {
  'use strict';
  // O fluxo da encomenda controla etapas e receita financeira. Estoque só muda em saídas manuais.
  angular.module('taiste.encomendas').factory('Producao', function ($q, Auth, Data, Db, Util) {
    var STATUS_VALIDOS = ['pedido', 'em_producao', 'pronta', 'entregue', 'cancelada'];
    function achar(id) { return Data.encomendas.filter(function (e) { return e.id === id; })[0]; }
    function rejeitar(mensagem) { return $q.reject({ message: mensagem }); }
    function validarEntrega(entrega) {
      var partes = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(entrega || '');
      if (!partes) return false;
      var data = new Date(+partes[1], +partes[2] - 1, +partes[3]);
      return data.getFullYear() === +partes[1] && data.getMonth() === +partes[2] - 1 && data.getDate() === +partes[3];
    }
    function apagarReceita(id) {
      return Db.del('movimentos', id + '-receita').then(function () { return false; }).catch(function (erro) {
        console.warn('Não foi possível remover a receita da encomenda.', erro);
        return true;
      });
    }
    return {
      // Salvar e movimentar encomendas nunca altera o estoque; use a página Saídas.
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
          status: 'pedido', comentarios: comentarioInicial ? [{ texto: comentarioInicial,
            criadoEm: Date.now(), autor: Auth.perfil && Auth.perfil.nome || 'Equipe' }] : [], criadoEm: Date.now()
        };
        var id;
        return Db.batch(function (b, ref) {
          var er = ref('encomendas'); id = er.id; b.set(er, dados);
        }).then(function () { return { id: id, falta: [] }; });
      },
      editar: function (id, d) {
        var pedidoAtual = achar(id);
        if (!pedidoAtual || pedidoAtual.status === 'entregue') return rejeitar('Este pedido não pode ser alterado.');
        if (!d || !String(d.cliente || '').trim() || !validarEntrega(d.entrega) || !Array.isArray(d.itens) || !d.itens.length) return rejeitar('Informe cliente, data e hora válidas e ao menos um item.');
        if (['pix', 'cartao', 'dinheiro', 'fiado'].indexOf(d.forma) === -1) return rejeitar('Selecione uma forma de pagamento válida.');
        var itens = [];
        for (var n = 0; n < d.itens.length; n++) {
          var item = d.itens[n] || {}, produto = Data.produtos.filter(function (p) { return p.id === item.prodId; })[0];
          var qtd = +item.qtd, preco = item.preco == null ? produto && +produto.preco : +item.preco;
          if (!produto || !isFinite(qtd) || qtd <= 0 || !isFinite(preco) || preco < 0) return rejeitar('Confira os produtos e quantidades da encomenda.');
          itens.push({ prodId: produto.id, qtd: qtd, nome: produto.nome || '', preco: preco });
        }
        var total = itens.reduce(function (a, i) { return a + i.qtd * i.preco; }, 0), sinal = d.sinal == null || d.sinal === '' ? 0 : +d.sinal;
        if (!isFinite(sinal) || sinal < 0 || sinal > total) return rejeitar('O sinal deve estar entre zero e o total do pedido.');
        return Db.set('encomendas', id, { cliente: String(d.cliente).trim(), tel: String(d.tel || ''), entrega: d.entrega, sinal: sinal, forma: d.forma,
          observacoes: String(d.observacoes || '').trim(), itens: itens, total: total });
      },
      // Resolve com { falta: [nomes dos insumos sem saldo suficiente] }
      mudarStatus: function (id, status) {
        var e = achar(id); if (!e) return $q.reject({ message: 'Encomenda não encontrada.' });
        if (STATUS_VALIDOS.indexOf(status) === -1) return rejeitar('Selecione uma etapa válida para a encomenda.');
        if (e.status === status && status !== 'entregue') return $q.when({ falta: [] });
        var atualizacaoStatus = { status: status };
        if (status === 'cancelada') atualizacaoStatus.canceladaEm = Date.now();
        if (status === 'pedido' && e.status === 'cancelada') atualizacaoStatus.canceladaEm = null;
        if (status === 'entregue') {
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
          atualizacaoStatus.dataFinanceiro = null; atualizacaoStatus.finalizadoEm = null; atualizacaoStatus.valorFinanceiro = null;
          return Db.set('encomendas', id, atualizacaoStatus).then(function () {
            return apagarReceita(id).then(function (pendente) { return { falta: [], financeiroPendente: pendente }; });
          });
        }
        return Db.set('encomendas', id, atualizacaoStatus).then(function () { return { falta: [] }; });
      },
      excluir: function (id) {
        var e = achar(id); if (!e) return $q.when();
        if (e.status === 'entregue') return rejeitar('Pedidos entregues não podem ser excluídos para preservar o histórico financeiro.');
        if (e.status === 'cancelada') return $q.when({ falta: [] });
        return Db.set('encomendas', id, { status: 'cancelada', canceladaEm: Date.now() });
      }
    };
  });
})();
