const { carrega, cria, montar } = require('../../helpers/injector');
carrega();

describe('tz-etiqueta', () => {
  const m = html => montar(cria(['taiste.ui']), html);
  test('mostra o texto como pílula', () => { const x = m('<tz-etiqueta>vegano</tz-etiqueta>'); expect(x.$('.tag').textContent).toBe('vegano'); expect(x.$('.tag.warn')).toBeNull(); });
  test('tipo "alerta" destaca em vermelho', () => expect(m('<tz-etiqueta tipo="alerta">glúten</tz-etiqueta>').$('.tag.warn')).not.toBeNull());
});
