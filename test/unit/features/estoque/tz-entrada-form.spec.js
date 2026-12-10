const { carrega, cria, settle, montar } = require('../../../helpers/injector');
carrega();

describe('tz-entrada-form', () => {
  const html = '<tz-entrada-form opcoes="op" on-salvar="salvar(dados)"></tz-entrada-form>';
  const opcoes = [{ id: 'f', rotulo: 'Farinha (500 g)' }, { id: 'c', rotulo: 'Cacau (0 g)' }];
  const monta = (salvar = jest.fn(() => true)) => { const t = cria(['taiste.estoque']); return { t, m: montar(t, html, { op: opcoes, salvar }), salvar }; };
  const preenche = m => { m.escolhe('[name=insumo]', 'Farinha (500 g)'); m.digita('[name=qtd]', '500'); m.digita('[name=total]', '10'); m.digita('[name=forn]', 'Mercado'); };

  test('lista os itens no seletor', () => expect(monta().m.$$('[name=insumo] option').map(o => o.text)).toEqual(['Escolha um insumo', 'Farinha (500 g)', 'Cacau (0 g)']));
  test('com campos obrigatórios vazios o botão fica desabilitado e não envia', () => {
    const { m, salvar } = monta(); expect(m.$('button').disabled).toBe(true); m.envia('form'); expect(salvar).not.toHaveBeenCalled();
  });
  test('envia os dados preenchidos', async () => {
    const { t, m, salvar } = monta(); preenche(m); m.digita('[name=validade]', '25122026'); await settle(t); m.envia('form');
    expect(salvar).toHaveBeenCalledWith({ insumoId: 'f', qtd: 500, total: 10, forn: 'Mercado', validade: '2026-12-25' });
  });
  test('validade inválida mostra o erro e impede o envio', async () => {
    const { t, m, salvar } = monta(); preenche(m); m.digita('[name=validade]', '31022026'); await settle(t); m.envia('form');
    expect(m.texto()).toContain('Use o formato dd/mm/aaaa.'); expect(salvar).not.toHaveBeenCalled();
  });
  test('limpa o formulário depois de salvar com sucesso', async () => {
    const { t, m } = monta(); preenche(m); m.envia('form'); await settle(t);
    expect(m.$('[name=qtd]').value).toBe(''); expect(m.$('button').disabled).toBe(true);
  });
  test('mantém o que foi digitado se o container devolver false (erro)', async () => {
    const { t, m } = monta(jest.fn(() => false)); preenche(m); m.envia('form'); await settle(t); expect(m.$('[name=qtd]').value).toBe('500');
  });
});
