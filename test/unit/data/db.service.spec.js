const { carrega, cria, settle } = require('../../helpers/injector');
carrega('core', 'auth', 'data');

describe('Db (Firestore por loja)', () => {
  let t, Db;
  beforeEach(() => { t = cria(['taiste.data']); t.get('Auth').loja = 'L1'; Db = t.get('Db'); });

  test('add grava em lojas/{loja}/{coleção} e devolve a referência', async () => {
    let ref; Db.add('insumos', { nome: 'Farinha' }).then(r => { ref = r; }); await settle(t);
    expect(t.fb.dados['lojas/L1/insumos/' + ref.id]).toEqual({ nome: 'Farinha' });
  });
  test('set faz merge sem apagar os outros campos', async () => {
    t.fb.semear('lojas/L1/insumos/i1', { nome: 'Farinha', min: 5 });
    Db.set('insumos', 'i1', { min: 9 }); await settle(t);
    expect(t.fb.dados['lojas/L1/insumos/i1']).toEqual({ nome: 'Farinha', min: 9 });
  });
  test('del remove o documento', async () => {
    t.fb.semear('lojas/L1/insumos/i1', { nome: 'x' }); Db.del('insumos', 'i1'); await settle(t);
    expect(t.fb.dados['lojas/L1/insumos/i1']).toBeUndefined();
  });
  test('watch entrega a lista com id e reage a mudanças; não vê outra loja', () => {
    t.fb.semear('lojas/L1/insumos/i1', { nome: 'A' }); t.fb.semear('lojas/L2/insumos/i9', { nome: 'Outra' });
    let lista; Db.watch('insumos', l => { lista = l; });
    expect(lista).toEqual([{ id: 'i1', nome: 'A' }]);
    t.fb.semear('lojas/L1/insumos/i2', { nome: 'B' }); expect(lista.map(x => x.id).sort()).toEqual(['i1', 'i2']);
  });
  test('batch aplica várias operações e aceita FieldValue.increment', async () => {
    t.fb.semear('lojas/L1/lotes/l1', { qtdAtual: 10 });
    const inc = t.get('Fb').FV.increment;
    Db.batch((b, ref) => { b.update(ref('lotes', 'l1'), { qtdAtual: inc(-3) }); b.set(ref('produtos', 'p1'), { nome: 'Brownie' }); });
    await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/l1'].qtdAtual).toBe(7); expect(t.fb.dados['lojas/L1/produtos/p1'].nome).toBe('Brownie');
  });
  test('batch gera id automático quando ref() é chamado sem id', async () => {
    let id; Db.batch((b, ref) => { const r = ref('lotes'); id = r.id; b.set(r, { qtd: 1 }); }); await settle(t);
    expect(t.fb.dados['lojas/L1/lotes/' + id]).toEqual({ qtd: 1 });
  });
});
