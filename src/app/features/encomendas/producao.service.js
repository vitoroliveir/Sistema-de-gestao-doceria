(function () {
  'use strict';
  // Etapas da encomenda e receita financeira. O estoque nunca muda aqui: só nas saídas da página Estoque.
  angular.module('taiste.encomendas').factory('Producao', function ($q, Auth, Data, Db, Util) {
    var ETAPAS = ['pedido', 'em_producao', 'pronta', 'entregue', 'cancelada'];
    var PAGAMENTOS = ['pix', 'cartao', 'dinheiro', 'fiado'];

    function achar(id) { return Data.encomendas.filter(function (e) { return e.id === id; })[0]; }
    function rejeitar(mensagem) { return $q.reject({ message: mensagem }); }
    function entregaValida(entrega) {
      var p = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(entrega || '');
      if (!p) return false;
      var d = new Date(+p[1], +p[2] - 1, +p[3]);
      return d.getFullYear() === +p[1] && d.getMonth() === +p[2] - 1 && d.getDate() === +p[3];
    }

    // Valida e monta os dados de uma encomenda. Devolve { dados } ou { erro }.
    // atual (só na edição): itens já salvos. Eles mantêm preço e nome gravados mesmo que o produto tenha sido excluído.
    function montar(d, atual) {
      if (!d || !String(d.cliente || '').trim() || !entregaValida(d.entrega) || !Array.isArray(d.itens) || !d.itens.length) {
        return { erro: 'Informe cliente, data e hora válidas e ao menos um item.' };
      }
      if (PAGAMENTOS.indexOf(d.forma) === -1) return { erro: 'Selecione uma forma de pagamento válida.' };
      var salvos = {};
      ((atual && atual.itens) || []).forEach(function (i) { salvos[i.prodId] = i; });
      var itens = [];
      for (var n = 0; n < d.itens.length; n++) {
        var item = d.itens[n] || {};
        var produto = Data.produtos.filter(function (x) { return x.id === item.prodId; })[0] || (atual && salvos[item.prodId]);
        // Na criação vale o preço do catálogo; na edição, o preço já gravado no pedido.
        var preco = atual && item.preco != null ? +item.preco : produto && +produto.preco;
        var qtd = +item.qtd;
        if (!produto || !isFinite(qtd) || qtd <= 0 || !isFinite(preco) || preco < 0) return { erro: 'Confira os produtos e quantidades da encomenda.' };
        itens.push({ prodId: item.prodId, qtd: qtd, nome: produto.nome || '', preco: preco });
      }
      var total = Util.centavos(itens.reduce(function (a, i) { return a + i.qtd * i.preco; }, 0));
      var sinalInformado = d.sinal == null || d.sinal === '' ? 0 : +d.sinal;
      var sinal = Util.centavos(sinalInformado);
      if (!isFinite(sinalInformado) || sinalInformado < 0 || sinal > total) return { erro: 'O sinal deve estar entre zero e o total do pedido.' };
      return { dados: { cliente: String(d.cliente).trim(), tel: String(d.tel || ''), entrega: d.entrega, sinal: sinal, forma: d.forma,
        observacoes: String(d.observacoes || '').trim(), itens: itens, total: total } };
    }

    return {
      criar: function (d) {
        var r = montar(d);
        if (r.erro) return rejeitar(r.erro);
        var comentario = String(d.comentarioInicial || '').trim(), id;
        var pedido = angular.extend(r.dados, { status: 'pedido', criadoEm: Date.now(),
          comentarios: comentario ? [{ texto: comentario, criadoEm: Date.now(), autor: Auth.perfil && Auth.perfil.nome || 'Equipe' }] : [] });
        return Db.batch(function (b, ref) { var doc = ref('encomendas'); id = doc.id; b.set(doc, pedido); }).then(function () { return { id: id }; });
      },
      editar: function (id, d) {
        var atual = achar(id);
        if (!atual || atual.status === 'entregue') return rejeitar('Este pedido não pode ser alterado.');
        var r = montar(d, atual);
        return r.erro ? rejeitar(r.erro) : Db.set('encomendas', id, r.dados);
      },
      // Qualquer etapa vale (quadro livre). Entregar lança a receita; reabrir um entregue a remove.
      // Pedido e receita são gravados juntos: ou os dois mudam, ou nenhum.
      mudarStatus: function (id, status) {
        var e = achar(id);
        if (!e) return rejeitar('Encomenda não encontrada.');
        if (ETAPAS.indexOf(status) === -1) return rejeitar('Selecione uma etapa válida para a encomenda.');
        var receitaId = id + '-receita';
        if (status === 'entregue') {
          var valor = e.valorFinanceiro != null ? +e.valorFinanceiro : (typeof e.total === 'number' ? e.total : Data.totalEnc(e));
          var data = e.dataFinanceiro || Util.hoje();
          return Db.batch(function (b, ref) {
            b.set(ref('encomendas', id), { status: status, dataFinanceiro: data, finalizadoEm: e.finalizadoEm || Date.now(), valorFinanceiro: valor }, { merge: true });
            b.set(ref('movimentos', receitaId), { tipo: 'receita', descricao: 'Encomenda ' + (e.cliente || ''), valor: valor, data: data, encomendaId: id, criadoEm: Date.now() }, { merge: true });
          });
        }
        if (e.status === status) return $q.when();
        var campos = { status: status }, reabre = e.status === 'entregue';
        if (status === 'cancelada') campos.canceladaEm = Date.now();
        if (status === 'pedido' && e.status === 'cancelada') campos.canceladaEm = null;
        if (reabre) angular.extend(campos, { dataFinanceiro: null, finalizadoEm: null, valorFinanceiro: null, recebidoEm: null });
        return Db.batch(function (b, ref) {
          b.set(ref('encomendas', id), campos, { merge: true });
          if (reabre) b.delete(ref('movimentos', receitaId));
        });
      },
      // "Excluir" apenas arquiva (cancela): nada é apagado do banco. Entregue fica preservado no financeiro.
      excluir: function (id) {
        var e = achar(id);
        if (!e || e.status === 'cancelada') return $q.when();
        if (e.status === 'entregue') return rejeitar('Pedidos entregues não podem ser excluídos para preservar o histórico financeiro.');
        return Db.set('encomendas', id, { status: 'cancelada', canceladaEm: Date.now() });
      }
    };
  });
})();
