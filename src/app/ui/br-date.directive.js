(function () {
  'use strict';
  // <input br-date ng-model="x">: máscara dd/mm/aaaa na tela e ISO (aaaa-mm-dd) no modelo; data inválida => undefined
  angular.module('taiste.ui').directive('brDate', function ($timeout) {
    return {
      require: 'ngModel',
      link: function (scope, el, attrs, ctrl) {
        el.on('input', function () {
          var v = el.val().replace(/\D/g, '').slice(0, 8), o = '';
          v.split('').forEach(function (ch, i) { if (i === 2 || i === 4) o += '/'; o += ch; });
          if (el.val() !== o) { el.val(o); $timeout(function () { ctrl.$setViewValue(o); }); }
        });
        ctrl.$parsers.push(function (v) {
          if (!v) return '';
          var m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(v); if (!m) return undefined;
          var d = new Date(+m[3], m[2] - 1, +m[1]);
          // recusa dia/mês que não existem (31/02) e anos absurdos (0001)
          return +m[3] >= 1900 && d.getMonth() === m[2] - 1 && d.getDate() === +m[1] ? m[3] + '-' + m[2] + '-' + m[1] : undefined;
        });
        ctrl.$formatters.push(function (v) { return v ? v.split('-').reverse().join('/') : ''; });
      }
    };
  });
})();
