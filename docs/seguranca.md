# Segurança do sistema

Este documento explica o que o sistema já faz para se proteger, o que **só você consegue configurar** nos consoles do Google/Firebase (o código não consegue) e quais riscos ainda existem.

## Como o sistema se protege

1. **Regras do Firestore (`firestore.rules`)** são a defesa principal: quem não passa por elas, não lê nem grava. Cada loja só enxerga os próprios dados; cada permissão só grava o que lhe cabe; os dados são validados no próprio banco (tipos, tamanhos, valores negativos, datas, forma de pagamento, etapas do pedido). As regras são testadas de duas formas: um avaliador de regras em JavaScript (`test/helpers/rules-engine.js`) executa **o arquivo real** contra (a) tudo o que as telas gravam de verdade e (b) mais de 170 casos de ataque, abuso e uso legítimo (`test/unit/security/`).
2. **Cadastro de lojas fechado por padrão.** Sem o documento `cadastro/aberto`, ninguém consegue criar uma loja, mesmo sabendo o endereço do sistema.
3. **Cabeçalhos HTTP** (`vercel.json` e `firebase.json`): política de segurança de conteúdo (CSP) sem `eval` nem scripts inline e sem scripts de terceiros, HTTPS forçado, proteção contra clickjacking e sniffing de tipo de arquivo.
4. **Sem scripts de terceiros.** AngularJS e o SDK do Firebase ficam em `src/vendor`, com hash SHA-256 conferido nos testes e no `npm run build`.
5. **Senhas novas** com 8+ caracteres, letras e números; contas de login que falham no cadastro são desfeitas.
6. **Exportação CSV** protegida contra injeção de fórmula do Excel.
7. O código não usa nenhum dos pontos clássicos de XSS (`innerHTML`, `eval`, `$sce`, `ng-bind-html`…), e um teste garante que continue assim.

## Primeira instalação: como abrir o cadastro (uma vez)

O sistema nasce fechado. Para criar a primeira loja (ou a loja de um novo cliente):

1. No Firebase Console: **Firestore Database → Iniciar coleção** → ID da coleção `cadastro` → ID do documento `aberto` → um campo qualquer (por exemplo `ativo`, booleano, `true`) → Salvar.
2. Abra o sistema, clique em **Criar minha loja** e faça o cadastro.
3. **Apague o documento `cadastro/aberto`.** A partir daí ninguém mais cria lojas. Funcionários continuam sendo criados pela dona, em Equipe.

## O que só você consegue configurar (faça antes de divulgar o endereço)

| Onde | O que fazer | Por quê |
| --- | --- | --- |
| Firebase → Firestore → Regras | Publicar o `firestore.rules` deste projeto e testar no *Rules Playground* | Sem isso nada acima vale |
| Firebase → Authentication → Configurações → Domínios autorizados | Adicionar o domínio da Vercel (`seu-projeto.vercel.app`) | Evita erros de login |
| Google Cloud Console → APIs e serviços → Credenciais → chave de API do navegador | Restringir por **sites (referenciadores HTTP)**: `https://seu-projeto.vercel.app/*` e `http://localhost:*` para desenvolvimento; restringir as APIs a *Identity Toolkit*, *Token Service* e *Cloud Firestore* | A chave aparece no código do site (é assim que o Firebase funciona), então a restrição impede o uso dela em outros sites |
| Firebase → Authentication → Configurações | Ativar a **política de senha** (mínimo 8) e a **proteção contra enumeração de e-mails**; deixar só o provedor *E-mail/senha* ligado | Reforça a regra de senha no servidor |
| Firebase → App Check | Ativar com reCAPTCHA v3 (recomendado) | Impede que programas de terceiros usem o seu banco; **o sistema ainda não inicializa o App Check**: peça para ativarmos juntos, pois exige mudança no código e testes em produção |
| Google Cloud → Faturamento → Orçamentos e alertas | Criar um alerta de gasto | Avisa se alguém abusar do banco |
| Equipe | Quando alguém sair, remover em **Equipe** (perde o acesso na hora) e, se quiser liberar o e-mail para uma nova conta, apagar também em Authentication → Usuários | O app não consegue apagar contas de login de outras pessoas |

## Riscos que ainda existem (e por quê)

- **AngularJS 1.8.3 não recebe mais correções** (fim de vida em 2022). O `npm audit` lista 10 avisos, todos sem correção possível. Na prática: o sistema não usa `ngSanitize`, `$sce`, `ng-bind-html`, `ng-srcset`, `$resource` nem `<input type="url">`, que são os caminhos desses avisos; a CSP também bloqueia scripts e imagens externos. O risco que sobra é baixo, mas é uma dívida técnica: a saída de longo prazo é migrar o front-end para um framework mantido.
- **O total de um pedido não pode ser conferido pelas regras** (elas não somam listas). Quem tem a permissão de encomendas pode digitar um total diferente da soma dos itens. Mitigação: dê essa permissão só a quem merece confiança e compare os relatórios. A correção definitiva exigiria um servidor (Cloud Functions), fora do escopo atual.
- **Não há registro de "quem fez"** (auditoria) em cada alteração.
- **A sessão fica salva no aparelho.** Em computador compartilhado, use **Sair**.
- **A CSP precisa de `style-src 'unsafe-inline'`** (o AngularJS injeta estilos) e carrega as fontes do Google. O risco é só visual; scripts continuam bloqueados.
- Alertas do `npm audit` em `glob`/`jest` são da ferramenta de testes, que não vai para a publicação.

## Como conferir

```bash
npm test          # todos os testes, incluindo regras e ataques
npm run test:csp  # a mesma suíte com o AngularJS em modo CSP (como na publicação)
npm run build     # gera dist/ e falha se faltar arquivo, se um script de terceiros aparecer ou se um hash não conferir
```

**Limite honesto dos testes:** o avaliador de regras é uma reimplementação fiel do subconjunto da linguagem usado aqui, não o emulador oficial do Google (que precisa baixar um arquivo da internet). Por isso, antes de publicar as regras, rode alguns casos no *Rules Playground* do Firebase, ou, na sua máquina, `firebase emulators:exec`.

## Se algo quebrar depois de publicar

- **Tela em branco ou login não funciona:** abra as ferramentas do navegador (F12 → Console). Mensagens "Refused to…" indicam o que a CSP bloqueou; o endereço a liberar vai em `vercel.json`, no cabeçalho `Content-Security-Policy` (e igual em `firebase.json`).
- **"Você não tem permissão para isso":** abra Firestore → Regras → *Monitor de regras* para ver qual gravação foi negada.
