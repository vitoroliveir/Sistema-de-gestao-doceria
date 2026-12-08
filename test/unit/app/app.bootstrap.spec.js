const { carrega } = require('../../helpers/injector');
carrega();

describe('TaisteBoot (inicialização com mensagens de erro claras)', () => {
  const valida = { apiKey: 'AIzaSyAbc', authDomain: 'taiste.firebaseapp.com', projectId: 'taiste', appId: '1:123:web:abc' };
  let angularReal, bootstrap;
  const corpo = () => document.body.textContent.replace(/\s+/g, ' ');
  beforeEach(() => {
    document.body.innerHTML = '<tz-app></tz-app>'; angularReal = window.angular; window.firebase = {}; window.FIREBASE_CONFIG = Object.assign({}, valida);
    bootstrap = jest.spyOn(angularReal, 'bootstrap').mockImplementation(() => {});
  });
  afterEach(() => { bootstrap.mockRestore(); window.angular = angularReal; delete window.firebase; delete window.FIREBASE_CONFIG; });

  describe('problemas()', () => {
    test('configuração válida não tem problemas', () => expect(window.TaisteBoot.problemas(valida)).toEqual([]));
    test('sem a variável explica o formato esperado do arquivo', () => {
      expect(window.TaisteBoot.problemas(undefined)[0]).toContain('window.FIREBASE_CONFIG = {'); expect(window.TaisteBoot.problemas('texto')).toHaveLength(1);
    });
    test('aponta cada campo que falta', () => expect(window.TaisteBoot.problemas({ apiKey: 'x' })).toEqual(['Falta o campo "authDomain".', 'Falta o campo "projectId".', 'Falta o campo "appId".']));
    test('detecta os valores de exemplo que vêm no arquivo', () => {
      const p = window.TaisteBoot.problemas({ apiKey: 'COLE_AQUI', authDomain: 'SEU-PROJETO.firebaseapp.com', projectId: 'SEU-PROJETO', appId: '1:000000000000:web:0000000000000000' });
      expect(p).toHaveLength(4); p.forEach(t => expect(t).toContain('valor de exemplo'));
    });
  });

  describe('iniciar()', () => {
    test('com tudo certo, liga o AngularJS no documento com o módulo "taiste"', () => {
      window.TaisteBoot.iniciar(); expect(bootstrap).toHaveBeenCalledWith(document.documentElement, ['taiste']); expect(document.querySelector('tz-app')).not.toBeNull();
    });
    test('sem configuração: mostra a tela de ajuda com os passos e NÃO liga o app', () => {
      delete window.FIREBASE_CONFIG; window.TaisteBoot.iniciar();
      expect(bootstrap).not.toHaveBeenCalled(); expect(corpo()).toContain('Falta configurar o Firebase'); expect(corpo()).toContain('window.FIREBASE_CONFIG = {'); expect(corpo()).toContain('Como resolver'); expect(document.querySelector('[role=alert]')).not.toBeNull(); expect(document.querySelector('tz-app')).toBeNull();
    });
    test('com valores de exemplo: mostra quais campos ainda precisam ser trocados', () => {
      window.FIREBASE_CONFIG = { apiKey: 'COLE_AQUI', authDomain: 'a.firebaseapp.com', projectId: 'p', appId: '1:2:web:3' }; window.TaisteBoot.iniciar();
      expect(corpo()).toContain('O campo "apiKey" ainda está com o valor de exemplo'); expect(bootstrap).not.toHaveBeenCalled();
    });
    test('Firebase não carregou: explica (internet/bloqueador) em vez de página branca', () => {
      delete window.firebase; window.TaisteBoot.iniciar(); expect(corpo()).toContain('Não foi possível carregar o Firebase'); expect(bootstrap).not.toHaveBeenCalled();
    });
    test('AngularJS não carregou: explica o problema', () => {
      const ang = window.angular; delete window.angular; window.TaisteBoot.iniciar(); window.angular = ang; expect(corpo()).toContain('Não foi possível carregar o AngularJS');
    });
    test('erro durante a inicialização aparece na tela com a mensagem', () => {
      bootstrap.mockImplementation(() => { throw new Error('boom'); }); window.TaisteBoot.iniciar();
      expect(corpo()).toContain('Erro ao iniciar o aplicativo'); expect(corpo()).toContain('boom');
    });
    test('mensagens de erro não interpretam HTML (sem injeção)', () => {
      bootstrap.mockImplementation(() => { throw new Error('<img src=x onerror=alert(1)>'); }); window.TaisteBoot.iniciar();
      expect(document.querySelector('img')).toBeNull(); expect(corpo()).toContain('<img src=x');
    });
  });
});
