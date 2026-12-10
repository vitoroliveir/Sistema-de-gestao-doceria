# Regras de negócio

Este documento descreve as regras aplicadas pelos formulários, serviços e regras do Firestore. Valores monetários são calculados com base no preço salvo na encomenda, para que uma alteração posterior do catálogo não mude pedidos já registrados.

## Produtos e receitas

- O preço de venda não pode ser negativo; o rendimento da receita é de pelo menos uma unidade (quando não informado, o sistema considera rendimento 1).
- A ficha técnica relaciona cada produto aos insumos e quantidades usados em um rendimento completo.
- O custo da receita inteira é a soma de `quantidade do insumo × custo médio do insumo`; o custo por unidade é o custo total dividido pelo rendimento.

## Encomendas e produção

- Uma encomenda precisa de cliente, data e hora válidas, forma de pagamento permitida e pelo menos um produto existente com quantidade positiva.
- O sistema usa o preço vigente do produto ao criar a encomenda e guarda essa cópia no pedido. O sinal precisa estar entre zero e o total.
- Encomendas não movimentam o estoque em nenhuma etapa. Toda entrada ou saída de insumo deve ser registrada na área de Estoque; as saídas consomem lotes por FEFO (vence primeiro, sai primeiro).
- A produção só começa se houver quantidade suficiente de todos os insumos. Se faltar algo, a etapa e todos os lotes permanecem inalterados.
- O fluxo normal é **Pedido → Em produção → Pronto → Entregue**. Não se pode pular etapas. É possível cancelar antes da entrega; cancelar ou voltar de produção para pedido devolve os mesmos lotes consumidos. Um pedido cancelado pode ser reaberto em Pedido.
- Um pedido entregue é final e não pode ser reaberto nem excluído pela tela, preservando o histórico financeiro. Correções de entrega exigem um fluxo explícito de estorno, que o sistema ainda não oferece.
- A receita é registrada no financeiro uma vez quando o pedido é entregue. Repetir a atualização da etapa usa o mesmo identificador de lançamento, sem duplicar a venda.

## Estoque e financeiro

- Uma entrada de compra cria um lote, seu custo unitário e um movimento de entrada. Quantidade precisa ser positiva; o valor pago não pode ser negativo.
- Ao excluir um ingrediente, lotes órfãos deixam de compor saldo, custo médio, avisos de validade e compras do financeiro. Os documentos de origem permanecem no Firestore para rastreabilidade; receitas que ainda referenciem o ingrediente excluído precisam ser ajustadas antes de iniciar nova produção.
- Saídas manuais usam primeiro os lotes mais próximos do vencimento e registram a receita, quando selecionada, e a observação. A quantidade do estoque nunca pode ficar negativa; quando a solicitação superar o saldo, o sistema registra o disponível e informa a falta.
- Compras são reconhecidas no financeiro na data da entrada. Despesas são registradas separadamente. Vendas de encomendas são reconhecidas na entrega.
- O resultado do período é **vendas − compras − despesas**; resultados negativos são válidos e devem aparecer como negativos.
- O sinal da encomenda é guardado como informação do pedido; esta versão não lança o sinal separadamente no caixa antes da entrega.

## Acesso e dados

- Cada funcionário só acessa documentos da própria loja e apenas as áreas autorizadas no perfil.
- Só a dona administra a equipe e suas permissões. Funcionários não podem alterar o próprio papel, loja ou permissões.
- O Firestore valida etapas da encomenda, campos de permissão e limites básicos dos lotes, além das validações no navegador.
