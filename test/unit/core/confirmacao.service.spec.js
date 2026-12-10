const { carrega, cria, settle } = require('../../helpers/injector');
carrega();

describe('Confirmacao', () => {
  test('exibe detalhes e resolve true somente após confirmação', async () => {
    const t = cria(['taiste.core']); const confirmacao = t.get('Confirmacao'); let resposta;
    const pendente = confirmacao.perguntar({ titulo: 'Excluir item', mensagem: 'Confirme a exclusão.', acao: 'Excluir', perigosa: true }).then(v => { resposta = v; });
    expect(confirmacao.estado).toMatchObject({ aberta: true, titulo: 'Excluir item', mensagem: 'Confirme a exclusão.', acao: 'Excluir', perigosa: true });
    confirmacao.confirmar(); await settle(t); await pendente;
    expect(resposta).toBe(true); expect(confirmacao.estado.aberta).toBe(false);
  });
  test('cancelar resolve false e uma nova confirmação encerra a anterior', async () => {
    const t = cria(['taiste.core']); const c = t.get('Confirmacao'), resolvidas = [];
    const primeira = c.perguntar({ mensagem: 'Primeira' }).then(v => resolvidas.push(v));
    const segunda = c.perguntar({ mensagem: 'Segunda' }).then(v => resolvidas.push(v));
    c.cancelar(); await settle(t); await Promise.all([primeira, segunda]);
    expect(resolvidas).toEqual([false, false]); expect(c.estado.aberta).toBe(false);
  });
});
