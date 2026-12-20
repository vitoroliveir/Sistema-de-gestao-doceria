// Carrega o AngularJS no jsdom antes de cada arquivo de teste.
// TZ_CSP=1 (npm run test:csp): o AngularJS roda como na publicação, com ng-csp (interpretador de expressões, sem new Function),
// para pegar template que só quebraria em produção por causa da política de segurança do navegador.
if (process.env.TZ_CSP) document.documentElement.setAttribute('ng-csp', '');
require('angular');
require('angular-route');
require('angular-i18n/angular-locale_pt-br'); // R$ 1.234,50 como no navegador
window.TAISTE_NO_AUTOSTART = true; // app.bootstrap.js só inicia o app quando o navegador carrega a página
