# 🍰 Taiste — Gestão Inteligente para Docerias

O **Taiste** é um sistema de gestão desenvolvido para facilitar a administração de docerias e pequenos negócios de confeitaria.

A plataforma centraliza as principais operações do negócio em um único lugar, permitindo controlar estoque, acompanhar encomendas, calcular custos de receitas, gerenciar finanças e organizar o acesso da equipe.

O projeto foi desenvolvido com **AngularJS 1.8 e Firebase**, utilizando uma arquitetura modular, componentes reutilizáveis e testes automatizados.

## ✨ Funcionalidades

### 📦 Gestão de estoque
- Cadastro e controle de insumos.
- Ajuste manual de cada lote em Estoque atual (quantidade em estoque, validade e valor pago).
- Gerenciamento de lotes e validades, com contagem automática do prazo ("Falta 1 ano, 2 meses e 20 dias para vencer"). A validade não é editável na aba Validades.
- Controle de consumo utilizando o método FEFO (First Expired, First Out).
- Acompanhamento de movimentações e alertas de validade.

### 🧁 Produtos e receitas
- Cadastro de produtos e receitas.
- Composição de receitas por ingredientes.
- Cálculo automático do custo de produção.
- Análise de margem de lucro.

### 📋 Gestão de encomendas
- Cadastro e acompanhamento de pedidos.
- Quadro visual de etapas para organizar a produção.
- Controle de status e prazos de entrega.
- Alertas de entregas programadas para o dia seguinte.

### 💰 Gestão financeira
- Acompanhamento de vendas finalizadas.
- Registro de compras e despesas.
- Histórico de movimentações financeiras.
- Resumos financeiros semanais, mensais e anuais.
- Indicadores do período: ticket médio, custo dos ingredientes vendidos, margem e lucro estimado, vendas por forma de pagamento, produtos que mais vendem e despesas por categoria.
- Fiado a receber e saldo dos pedidos em aberto.
- Estimativa de impostos para MEI (guia mensal e acompanhamento do teto de faturamento) e Simples Nacional (Anexos I e II), com os parâmetros de 2026 em um único arquivo (`src/app/core/impostos.service.js`).
- Exportação dos lançamentos em CSV para o contador.
- Financeiro dividido em seções (Resumo, Lançamentos, A receber, Impostos e Visão anual), com layout responsivo para celular.
- Produtos com cartão compacto (preço, rendimento, receita inteira, custo por unidade e margem) e "Saiba mais" com observação, ingredientes e o gasto de cada ingrediente na receita; o cadastro de produto já aceita os ingredientes.
- Equipe com cartões por pessoa, edição de nome, função e permissões, e guia dos acessos.
- Todas as datas aparecem e são digitadas em formato brasileiro (dd/mm/aaaa).

### 👥 Gestão de equipe
- Cadastro e gerenciamento de funcionários.
- Controle de acesso por usuário.
- Permissões individuais por funcionalidade.
- Separação de dados e acessos por loja.

### ⚙️ Configurações da conta
- Página **Configurações** (clique no avatar/nome do usuário no cabeçalho, para a dona e para todos os funcionários) para o usuário logado alterar o próprio **nome e função**.
- Troca de **senha** pela própria pessoa, confirmando a senha atual e seguindo a política de senhas (8+ caracteres, com letras e números).
- O e-mail de login aparece só para leitura; papel, loja e permissões continuam sob controle da dona (o banco recusa qualquer outro campo).

## 🛠️ Tecnologias utilizadas

| Tecnologia | Aplicação |
|---|---|
| AngularJS 1.8 | Estrutura da aplicação |
| JavaScript | Lógica de negócio |
| HTML5 e CSS3 | Interface e responsividade |
| Firebase Authentication | Autenticação de usuários |
| Cloud Firestore | Banco de dados em tempo real |
| Jest | Testes automatizados |
| jsdom | Ambiente de testes |
| Vercel | Hospedagem e publicação |

## 🏗️ Arquitetura e organização

O projeto utiliza uma arquitetura modular, organizada por responsabilidades e funcionalidades.

Principais decisões arquiteturais:

- **Separação de responsabilidades:** componentes de apresentação separados da lógica de negócio.
- **Componentização:** elementos reutilizáveis com prefixo `tz-`.
- **Camada de serviços:** centralização do acesso aos dados e das regras de negócio.
- **View Models:** transformação dos dados para consumo pelas telas.
- **Controle de dependências:** módulos organizados em camadas, evitando dependências circulares.
- **Testes automatizados:** testes unitários para componentes, serviços e regras arquiteturais.

## 🔐 Segurança e controle de acesso

A segurança é baseada na integração entre Firebase Authentication e Cloud Firestore.

- Autenticação por e-mail e senha.
- Isolamento de dados por loja.
- Controle de permissões por usuário.
- Regras de segurança aplicadas diretamente no Firestore.
- Controle de acesso a informações financeiras e custos.

As permissões são verificadas nas regras de segurança do banco de dados, não apenas na interface.

## 🚀 Como executar o projeto

### Pré-requisitos
- Node.js
- npm
- Uma conta no [Firebase](https://console.firebase.google.com/)

### 1. Clone o repositório

```bash
git clone https://github.com/SEU-USUARIO/taiste.git
cd taiste
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Configure o Firebase

No Firebase Console:

1. Crie um projeto.
2. Ative o método de autenticação **E-mail/Senha**.
3. Crie um banco no Cloud Firestore, preferencialmente na região `southamerica-east1`.
4. Crie um aplicativo Web e copie as configurações.
5. Configure o arquivo:

```text
src/config/firebase-config.js
```

6. Publique as regras de segurança disponíveis em `firestore.rules`.

### 4. Execute a aplicação

```bash
npm start
```

A aplicação estará disponível em:

```text
http://localhost:5173
```

## 🧪 Testes automatizados

O projeto possui uma suíte de testes utilizando Jest e jsdom, com Firebase simulado em memória.

```bash
# Executar os testes
npm test

# Gerar relatório de cobertura
npm run test:coverage

# Atualizar a lista de scripts
npm run index

# Conferir a pasta dist/ gerada
npm run verify

# Testes com o AngularJS em modo CSP (como na publicação)
npm run test:csp
```

Atualmente, o projeto conta com **872 testes automatizados**, incluindo testes unitários, verificações arquiteturais (inclusive o alinhamento e a responsividade dos botões, em `test/unit/architecture/botoes-layout.spec.js`) e um teste por regra de negócio (`test/unit/regras-de-negocio.spec.js`, que acompanha [docs/regras-de-negocio.md](docs/regras-de-negocio.md)).

## 🔒 Segurança

Resumo, passo a passo da primeira instalação (como abrir e fechar o cadastro de lojas), o que configurar nos consoles do Google/Firebase e os riscos conhecidos estão em [docs/seguranca.md](docs/seguranca.md). Antes de divulgar o endereço do sistema, leia a seção "O que só você consegue configurar".

## ☁️ Deploy na Vercel

O projeto é um site estático: a Vercel só executa `npm run build`, que gera a pasta `dist/` e a verifica (`tools/verificar-build.js`). O build falha com uma mensagem clara se algum arquivo, template ou script estiver faltando ou com maiúsculas/minúsculas diferentes (o Windows aceita, a Vercel não).

Configurações (já estão no `vercel.json`):

- Framework Preset: Other
- Build Command: `npm run build`
- Output Directory: `dist`

Passo a passo:

1. Suba o projeto para o GitHub (a pasta `node_modules`, `dist` e `coverage` são ignoradas pelo `.gitignore`).
2. Na Vercel, **Add New → Project**, importe o repositório e clique em **Deploy** sem mudar nada.
3. No Firebase Console, em **Authentication → Settings → Authorized domains**, adicione o domínio gerado (`seu-projeto.vercel.app`).
4. Publique as regras do Firestore (`firestore.rules`) em **Firestore → Rules → Publish** (ou `firebase deploy --only firestore:rules`). **Sem isso a entrega de pedidos e outras gravações podem ser recusadas.** Em instalação nova, o cadastro de lojas nasce fechado: veja `docs/seguranca.md` para abrir uma vez, criar a loja e fechar de novo.
5. Teste entrando com a conta da dona e entregando um pedido de teste.

Para gerar e conferir o build localmente:

```bash
npm run build
```

## 📁 Estrutura do projeto

```text
src/
├── config/
├── styles/
└── app/
    ├── core/
    ├── auth/
    ├── data/
    ├── ui/
    ├── layout/
    ├── features/
    │   ├── login/
    │   ├── inicio/
    │   ├── estoque/
    │   ├── produtos/
    │   ├── encomendas/
    │   ├── financeiro/
    │   ├── equipe/
    │   └── configuracoes/
