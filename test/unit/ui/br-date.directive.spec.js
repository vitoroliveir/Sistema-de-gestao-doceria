const { carrega } = require('../../helpers/injector');
carrega('ui');

describe('br-date', () => {
  const inj = angular.injector(['ng', 'taiste.ui']);
  function monta(modelo) {
    const $rootScope = inj.get('$rootScope'), $compile = inj.get('$compile'), scope = $rootScope.$new();
    scope.m = modelo; const el = $compile('<input br-date ng-model="m">')(scope); scope.$digest();
    const digita = async v => { el.val(v); el.triggerHandler('input'); await new Promise(r => setTimeout(r, 5)); scope.$digest(); };
    return { scope, el, digita };
  }
  test('recusa ano absurdo (0001) e dia inexistente', async () => {
    const { scope, digita } = monta(''); await digita('25120001'); expect(scope.m).toBeUndefined(); await digita('31022026'); expect(scope.m).toBeUndefined();
    await digita('29022028'); expect(scope.m).toBe('2028-02-29');
  });
  test('mostra o modelo ISO como dd/mm/aaaa', () => expect(monta('2026-12-25').el.val()).toBe('25/12/2026'));
  test('aplica a máscara enquanto digita', async () => {
    const { el, digita } = monta(''); await digita('2512'); expect(el.val()).toBe('25/12'); await digita('25122026'); expect(el.val()).toBe('25/12/2026');
  });
  test('guarda no modelo a data em formato ISO', async () => {
    const { scope, digita } = monta(''); await digita('25122026'); expect(scope.m).toBe('2026-12-25');
  });
  test('data inexistente deixa o modelo indefinido', async () => {
    const { scope, digita } = monta(''); await digita('31022026'); expect(scope.m).toBeUndefined();
  });
  test('campo vazio vira string vazia (válido)', async () => {
    const { scope, digita } = monta('2026-12-25'); await digita(''); expect(scope.m).toBe('');
  });
  test('ignora letras e limita a 8 dígitos', async () => {
    const { el, digita } = monta(''); await digita('2a5b12c20269999'); expect(el.val()).toBe('25/12/2026');
  });
});
