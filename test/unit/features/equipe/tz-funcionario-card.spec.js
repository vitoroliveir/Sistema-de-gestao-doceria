const { carrega, cria, montar, settle } = require('../../../helpers/injector');
carrega();

describe('tz-funcionario-card', () => {
  const html = '<tz-funcionario-card funcionario="u" perms="perms" on-salvar="salvar(funcionario)" on-remover="remover()"></tz-funcionario-card>';
  const PERMS = [['estoque', 'Estoque', 'Entradas e saídas'], ['custos', 'Ver custos e margens', 'Custo e lucro']];
  const u = () => ({ id: 'f1', nome: 'Bia', cargo: 'atendente', email: 'bia@t.com', perms: { estoque: true } });
  const monta = (extra = {}) => { const t = cria(['taiste.equipe']); return Object.assign(montar(t, html, Object.assign({ u: u(), perms: PERMS, salvar: jest.fn(), remover: jest.fn() }, extra)), { t }); };

  test('mostra avatar, nome, função, e-mail e só as áreas liberadas (sem campos de edição)', () => {
    const m = monta(); const t = m.texto();
    expect(m.$('.equipe-avatar').textContent).toBe('B'); ['Bia', 'atendente', 'bia@t.com', 'Acessos', 'Estoque'].forEach(x => expect(t).toContain(x));
    expect(m.$$('.chip').map(c => c.textContent)).toEqual(['Estoque']); expect(m.$$('input')).toHaveLength(0);
  });
  test('sem função definida e sem acessos mostra textos de apoio', () => {
    const m = monta({ u: { id: 'f2', nome: 'Caio', email: 'c@t.com', perms: {} } }); expect(m.texto()).toContain('Sem função definida'); expect(m.texto()).toContain('Nenhuma área liberada');
  });
  test('Editar abre o formulário com nome, função e permissões atuais', () => {
    const m = monta(); m.clica('.equipe-acoes button:not(.danger)');
    expect(m.$('form.equipe-edicao')).not.toBeNull(); expect(m.$$('.equipe-campos input').map(i => i.value)).toEqual(['Bia', 'atendente']);
    expect(m.$$('.perm-op input').map(i => i.checked)).toEqual([true, false]); expect(m.texto()).toContain('Entradas e saídas'); expect(m.$('.equipe-acoes')).toBeNull();
  });
  test('editar NÃO altera o objeto original até salvar; salvar emite a cópia com nome, função e permissões', async () => {
    const m = monta(); m.clica('.equipe-acoes button:not(.danger)');
    m.digita('.equipe-campos input', 'Bia Silva'); m.marca('.perm-op input', true, 1);
    expect(m.scope.u.nome).toBe('Bia'); expect(m.scope.u.perms.custos).toBeUndefined(); expect(m.scope.salvar).not.toHaveBeenCalled();
    m.envia('form.equipe-edicao'); await settle(m.t);
    expect(m.scope.salvar.mock.calls[0][0]).toMatchObject({ id: 'f1', nome: 'Bia Silva', perms: { estoque: true, custos: true } });
  });
  test('depois de salvar com sucesso o formulário fecha; se falhar, continua aberto', async () => {
    const ok = monta({ salvar: jest.fn(() => true) }); ok.clica('.equipe-acoes button:not(.danger)'); ok.envia('form.equipe-edicao'); await settle(ok.t); expect(ok.$('form.equipe-edicao')).toBeNull();
    const ruim = monta({ salvar: jest.fn(() => false) }); ruim.clica('.equipe-acoes button:not(.danger)'); ruim.envia('form.equipe-edicao'); await settle(ruim.t); expect(ruim.$('form.equipe-edicao')).not.toBeNull();
  });
  test('nome vazio não é enviado', async () => {
    const m = monta(); m.clica('.equipe-acoes button:not(.danger)'); m.digita('.equipe-campos input', '   '); m.envia('form.equipe-edicao'); await settle(m.t); expect(m.scope.salvar).not.toHaveBeenCalled();
  });
  test('Cancelar descarta as mudanças e volta ao resumo', () => {
    const m = monta(); m.clica('.equipe-acoes button:not(.danger)'); m.digita('.equipe-campos input', 'Outro'); m.clica('.equipe-form-acoes .s');
    expect(m.$('form.equipe-edicao')).toBeNull(); m.clica('.equipe-acoes button:not(.danger)'); expect(m.$('.equipe-campos input').value).toBe('Bia');
  });
  test('Remover emite on-remover', () => { const m = monta(); m.clica('button.danger'); expect(m.scope.remover).toHaveBeenCalled(); });
  test('quando o banco atualiza o funcionário, o resumo de acessos é refeito', () => {
    const m = monta(); m.scope.u = Object.assign(u(), { perms: { estoque: false, custos: true } }); m.scope.$digest(); expect(m.$$('.chip').map(c => c.textContent)).toEqual(['Ver custos e margens']);
  });
});
