const { carrega, cria, montar } = require('../../../helpers/injector');
carrega();

describe('tz-funcionario-card', () => {
  const html = '<tz-funcionario-card funcionario="u" perms="perms" on-salvar="salvar(funcionario)" on-remover="remover()"></tz-funcionario-card>';
  const PERMS = [['estoque', 'Estoque'], ['custos', 'Ver custos e margens']];
  const u = () => ({ id: 'f1', nome: 'Bia', cargo: 'atendente', email: 'bia@t.com', perms: { estoque: true } });
  const monta = () => montar(cria(['taiste.equipe']), html, { u: u(), perms: PERMS, salvar: jest.fn(), remover: jest.fn() });

  test('mostra os dados e as permissões atuais', () => {
    const m = monta(); expect(m.texto()).toContain('Bia'); expect(m.texto()).toContain('bia@t.com'); expect(m.$$('input')[0].checked).toBe(true); expect(m.$$('input')[1].checked).toBe(false);
  });
  test('marcar uma permissão NÃO altera o objeto original até salvar', () => {
    const m = monta(); m.marca('input', true, 1); expect(m.scope.u.perms.custos).toBeUndefined(); expect(m.scope.salvar).not.toHaveBeenCalled();
  });
  test('Salvar permissões emite a cópia editada', () => {
    const m = monta(); m.marca('input', true, 1); m.clica('button.p');
    expect(m.scope.salvar.mock.calls[0][0]).toMatchObject({ id: 'f1', perms: { estoque: true, custos: true } });
  });
  test('Remover emite on-remover', () => { const m = monta(); m.clica('button.danger'); expect(m.scope.remover).toHaveBeenCalled(); });
  test('quando o banco atualiza o funcionário, a cópia é refeita', () => {
    const m = monta(); m.scope.u = Object.assign(u(), { perms: { estoque: false, custos: true } }); m.scope.$digest(); expect(m.$$('input')[0].checked).toBe(false); expect(m.$$('input')[1].checked).toBe(true);
  });
});
