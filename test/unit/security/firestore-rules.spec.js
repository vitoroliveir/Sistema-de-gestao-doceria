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

  test('edição de funcionário não pode alterar UID, loja, papel, email ou nome', () => {
    expect(rules).toMatch(/request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['perms', 'cargo'\]\)/);
    expect(rules).toMatch(/resource\.data\.papel == 'func'/);
    expect(rules).toMatch(/permsValidas\(request\.resource\.data\.perms\)/);
  });

  test('não há regra curinga que conceda acesso geral às coleções', () => {
    expect(rules).not.toMatch(/match\s+\/\{[^}]*\*\*\}/);
  });

  test('encomendas só avançam pelas etapas previstas e preservam o estado da baixa', () => {
    expect(rules).toMatch(/function transicaoDeEncomendaValida\(\)/);
    expect(rules).toMatch(/anterior == 'pedido'.*proximo == 'em_producao'/s);
    expect(rules).toMatch(/anterior == 'pronta'.*proximo == 'entregue'/s);
    expect(rules).toMatch(/resource\.data\.baixado == true && request\.resource\.data\.baixado == true/);
    expect(rules).toMatch(/request\.resource\.data\.itens\.size\(\) > 0/);
    expect(rules).toMatch(/alterados\.hasOnly\(\['status', 'baixado', 'consumo'\]\)/);
    expect(rules).toMatch(/request\.resource\.data\.valorFinanceiro == resource\.data\.total/);
    expect(rules).toMatch(/resource\.data\.status != 'entregue'/);
  });

  test('lotes não aceitam quantidade negativa nem acima da quantidade recebida', () => {
    expect(rules).toMatch(/request\.resource\.data\.qtdAtual >= 0/);
    expect(rules).toMatch(/request\.resource\.data\.qtdAtual <= resource\.data\.get\('qtd', resource\.data\.qtdAtual\)/);
  });
});
