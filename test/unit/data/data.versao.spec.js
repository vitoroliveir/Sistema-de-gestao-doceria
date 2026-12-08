const { carrega, cria } = require('../../helpers/injector');
carrega();

describe('Data.versao (detecção barata de mudança)', () => {
  const novo = () => { const t = cria(['taiste.data']); const A = t.get('Auth'); A.loja = 'L1'; A.perfil = { papel: 'dono' }; return t; };
  test('sobe a cada atualização vinda do banco', () => {
    const t = novo(), Data = t.get('Data'); Data.start(); t.root.$digest(); const v0 = Data.versao;
    t.fb.semear('lojas/L1/insumos/i1', { nome: 'A' }); t.root.$digest(); expect(Data.versao).toBeGreaterThan(v0);
  });
  test('sobe também ao limpar (logout)', () => {
    const t = novo(), Data = t.get('Data'); const v = Data.versao; Data.clear(); expect(Data.versao).toBe(v + 1);
  });
});
