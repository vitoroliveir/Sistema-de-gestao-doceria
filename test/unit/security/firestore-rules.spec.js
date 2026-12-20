const fs = require('fs');
const path = require('path');

const rules = fs.readFileSync(path.join(__dirname, '../../../firestore.rules'), 'utf8');

describe('regras de segurança do Firestore (verificações estáticas)', () => {
  test('permissões de perfil aceitam apenas chaves conhecidas e valores booleanos', () => {
    expect(rules).toMatch(/function permsValidas\(p\)/);
    expect(rules).toMatch(/p\.keys\(\)\.hasOnly\(\['estoque', 'produtos', 'encomendas', 'financeiro', 'custos', 'editar'\]\)/);
    ['estoque', 'produtos', 'encomendas', 'financeiro', 'custos', 'editar'].forEach(k => {
      expect(rules).toContain(`p.${k} is bool`);
    });
  });

  test('edição de funcionário só altera nome, função e permissões (nunca UID, loja, papel ou e-mail)', () => {
    expect(rules).toMatch(/request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['perms', 'cargo', 'nome'\]\)/);
    expect(rules).toMatch(/resource\.data\.papel == 'func'/);
    expect(rules).toMatch(/permsValidas\(request\.resource\.data\.perms\)/);
  });

  test('não há regra curinga que conceda acesso geral às coleções', () => {
    expect(rules).not.toMatch(/match\s+\/\{[^}]*\*\*\}/);
  });

  test('encomendas podem mudar para qualquer etapa válida sem alterar o estoque', () => {
    expect(rules).toMatch(/function statusDeEncomendaValido\(\)/);
    expect(rules).toMatch(/\['pedido', 'em_producao', 'pronta', 'entregue', 'cancelada'\]/);
    expect(rules).not.toContain('transicaoDeEncomendaValida');
    expect(rules).toMatch(/d\.itens is list && d\.itens\.size\(\) > 0/);
    expect(rules).toMatch(/let detalhes = \['cliente', 'tel', 'entrega', 'sinal', 'forma', 'observacoes', 'itens', 'total'\]/);
    expect(rules).toMatch(/alterados\.hasOnly\(detalhes\)/);
    expect(rules).not.toContain('estoqueDaEncomendaConsistente');
    expect(rules).toMatch(/request\.resource\.data\.valorFinanceiro == resource\.data\.total/);
    expect(rules).toMatch(/allow delete: if false/);
    expect(rules).toMatch(/proximo == 'cancelada'.*request\.resource\.data\.canceladaEm is number/s);
  });

  test('lotes não aceitam quantidade negativa nem acima da quantidade recebida', () => {
    expect(rules).toMatch(/request\.resource\.data\.qtdAtual >= 0/);
    expect(rules).toMatch(/request\.resource\.data\.qtdAtual <= request\.resource\.data\.get\('qtd', resource\.data\.get\('qtd', request\.resource\.data\.qtdAtual\)\)/);
  });
  test('estoque permite editar e excluir registros históricos apenas com permissão de edição', () => {
    expect(rules).toMatch(/allow delete: if daLoja\(l\) && pode\('estoque'\) && pode\('editar'\)/);
    expect(rules).toMatch(/pode\('custos'\) \|\| \(pode\('estoque'\) && pode\('editar'\)\)/);
  });
  test('financeiro pode editar e excluir lançamentos manuais sem alterar vendas de encomenda', () => {
    expect(rules).toMatch(/function edicaoFinanceiraValida\(\)/);
    expect(rules).toMatch(/function exclusaoFinanceiraValida\(\)/);
    expect(rules).toMatch(/!\('encomendaId' in resource\.data\)/);
    expect(rules).toMatch(/pode\('financeiro'\)/);
  });
});
