const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-produto-form', () => {
  const html = '<tz-produto-form insumos="insumos" ver-custos="custos" on-salvar="salvar(dados)"></tz-produto-form>';
  const OPCOES = [{ id: 'f', rotulo: 'Farinha (g)', un: 'g', custo: 0.01 }, { id: 'c', rotulo: 'Cacau (g)', un: 'g', custo: 0.05 }];
  const monta = (v = {}) => { const salvar = v.salvar || jest.fn(() => true); const t = cria(['taiste.produtos']); return { t, salvar, m: montar(t, html, Object.assign({ insumos: OPCOES, custos: true }, v, { salvar })) }; };
  const linha = (m, i, ingrediente, qtd) => { m.escolhe('.ficha-linha:nth-of-type(' + (i + 1) + ') select', ingrediente); m.digita('.ficha-linha:nth-of-type(' + (i + 1) + ') input', qtd); };

  test('nome e preço são obrigatórios', () => { const { m, salvar } = monta(); m.digita('[name=nome]', 'Brownie'); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); });
  test('envia nome, preço e rendimento (com ficha vazia) e limpa', async () => {
    const { t, m, salvar } = monta(); m.digita('[name=nome]', 'Brownie'); m.digita('[name=preco]', '30'); m.digita('[name=rend]', '6'); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ nome: 'Brownie', preco: 30, rend: 6, ficha: [] }); await settle(t); expect(m.$('[name=nome]').value).toBe('');
  });
  test('preço negativo é recusado', () => { const { m, salvar } = monta(); m.digita('[name=nome]', 'X'); m.digita('[name=preco]', '-1'); m.envia('form'); expect(salvar).not.toHaveBeenCalled(); });

  describe('ingredientes já no cadastro', () => {
    test('começa sem linhas e o botão adiciona e remove linhas', () => {
      const { m } = monta(); expect(m.$$('.ficha-linha')).toHaveLength(0);
      m.clica('.ficha-form > .s'); m.clica('.ficha-form > .s'); expect(m.$$('.ficha-linha')).toHaveLength(2);
      m.clica('.ficha-linha .danger'); expect(m.$$('.ficha-linha')).toHaveLength(1);
    });
    test('envia os ingredientes escolhidos junto com o produto', async () => {
      const { t, m, salvar } = monta(); m.digita('[name=nome]', 'Brownie'); m.digita('[name=preco]', '30');
      m.clica('.ficha-form > .s'); linha(m, 0, 'Farinha (g)', '300'); m.clica('.ficha-form > .s'); linha(m, 1, 'Cacau (g)', '200'); m.envia('form');
      expect(salvar.mock.calls[0][0].ficha).toEqual([{ insumoId: 'f', qtd: 300 }, { insumoId: 'c', qtd: 200 }]); await settle(t); expect(m.$$('.ficha-linha')).toHaveLength(0);
    });
    test('mostra o custo de cada linha e o total estimado só para quem vê custos', () => {
      const { m } = monta(); m.clica('.ficha-form > .s'); linha(m, 0, 'Farinha (g)', '300'); m.clica('.ficha-form > .s'); linha(m, 1, 'Cacau (g)', '200');
      expect(m.$$('.ficha-custo').map(e => e.textContent.trim())).toEqual(['R$ 3,00', 'R$ 10,00']); expect(m.texto()).toContain('Custo estimado da receita inteira: R$ 13,00');
      const s = monta({ custos: false }); s.m.clica('.ficha-form > .s'); linha(s.m, 0, 'Farinha (g)', '300'); expect(s.m.$('.ficha-custo')).toBeNull(); expect(s.m.texto()).not.toContain('Custo estimado');
    });
    test('sem insumos cadastrados explica e trava o botão de adicionar', () => {
      const { m } = monta({ insumos: [] }); expect(m.texto()).toContain('Cadastre ingredientes no estoque'); expect(m.$('.ficha-form > .s').disabled).toBe(true);
    });
  });
});
