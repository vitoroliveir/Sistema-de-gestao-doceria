(function () {
  'use strict';
  // Utilidades compartilhadas: mensagens de erro, números e TODAS as regras de data do sistema.
  //
  // Convenção de datas (vale para o projeto inteiro):
  //   - Dentro do sistema e no banco: ISO "aaaa-mm-dd" (ordena como texto e é fácil de comparar).
  //   - Na tela: sempre brasileiro "dd/mm/aaaa" (filtros dataBr/dataHoraBr e a diretiva br-date).
  angular.module('taiste.core').factory('Util', function ($filter) {
    var ERROS = {
      'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.',
      'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/email-already-in-use': 'Este e-mail já está em uso.',
      'auth/weak-password': 'A senha precisa de ao menos 6 caracteres.', 'permission-denied': 'Você não tem permissão para isso.',
      'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.', 'auth/requires-recent-login': 'Por segurança, saia e entre de novo no sistema antes de fazer esta alteração.'
    };

    // Date -> "aaaa-mm-dd" na hora local do aparelho (não em UTC, para não virar o dia às 21h no Brasil).
    function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function hoje() { return iso(new Date()); }

    // "aaaa-mm-dd" (ou "aaaa-mm-ddThh:mm", ou milissegundos) -> { a, m, d }; null se não for uma data.
    function partes(v) {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof v === 'number' ? iso(new Date(v)) : String(v || ''));
      return m ? { a: +m[1], m: +m[2], d: +m[3] } : null;
    }

    // ---------- Formato brasileiro ----------
    function dataBr(v) { var p = partes(v); return p ? ('0' + p.d).slice(-2) + '/' + ('0' + p.m).slice(-2) + '/' + p.a : '—'; }
    function dataHoraBr(v) {
      var hora = /T(\d{2}:\d{2})/.exec(String(v || ''));
      return dataBr(v) === '—' ? '—' : dataBr(v) + (hora ? ' ' + hora[1] : '');
    }

    // ---------- Prazo de validade ----------
    // Dias corridos entre duas datas (b - a). Usa UTC só para a conta, evitando erro de horário de verão.
    function diasEntre(a, b) { return Math.round((Date.UTC(b.a, b.m - 1, b.d) - Date.UTC(a.a, a.m - 1, a.d)) / 864e5); }

    // Quanto tempo vai de "de" até "ate" (de <= ate), em meses de calendário + dias que sobram.
    // Ex.: 13/12/2026 → 03/03/2028 = 1 ano, 2 meses e 19 dias.
    function intervalo(de, ate) {
      var meses = (ate.a - de.a) * 12 + (ate.m - de.m);
      if (ate.d < de.d) meses--;                          // ainda não completou o último mês
      // "âncora" = data de partida avançada pelos meses completos. Se o mês de destino é mais curto
      // (31/01 + 1 mês), o dia é limitado ao último dia dele (28/02).
      var total = de.m - 1 + meses, ano = de.a + Math.floor(total / 12), mes = total % 12;
      var ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
      var ancora = { a: ano, m: mes + 1, d: Math.min(de.d, ultimoDia) };
      return { anos: Math.floor(meses / 12), meses: meses % 12, dias: diasEntre(ancora, ate) };
    }

    // { anos:1, meses:2, dias:20 } -> "1 ano, 2 meses e 20 dias" (partes zeradas não aparecem)
    function extenso(t) {
      var itens = [];
      if (t.anos) itens.push(t.anos + (t.anos === 1 ? ' ano' : ' anos'));
      if (t.meses) itens.push(t.meses + (t.meses === 1 ? ' mês' : ' meses'));
      if (t.dias) itens.push(t.dias + (t.dias === 1 ? ' dia' : ' dias'));
      return itens.length > 1 ? itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1] : itens[0];
    }

    // Situação de uma validade em relação a hoje.
    //   estado: 'ok' (mais de 14 dias) | 'alerta' (até 14 dias) | 'hoje' | 'vencido' | 'sem' (sem validade)
    function tempoAte(validade, referencia) {
      var alvo = partes(validade), ref = partes(referencia || hoje());
      if (!alvo || !ref) return { dias: null, texto: '—', estado: 'sem' };
      var dias = diasEntre(ref, alvo);
      if (dias === 0) return { dias: 0, texto: 'Vence hoje', estado: 'hoje' };
      if (dias < 0) return { dias: dias, texto: 'Vencido há ' + extenso(intervalo(alvo, ref)), estado: 'vencido' };
      return { dias: dias, texto: 'Falta ' + extenso(intervalo(ref, alvo)) + ' para vencer', estado: dias <= 14 ? 'alerta' : 'ok' };
    }

    // Política de senha para contas NOVAS (dona e funcionários): 8+ caracteres, com letra e número.
    // Devolve a mensagem de erro, ou '' se a senha serve. (Quem já tem conta continua entrando com a senha que tem.)
    function erroDeSenha(senha) {
      senha = String(senha || '');
      return senha.length >= 8 && /[A-Za-z]/.test(senha) && /\d/.test(senha) ? '' : 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';
    }

    return {
      iso: iso,
      erroDeSenha: erroDeSenha,
      hoje: hoje,
      daquiADias: function (n) { return iso(new Date(Date.now() + n * 864e5)); },
      dataBr: dataBr,
      dataHoraBr: dataHoraBr,
      tempoAte: tempoAte,
      diasEntre: function (a, b) { var pa = partes(a), pb = partes(b); return pa && pb ? diasEntre(pa, pb) : null; },
      // Arredonda para centavos (19,9 × 3 vira 59,70 e não 59,699999…), evitando recusar um sinal igual ao total.
      centavos: function (n) {
        n = +n; if (!isFinite(n)) return 0;
        var r = Number(Math.round(n + 'e2') + 'e-2');
        return isNaN(r) ? Math.round(n * 100) / 100 : r;
      },
      numero: function (n) { return $filter('number')(+n || 0, 2); },
      msgErro: function (e) { return (e && ERROS[e.code]) || (e && e.message) || 'Erro inesperado.'; }
    };
  });
})();
