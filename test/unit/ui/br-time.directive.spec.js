const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('br-time', () => {
  const html = '<form name="f"><input name="hora" ng-model="hora" br-time required></form>';
  const monta = () => montar(cria(['taiste.ui']), html);
  test('formata quatro dígitos como HH:mm', () => {
    const m = monta(); m.digita('[name=hora]', '1430');
    expect(m.$('[name=hora]').value).toBe('14:30'); expect(m.scope.hora).toBe('14:30');
  });
  test('aceita hora válida e marca hora inválida', () => {
    const m = monta(); m.digita('[name=hora]', '08:45');
    expect(m.$('[name=hora]').classList.contains('ng-valid-br-time')).toBe(true);
    m.digita('[name=hora]', '2565');
    expect(m.$('[name=hora]').value).toBe('25:65'); expect(m.$('[name=hora]').classList.contains('ng-invalid-br-time')).toBe(true);
  });
});
