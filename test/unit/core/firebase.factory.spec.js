const { carrega } = require('../../helpers/injector');
carrega('core');

describe('Fb (adaptador do SDK do Firebase)', () => {
  function sdk() {
    const apps = [];
    global.firebase = {
      apps,
      initializeApp: jest.fn((cfg, nome) => { const a = { name: nome || '[DEFAULT]', auth: () => ({ nome: 'auth-' + (nome || 'main') }) }; apps.push(a); return a; }),
      auth: () => ({ nome: 'auth-main' }),
      firestore: Object.assign(() => ({ nome: 'fs' }), { FieldValue: { increment: n => n } })
    };
    return global.firebase;
  }
  afterEach(() => { delete global.firebase; });

  test('inicializa o app uma única vez com a configuração', () => {
    const fb = sdk(); window.FIREBASE_CONFIG = { projectId: 'x' };
    const inj = angular.injector(['ng', 'taiste.core', ['$provide', $p => $p.constant('FIREBASE_CONFIG', { projectId: 'x' })]]);
    const Fb = inj.get('Fb');
    expect(fb.initializeApp).toHaveBeenCalledTimes(1);
    expect(fb.initializeApp).toHaveBeenCalledWith({ projectId: 'x' });
    expect(Fb.auth.nome).toBe('auth-main'); expect(Fb.fs.nome).toBe('fs'); expect(Fb.FV.increment(3)).toBe(3);
  });
  test('secundario() cria um 2º app só na primeira chamada', () => {
    const fb = sdk();
    const Fb = angular.injector(['ng', 'taiste.core']).get('Fb');
    Fb.secundario(); Fb.secundario();
    expect(fb.apps.filter(a => a.name === 'sec')).toHaveLength(1);
  });
});
