# Regras de negócio

Cada regra tem um código (`RN-xx`). O arquivo `test/unit/regras-de-negocio.spec.js` tem um teste com o mesmo código para cada uma delas; se uma regra mudar, o teste correspondente precisa mudar junto. As regras marcadas com **(Firestore)** também são impostas pelo banco (`firestore.rules`), não apenas pela tela.

Valores em reais são arredondados para centavos. O preço de cada produto é copiado para a encomenda no momento do pedido, então mudar o catálogo depois não altera pedidos já registrados.

## Produtos e receitas

- **RN-01** Produto precisa de nome e preço de venda maior ou igual a zero. O rendimento (unidades por receita) é de pelo menos 1; se não for informado, vale 1. A mesma validação vale ao criar e ao editar.
- **RN-02** A ficha técnica lista os insumos e as quantidades usadas em um rendimento completo. O custo da receita é a soma de `quantidade × custo médio do insumo`; o custo por unidade é esse total dividido pelo rendimento.
- **RN-51** O cartão do produto mostra, sempre, preço, rendimento, receita inteira, custo por unidade e margem (os três últimos só para quem vê custos). Observação, etiquetas (vegano e alérgenos) e ingredientes ficam atrás do botão **Saiba mais**.
- **RN-52** Em Saiba mais, cada ingrediente mostra a quantidade na receita, o custo médio atual por unidade, o **gasto na receita** (quantidade × custo) e a participação no custo total; ingrediente sem estoque aparece como "sem estoque" e não entra com custo inventado. Abaixo, a receita inteira e o custo por unidade (÷ rendimento). Custos só para quem tem a permissão `custos`.
- **RN-53** O novo produto já pode ser cadastrado com os ingredientes da receita: linha em branco é ignorada; cada ingrediente precisa existir, ter quantidade maior que zero e não pode se repetir. Se algum estiver errado, nada é gravado.
- **RN-03** O custo médio de um insumo é a média dos custos unitários dos lotes com saldo, ponderada pelo saldo de cada lote. Insumo excluído não tem custo.

## Encomendas

- **RN-04** Uma encomenda precisa de cliente, data e hora de entrega válidas, forma de pagamento permitida (Pix, cartão, dinheiro ou fiado) e pelo menos um item de um produto existente com quantidade maior que zero.
- **RN-05** O preço do produto é copiado para o item no momento do pedido. Pedidos antigos continuam editáveis mesmo que o produto tenha sido excluído ou tenha mudado de preço.
- **RN-06** O total é a soma de `quantidade × preço`, em centavos. O sinal fica entre zero e o total, **inclusive**: pagar 100% adiantado é permitido. **(Firestore)**
- **RN-07** Encomendas nunca movimentam o estoque, em nenhuma etapa. Toda entrada ou saída de insumo é registrada na área de Estoque.
- **RN-08** As etapas são Pedido, Pedido sendo feito, Pedido pronto, Pedido entregue e Cancelada. O quadro é livre: um pedido pode ir de qualquer etapa para qualquer outra (inclusive voltar). Uma etapa desconhecida é recusada.
- **RN-09** Ao entregar, a receita é lançada no financeiro uma única vez, com identificador `<pedido>-receita`, valor igual ao total do pedido e data do dia da entrega. Repetir a entrega não duplica a venda. **(Firestore)**
- **RN-10** Mover um pedido entregue para outra etapa o reabre e remove a receita dele. O pedido e a receita são gravados juntos: nunca fica um pedido entregue sem receita, nem um pedido reaberto com receita. **(Firestore)**
- **RN-11** Pedido entregue não pode ser editado nem excluído. "Excluir" um pedido apenas o move para Cancelada; nada é apagado do banco (as regras do Firestore proíbem apagar encomendas). **(Firestore)**
- **RN-12** Comentários podem ser adicionados em qualquer etapa, sem sobrescrever os comentários de outra pessoa feitos ao mesmo tempo.
- **RN-13** Depois de entregue, a data, o valor e o instante da receita no pedido não podem ser alterados; só é possível comentar ou reabrir (RN-10). **(Firestore)**

## Estoque

- **RN-14** Uma compra exige quantidade maior que zero e valor pago maior ou igual a zero. Ela cria um lote, o custo unitário (`valor ÷ quantidade`) e um movimento de entrada, tudo de uma vez.
- **RN-15** As saídas consomem os lotes por FEFO: vence primeiro, sai primeiro; lote sem validade sai por último.
- **RN-16** Uma saída exige quantidade maior que zero e um item existente.
- **RN-17** O saldo nunca fica negativo. Se a saída pedir mais do que existe, o sistema baixa o que há, registra só a quantidade que saiu e informa a falta. **(Firestore)**
- **RN-18** Editar uma saída devolve os lotes antigos e consome de novo; se não houver saldo, recusa e nada muda. Excluir uma saída devolve a quantidade aos lotes.
- **RN-19** Editar uma compra não deixa a quantidade ficar abaixo do que já saiu do lote, e a data corrigida vale também para o lote (é dela que o financeiro lê o dia da compra). Excluir uma compra só é possível se nada do lote foi consumido; ela remove lote, custo e movimento.
- **RN-20** A unidade de um insumo só pode ser trocada se ele não tiver saldo nem estiver em alguma receita.
- **RN-21** Ao excluir um insumo, os lotes dele deixam de compor saldo, custo médio, avisos de validade e compras do financeiro. Os documentos continuam no banco para rastreabilidade.
- **RN-22** Descartar um lote zera o saldo dele.
- **RN-50** Em Estoque atual, quem pode editar usa **Ajustar estoque** para corrigir cada lote com saldo: quantidade em estoque (de zero até o que foi comprado; campo em branco não vale zero), validade (`dd/mm/aaaa`) e, para quem vê custos, o valor pago no lote. O valor pago atualiza o custo unitário e a entrada de estoque correspondente, então o financeiro acompanha. É uma correção: não gera saída nem entrada, e tudo é gravado junto ou nada muda. A validade continua somente leitura na aba Validades.
- **RN-23** Funcionário sem a permissão `editar` não cadastra, edita nem exclui insumos, produtos ou lotes. **(Firestore)**

## Financeiro

- **RN-24** O resultado do período é **vendas − compras − despesas**; resultado negativo é válido e aparece como negativo.
- **RN-25** Compras entram na data da entrada no estoque, despesas têm data própria e vendas entram na data da entrega.
- **RN-26** Uma despesa precisa de descrição e valor maior que zero.
- **RN-27** Lançamentos manuais (despesas) podem ser editados e excluídos, com valor maior ou igual a zero e data válida. A receita gerada por uma encomenda não pode ser editada nem excluída manualmente; ela só muda pela etapa do pedido. **(Firestore)**
- **RN-28** O sinal da encomenda é só uma informação do pedido; esta versão não o lança no caixa antes da entrega.
- **RN-29** Quem tem apenas a permissão `encomendas` só consegue gravar, no financeiro, a receita de venda da própria entrega. Não consegue criar, alterar ou apagar compras, despesas ou saídas. **(Firestore)**

## Validades e datas

- **RN-34** Na aba Validades a data de validade é somente leitura e mostra o prazo calculado em dias corridos de calendário: "Falta 1 ano, 2 meses e 20 dias para vencer", "Vence hoje" ou "Vencido há 12 dias" (partes zeradas não aparecem). Até 14 dias é alerta (amarelo), vencido ou vencendo hoje é vermelho. Para corrigir uma validade errada, edita-se a entrada de estoque correspondente.
- **RN-35** O usuário sempre vê e digita datas como `dd/mm/aaaa` (e horas como `hh:mm`). Internamente e no banco a data é `aaaa-mm-dd`. Um teste lê todos os templates e falha se aparecer outro formato.

## Financeiro avançado

- **RN-36** Fiado: um pedido entregue com pagamento "fiado" entra nas vendas na entrega, mas fica em "A receber" até alguém marcar como recebido. Reabrir o pedido limpa o recebimento. **(Firestore)**
- **RN-37** Lucro estimado do período = vendas − custo dos ingredientes vendidos (quantidade vendida × custo por unidade da ficha técnica, no custo médio atual) − taxa de cartão estimada − despesas. É uma estimativa por competência e não substitui o resultado de caixa (RN-24). Custo, margem e lucro só aparecem para quem tem a permissão `custos`.
- **RN-38** Toda despesa tem categoria (padrão "Outros"; despesas antigas sem categoria contam como "Outros"). A categoria "Impostos (DAS)" fica fora do lucro estimado, porque o imposto é calculado à parte. No gráfico "Despesas por categoria" entra também a categoria "Ingredientes (compras de estoque)", com o valor comprado no período, e as porcentagens consideram o total das duas coisas.
- **RN-39** Impostos (estimativa, sempre com o aviso de confirmar com o contador): **MEI** paga guia fixa (5% do salário mínimo + R$ 1 de ICMS; R$ 82,05 em 2026) com vencimento no dia 20 do mês seguinte, e o faturamento do ano é comparado ao teto (R$ 81 mil em 2026, R$ 110 mil em 2027 e R$ 140 mil a partir de 2028, LC 238/2026; no ano de abertura o teto é proporcional aos meses de atividade). **Simples Nacional** (Anexos I e II) usa a alíquota efetiva `(RBT12 × alíquota − parcela a deduzir) ÷ RBT12` sobre o faturamento do mês; com menos de 12 meses de histórico o RBT12 é projetado pela média. Os parâmetros ficam em um único lugar (`src/app/core/impostos.service.js`).
- **RN-40** Só a dona escolhe o regime de imposto, a taxa da maquininha e a data de início da atividade; quem tem `financeiro` ou `custos` lê. **(Firestore)**
- **RN-41** Os lançamentos do período podem ser exportados em CSV para o contador (separador `;`, vírgula decimal, datas `dd/mm/aaaa`, despesas negativas).

## Telas: Financeiro e Equipe

- **RN-48** O Financeiro é dividido em seções, cada uma com seu endereço: Resumo (`/financeiro`), Lançamentos, A receber, Impostos e Visão anual. O período (semana ou mês) vale para Resumo e Lançamentos. Cada pessoa só vê as seções que sua permissão libera (A receber exige acesso a encomendas; Impostos exige `financeiro`); um endereço de seção sem permissão abre o Resumo.
- **RN-49** Na Equipe, a dona edita de cada funcionário o **nome, a função e as permissões** (botão Editar, com confirmação só ao salvar). E-mail e senha não são alterados por aqui, e o banco recusa qualquer outro campo. **(Firestore)**

## Configurações da conta

- **RN-54** Em **Configurações** (clique no avatar/nome do usuário, para qualquer pessoa logada) cada pessoa altera o **próprio nome e função**. O e-mail de login aparece só para leitura. O banco aceita apenas esses dois campos no próprio perfil: papel, loja, e-mail e permissões não mudam, e ninguém edita o perfil de outra pessoa por aqui. Nome é obrigatório (até 120 letras) e função tem até 60. **(Firestore)**
- **RN-55** Para **trocar a senha** a pessoa informa a senha atual (o sistema a confirma de novo no Firebase Authentication) e uma senha nova que siga a política de RN-45 e seja diferente da atual. Senha atual errada, senha fraca ou confirmação diferente não alteram nada. Nada é gravado no Firestore.
- **RN-56** A tela Configurações não exige permissão além de estar logado: abre pelo clique no avatar/nome do usuário (cabeçalho), que mostra um mini-menu com **Configurações**, para a dona e para todos os funcionários.

## Segurança

Detalhes e o passo a passo de configuração estão em [seguranca.md](seguranca.md).

- **RN-42** O cadastro de novas lojas é **fechado por padrão**: só funciona enquanto existir o documento `cadastro/aberto` no Firestore. A tela de login esconde "Criar minha loja" quando está fechado e, antes de criar qualquer conta de login, o sistema confere isso. **(Firestore)**
- **RN-43** Cada permissão grava só o seu tipo de lançamento financeiro: `estoque` grava entrada e saída; `financeiro` e `custos` gravam despesas (e editam/apagam só as manuais); `encomendas` grava apenas a receita da própria entrega. Ninguém inventa receita avulsa. **(Firestore)**
- **RN-44** O banco valida os dados: tipos, tamanhos, faixas (preço, estoque mínimo e valores nunca negativos; rendimento mínimo 1), datas `aaaa-mm-dd`, forma de pagamento e etapa permitidas. Um pedido novo nasce na etapa "pedido" e sem campos financeiros, e pedidos já entregues não voltam a etapas abertas sem limpar o financeiro. **(Firestore)**
- **RN-45** Senhas novas (dona e funcionários, inclusive na troca de senha em Configurações, RN-55) têm pelo menos 8 caracteres, com letras e números.
- **RN-46** A exportação em CSV neutraliza textos que o Excel executaria como fórmula (começados por `=`, `+`, `-` ou `@`).
- **RN-47** O sistema não carrega nenhum script de terceiros (Angular e Firebase ficam em `src/vendor`, com hash conferido no build) e publica com política de segurança de conteúdo (CSP), HSTS e demais cabeçalhos de proteção.

## Acesso e dados

- **RN-30** Cada pessoa só acessa documentos da própria loja e apenas as áreas autorizadas no perfil. A dona tem acesso a tudo. **(Firestore)**
- **RN-31** Só a dona administra a equipe. Funcionário não altera o próprio papel, loja ou permissões (só o próprio nome e função, em Configurações, RN-54). Permissões aceitam apenas as chaves conhecidas, com valores verdadeiro/falso. **(Firestore)**
- **RN-32** Se o cadastro de uma loja ou de um funcionário falhar depois de a conta de login ser criada, a conta é desfeita. Assim o e-mail não fica preso e o cadastro pode ser tentado de novo.
- **RN-33** Só quem tem a permissão `estoque` altera quantidades de lotes (encomendas não mexem em estoque, RN-07). **(Firestore)**

## Decisões que valem confirmar

Estas regras refletem o que o sistema já fazia e o que os testes anteriores garantiam. Se o negócio preferir outra coisa, é uma mudança pequena:

1. **Quadro livre (RN-08).** Um pedido pode pular etapas. A versão anterior deste documento dizia "sem pular etapas", mas o código e os testes já permitiam o contrário.
2. **Reabrir pedido entregue (RN-10).** Hoje é permitido e remove a receita. A versão anterior dizia que entregue era "final". Se preferir travar, a alternativa é bloquear a saída de "entregue" na tela e nas regras, com um fluxo de estorno à parte.
3. **Sinal no caixa (RN-28).** O sinal não entra no financeiro antes da entrega.
4. **Anexo do Simples (RN-39).** Para doceria de fabricação própria há divergência entre fontes: venda direta ao consumidor costuma ser Anexo I; venda para revenda ou empresas, Anexo II. O sistema deixa escolher e não decide pelo contador.
5. **Parâmetros de 2027.** O salário mínimo de 2027 ainda não foi decretado (previsão do orçamento: R$ 1.741). Enquanto isso o DAS usa o de 2026 e a tela avisa que é estimado; ao sair o decreto, basta acrescentar o valor em `impostos.service.js`.
