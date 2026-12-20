const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-insumo-tabela', () => {
  const html = '<tz-insumo-tabela itens="itens" pode-editar="editar" ver-custos="custos" on-minimo="min(item)" on-excluir="exc(item)" on-editar="edit(item,dados)" on-ajustar-lote="ajusta(lote,dados)"></tz-insumo-tabela>';
  const itens = () => [
    { id: 'f', nome: 'Farinha', marca: 'Tio João', tipo: 'Ingrediente', un: 'g', min: 500, vegano: true, alerg: ['glúten'], saldo: 400, validade: '2026-12-10', custoMedio: 0.01, acabando: true,
      lotes: [{ id: 'l1', data: '2026-12-01', qtd: 1000, qtdAtual: 300, validade: '2026-12-10', valor: 6 }, { id: 'l2', data: '2026-12-05', qtd: 200, qtdAtual: 100, validade: '', valor: null }] },
    { id: 'o', nome: 'Ovo', marca: '', tipo: 'Ingrediente', un: 'un', min: 0, vegano: false, alerg: [], saldo: 12, validade: '', custoMedio: 1, acabando: false, lotes: [] }
  ];
  const monta = (v = {}) => montar(cria(['taiste.estoque']), html, Object.assign({ itens: itens(), editar: true, custos: true, min: jest.fn(), exc: jest.fn(), edit: jest.fn(() => true), ajusta: jest.fn(() => true) }, v));
  const clicaTexto = (m, texto, i = 0) => { [...m.$$('button')].filter(b => b.textContent.trim() === texto)[i].click(); m.scope.$digest(); };

  test('mostra os itens, etiquetas, saldo e data brasileira', () => {
    const t = monta().texto();
    ['Farinha', 'Tio João', 'glúten', 'não vegano', '400,00 g', '10/12/2026'].forEach(x => expect(t).toContain(x));
  });
  test('destaca em vermelho o item acabando', () => { const m = monta(); expect(m.$$('td.warn')).toHaveLength(1); expect(m.$$('td.warn')[0].textContent).toContain('400'); });
  test('lista vazia mostra a mensagem', () => expect(monta({ itens: [] }).texto()).toContain('Nenhum item cadastrado ainda.'));
  test('custo médio só aparece para quem pode ver custos', () => {
    expect(monta().texto()).toContain('Custo médio'); expect(monta().texto()).toContain('R$ 0,01/g');
    expect(monta({ custos: false }).texto()).not.toContain('Custo médio');
  });
  test('sem permissão de editar: campo travado e sem botão excluir', () => {
    const m = monta({ editar: false }); expect(m.$('input').disabled).toBe(true); expect(m.$$('button')).toHaveLength(0);
  });
  test('editar o mínimo e sair do campo emite on-minimo com o item', () => {
    const m = monta(); m.digita('input', '700'); m.sai('input');
    expect(m.scope.min).toHaveBeenCalledTimes(1); expect(m.scope.min.mock.calls[0][0]).toMatchObject({ id: 'f', min: 700 });
  });
  test('editar o item emite os dados cadastrais atualizados', () => {
    const m = monta(); clicaTexto(m, 'Editar'); m.digita('.edit-inline input', 'Farinha especial'); m.envia('.edit-inline');
    expect(m.scope.edit).toHaveBeenCalledWith(expect.objectContaining({ id: 'f' }), expect.objectContaining({ nome: 'Farinha especial' }));
  });
  test('mantém editar e excluir numa área de ações com respiro', () => {
    const m = monta(); expect(m.$('.stock-item-actions')).not.toBeNull(); expect(m.$$('.stock-item-actions button')).toHaveLength(6);   // Ajustar estoque, Editar e Excluir em cada um dos 2 itens
  });
  test('Excluir emite on-excluir com o item da linha', () => {
    const m = monta(); m.clica('button.danger'); expect(m.scope.exc.mock.calls[0][0].id).toBe('f');
  });

  describe('Ajustar estoque (quantidade, validade e valor de cada lote)', () => {
    const abre = (v = {}) => { const m = monta(v); clicaTexto(m, 'Ajustar estoque'); return m; };
    const campos = m => m.$$('.lotes-ajuste form')[0].querySelectorAll('input');
    const CAMPOS = '.lotes-ajuste form input', FORMS = '.lotes-ajuste form';

    test('o botão só existe para quem pode editar', () => expect(monta({ editar: false }).texto()).not.toContain('Ajustar estoque'));
    test('abre o painel com um formulário por lote, com data brasileira e os valores atuais', () => {
      const m = abre(); expect(m.$$('.lotes-ajuste form')).toHaveLength(2); expect(m.texto()).toContain('Ajustar estoque de Farinha');
      expect(m.texto()).toContain('Lote comprado em 01/12/2026'); expect(m.texto()).toContain('comprado: 1.000,00 g');
      expect([...campos(m)].map(i => i.value)).toEqual(['300', '10/12/2026', '6']);
    });
    test('o valor pago só aparece para quem vê custos e quando o custo do lote é conhecido', () => {
      expect(campos(abre()).length).toBe(3); expect(abre().$$('.lotes-ajuste form')[1].querySelectorAll('input').length).toBe(2);   // lote sem custo conhecido
      expect(campos(abre({ custos: false })).length).toBe(2);
    });
    test('salvar emite o lote e os dados corrigidos (validade em ISO)', () => {
      const m = abre(); m.digita(CAMPOS, '250', 0); m.digita(CAMPOS, '15/01/2027', 1); m.digita(CAMPOS, '7.5', 2); m.envia(FORMS, 0);
      expect(m.scope.ajusta).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }), { qtdAtual: 250, validade: '2027-01-15', valor: 7.5 });
    });
    test('data inválida vai como undefined para o serviço recusar', () => {
      const m = abre(); m.digita(CAMPOS, '31/02/2027', 1); m.envia(FORMS, 0);
      expect(m.scope.ajusta.mock.calls[0][1].validade).toBeUndefined();
    });
    test('Fechar descarta o que não foi salvo', () => {
      const m = abre(); m.digita(CAMPOS, '1', 0); clicaTexto(m, 'Fechar'); expect(m.$('.lotes-ajuste')).toBeNull();
      clicaTexto(m, 'Ajustar estoque'); expect(campos(m)[0].value).toBe('300');
    });
    test('quando o banco atualiza a lista, o que a pessoa já digitou continua no painel aberto', () => {
      const m = abre(); m.digita(CAMPOS, '123', 0);
      m.scope.itens = itens(); m.scope.$digest(); expect(campos(m)[0].value).toBe('123');
    });
    test('item sem lotes com saldo avisa', () => {
      const m = monta(); clicaTexto(m, 'Ajustar estoque', 1); expect(m.texto()).toContain('Este item não tem lotes com saldo.');
    });
    test('o painel de ajuste e o de edição do item podem ficar abertos juntos', () => {
      const m = abre(); clicaTexto(m, 'Editar'); expect(m.$('.lotes-ajuste')).not.toBeNull(); expect(m.$$('form.edit-inline').length).toBe(3);
    });
  });
});
