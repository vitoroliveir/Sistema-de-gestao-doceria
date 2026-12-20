const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-login-form', () => {
  const html = '<tz-login-form modo="modo" erro="erro" ocupado="ocupado" cadastro-aberto="aberto" on-enviar="enviar(dados)" on-alternar="alternar()"></tz-login-form>';
  const monta = (v = {}) => montar(cria(['taiste.login']), html, Object.assign({ modo: 'entrar', erro: '', ocupado: false, aberto: true, enviar: jest.fn(), alternar: jest.fn() }, v));

  test('no modo entrar pede só e-mail e senha', () => {
    const m = monta(); expect(m.$('[name=nome]')).toBeNull(); expect(m.$('[name=email]')).not.toBeNull(); expect(m.$('button').textContent).toBe('Entrar na minha conta→');
  });
  test('no modo novo pede também nome e nome da loja', () => {
    const m = monta({ modo: 'novo' }); expect(m.$('[name=nome]')).not.toBeNull(); expect(m.$('[name=loja]')).not.toBeNull(); expect(m.$('button').textContent).toBe('Criar minha loja→');
  });
  test('só envia com formulário válido e entrega os dados digitados', () => {
    const m = monta(); m.envia('form'); expect(m.scope.enviar).not.toHaveBeenCalled();
    m.digita('[name=email]', 'a@t.com'); m.digita('[name=senha]', 'segredo123'); m.envia('form');
    expect(m.scope.enviar).toHaveBeenCalledWith({ email: 'a@t.com', senha: 'segredo123' });
  });
  test('senha curta bloqueia o envio', () => {
    const m = monta(); m.digita('[name=email]', 'a@t.com'); m.digita('[name=senha]', '123'); m.envia('form'); expect(m.scope.enviar).not.toHaveBeenCalled();
  });
  test('mostra o erro e desabilita o botão ocupado', () => {
    const m = monta({ erro: 'E-mail ou senha incorretos.', ocupado: true });
    expect(m.$('.login-error').textContent).toBe('E-mail ou senha incorretos.'); expect(m.$('button').disabled).toBe(true);
  });
  test('o link alterna entre entrar e criar a loja', () => {
    const m = monta(); m.clica('a'); expect(m.scope.alternar).toHaveBeenCalled();
  });
  test('com o cadastro fechado esconde o "Criar minha loja" e orienta a pedir acesso à dona', () => {
    const m = monta({ aberto: false }); expect(m.$('.login-switch')).toBeNull(); expect(m.texto()).toContain('Peça para a dona da loja criar o seu');
  });
  test('no modo novo o link para voltar a Entrar continua visível', () => expect(monta({ modo: 'novo', aberto: false }).$('.login-switch')).not.toBeNull());
});
