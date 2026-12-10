const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-encomenda-form', () => {
  const html = '<tz-encomenda-form produtos="prods" on-salvar="salvar(dados)"></tz-encomenda-form>';
  const prods = [{ id: 'b', nome: 'Brownie', preco: 5 }, { id: 'c', nome: 'Cookie', preco: 4 }];
  const monta = (salvar = jest.fn(() => true)) => { const t = cria(['taiste.encomendas']); return { t, m: montar(t, html, { prods, salvar }), salvar }; };
  const dados = async ({ t, m }) => { m.digita('[name=cliente]', 'Maria'); m.digita('[name=tel]', '(61) 9'); m.digita('[name=data]', '25122026'); await settle(t); m.digita('[name=hora]', '14:30'); m.digita('[name=sinal]', '10'); };
  const item = (m, nome, qtd) => { m.escolhe('[name=produto]', nome + ' · R$ ' + (nome === 'Brownie' ? '5,00' : '4,00')); m.digita('[name=qtdItem]', String(qtd)); m.clica('button.s:not(.danger)'); };

  test('mostra os produtos com preço e um placeholder acessível', () => expect(monta().m.$$('[name=produto] option').map(o => o.text)).toEqual(['Escolha um produto', 'Brownie · R$ 5,00', 'Cookie · R$ 4,00']));
  test('identifica campos obrigatórios e exige produto no pedido', () => {
    const { m } = monta();
    ['cliente', 'data', 'hora', 'forma'].forEach(nome => expect(m.$(`[name=${nome}]`).required).toBe(true));
    expect(m.texto()).toContain('Campos obrigatórios');
    expect(m.texto()).toContain('Adicione pelo menos um produto.');
    expect(m.$$('.required-label')).toHaveLength(5);
  });
  test('adiciona itens, mostra o total e permite remover', () => {
    const { m } = monta(); item(m, 'Brownie', 12); item(m, 'Cookie', 2); expect(m.$$('.order-edit-items input')[0].value).toBe('12'); expect(m.texto()).toContain('Total R$ 68,00');
    m.clica('li button'); expect(m.$$('.order-edit-items input')).toHaveLength(1); expect(m.texto()).toContain('Total R$ 8,00');
  });
  test('item sem produto ou com quantidade zero é ignorado', () => { const { m } = monta(); m.digita('[name=qtdItem]', '3'); m.clica('button.s:not(.danger)'); expect(m.$$('li')).toHaveLength(0); });
  test('sem itens avisa e não envia', async () => {
    const x = monta(); await dados(x); x.m.envia('form'); expect(x.salvar).not.toHaveBeenCalled(); expect(x.m.texto()).toContain('Selecione um produto e informe uma quantidade antes de salvar.');
  });
  test('envia a entrega no formato aaaa-mm-ddThh:mm e os itens', async () => {
    const x = monta(); await dados(x); item(x.m, 'Brownie', 2); x.m.envia('form');
    expect(x.salvar).toHaveBeenCalledWith({ cliente: 'Maria', tel: '(61) 9', entrega: '2026-12-25T14:30', sinal: 10, forma: 'pix', observacoes: '', comentarioInicial: '', itens: [{ prodId: 'b', qtd: 2, preco: 5, nome: 'Brownie' }] });
  });
  test('carrega uma encomenda existente para alteração sem trocar o preço salvo', () => {
    const pedido = { cliente: 'Lia', tel: '999', entrega: '2026-12-28T11:30', forma: 'pix', sinal: 2, observacoes: 'Sem açúcar', itens: [{ prodId: 'b', qtd: 2, nome: 'Brownie antigo', preco: 4 }] };
    const t = cria(['taiste.encomendas']); const m = montar(t, '<tz-encomenda-form produtos="prods" pedido="pedido" on-salvar="salvar(dados)" on-cancelar="cancelar()"></tz-encomenda-form>', { prods, pedido, salvar: jest.fn(), cancelar: jest.fn() });
    expect(m.$('[name=cliente]').value).toBe('Lia'); expect(m.$('[name=data]').value).toBe('28/12/2026');
    expect(m.texto()).toContain('8,00'); expect(m.$('[name=observacoes]').value).toBe('Sem açúcar');
  });
  test('permite alterar a quantidade de um item existente antes de salvar', () => {
    const pedido = { cliente: 'Lia', entrega: '2026-12-28T11:30', forma: 'pix', itens: [{ prodId: 'b', qtd: 2, preco: 5, nome: 'Brownie' }] };
    const t = cria(['taiste.encomendas']), salvar = jest.fn(() => true);
    const m = montar(t, '<tz-encomenda-form produtos="prods" pedido="pedido" on-salvar="salvar(dados)"></tz-encomenda-form>', { prods, pedido, salvar });
    m.digita('input[aria-label="Quantidade de Brownie"]', '5'); m.envia('form');
    expect(salvar).toHaveBeenCalledWith(expect.objectContaining({ itens: [expect.objectContaining({ prodId: 'b', qtd: 5 })] }));
  });
  test('formata hora ao digitar sem os dois-pontos', async () => {
    const x = monta(); await dados(x); item(x.m, 'Brownie', 1); x.m.digita('[name=hora]', '1430');
    expect(x.m.$('[name=hora]').value).toBe('14:30'); expect(x.m.texto()).not.toContain('Digite 4 números'); x.m.envia('form');
    expect(x.salvar.mock.calls[0][0].entrega).toBe('2026-12-25T14:30');
  });
  test('hora inválida ou data inexistente bloqueiam o envio', async () => {
    const x = monta(); await dados(x); item(x.m, 'Brownie', 1); x.m.digita('[name=hora]', '25:99'); x.m.envia('form'); expect(x.salvar).not.toHaveBeenCalled();
    x.m.digita('[name=hora]', '10:00'); x.m.digita('[name=data]', '31022026'); await settle(x.t); x.m.envia('form'); expect(x.salvar).not.toHaveBeenCalled(); expect(x.m.texto()).toContain('Data inválida');
  });
  test('limpa tudo depois de salvar; se o container recusar mantém os dados', async () => {
    const ok = monta(); await dados(ok); item(ok.m, 'Brownie', 1); ok.m.envia('form'); await settle(ok.t); expect(ok.m.$('[name=cliente]').value).toBe(''); expect(ok.m.$$('li')).toHaveLength(0);
    const nok = monta(jest.fn(() => false)); await dados(nok); item(nok.m, 'Brownie', 1); nok.m.envia('form'); await settle(nok.t); expect(nok.m.$('[name=cliente]').value).toBe('Maria');
  });
});
