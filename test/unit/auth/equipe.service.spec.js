const { carrega, cria, settle } = require('../../helpers/injector');
carrega('core', 'auth');

describe('Equipe (serviço)', () => {
  let t, Equipe;
  beforeEach(() => {
    t = cria(['taiste.auth']); t.get('Auth').loja = 'L1'; Equipe = t.get('Equipe');
    t.fb.perfil('d', { nome: 'Dona', lojaId: 'L1', papel: 'dono' });
    t.fb.perfil('f1', { nome: 'Bia', lojaId: 'L1', papel: 'func', perms: { estoque: true } });
    t.fb.perfil('f2', { nome: 'Cris', lojaId: 'L1', papel: 'func', perms: {} });
    t.fb.perfil('x', { nome: 'Outra loja', lojaId: 'L2', papel: 'func', perms: {} });
  });
  test('observar lista só funcionários da própria loja', () => {
    let lista; Equipe.observar(l => { lista = l; });
    expect(lista.map(u => u.nome).sort()).toEqual(['Bia', 'Cris']);
  });
  test('atualizar altera permissões', async () => {
    Equipe.atualizar('f2', { perms: { custos: true } }); await settle(t);
    expect(t.fb.dados['usuarios/f2'].perms).toEqual({ custos: true });
  });
  test('remover apaga o perfil (o funcionário perde o acesso)', async () => {
    Equipe.remover('f1'); await settle(t); expect(t.fb.dados['usuarios/f1']).toBeUndefined();
  });
  test('observar devolve a função de cancelar a assinatura', () => {
    let chamadas = 0; const parar = Equipe.observar(() => { chamadas++; }); const n = chamadas;
    parar(); t.fb.semear('usuarios/f3', { nome: 'Nova', lojaId: 'L1', papel: 'func', perms: {} });
    expect(chamadas).toBe(n);
  });
});
