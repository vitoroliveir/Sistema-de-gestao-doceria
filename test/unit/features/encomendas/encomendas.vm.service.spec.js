const { carrega, cria } = require('../../../helpers/injector');
carrega();

describe('EncomendasVm', () => {
  let Vm;
  beforeEach(() => {
    const t = cria(['taiste.encomendas']); const Auth = t.get('Auth'); Auth.loja = 'L1'; Auth.perfil = { papel: 'dono' };
    const s = (c, id, o) => t.fb.semear(`lojas/L1/${c}/${id}`, o);
    s('produtos', 'b', { nome: 'Brownie', preco: 5 }); s('produtos', 'a', { nome: 'Açaí', preco: 8 });
    s('encomendas', 'e2', { cliente: 'Zé', entrega: '2026-12-22T10:00', status: 'pedido', itens: [{ prodId: 'b', qtd: 2 }] });
    s('encomendas', 'e1', { cliente: 'Maria', tel: '(61) 99999-0000', entrega: '2026-12-20T14:30', status: 'em_producao', sinal: 10, itens: [{ prodId: 'b', qtd: 12 }, { prodId: 'x', qtd: 1 }] });
    t.get('Data').start(); t.root.$digest(); Vm = t.get('EncomendasVm');
  });
  test('linhas: ordenadas por entrega, com total, sinal e link do WhatsApp', () => {
    const l = Vm.linhas(); expect(l.map(x => x.cliente)).toEqual(['Maria', 'Zé']);
    expect(l[0]).toMatchObject({ total: 60, sinal: 10, zap: 'https://wa.me/5561999990000', tel: '(61) 99999-0000', status: 'em_producao' });
    expect(l[1]).toMatchObject({ zap: '', sinal: 0 });
  });
  test('linhas: itens com nome do produto ou aviso de produto excluído', () => expect(Vm.linhas()[0].itens).toEqual([{ qtd: 12, nome: 'Brownie' }, { qtd: 1, nome: '(produto excluído)' }]));
  test('produtos: opções ordenadas com preço', () => expect(Vm.produtos()).toEqual([{ id: 'a', nome: 'Açaí', preco: 8 }, { id: 'b', nome: 'Brownie', preco: 5 }]));
});
