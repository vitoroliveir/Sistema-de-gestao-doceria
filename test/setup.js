// Carrega o AngularJS no jsdom antes de cada arquivo de teste.
require('angular');
require('angular-route');
require('angular-i18n/angular-locale_pt-br'); // R$ 1.234,50 como no navegador
window.TAISTE_NO_AUTOSTART = true; // app.bootstrap.js só inicia o app quando o navegador carrega a página
