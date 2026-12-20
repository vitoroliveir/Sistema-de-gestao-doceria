# SDK do Firebase (hospedado junto do sistema)

Arquivos `firebase-app-compat.js`, `firebase-auth-compat.js` e `firebase-firestore-compat.js` da versão **10.12.2**,
copiados do pacote oficial `firebase@10.12.2` do npm (licença Apache-2.0, © Google LLC). Só foi removida a linha
`sourceMappingURL` do final (evita um pedido inútil ao abrir as ferramentas do navegador).

Por que local: o sistema não depende de nenhum script de terceiros carregado em tempo de execução. Se a CDN
do Google for comprometida ou trocar o arquivo, o sistema não é afetado, e o CSP pode proibir scripts externos.

Integridade: `SHA256SUMS` na pasta `src/vendor/` lista o hash de cada biblioteca e um teste automático
(`test/unit/security/vendor.spec.js`) falha se algum arquivo for alterado sem querer.

Para atualizar: `npm i firebase@<nova versão>` numa pasta temporária, copiar os três arquivos de
`node_modules/firebase/` (removendo a linha `sourceMappingURL`), rodar `sha256sum` e atualizar o `SHA256SUMS`.
