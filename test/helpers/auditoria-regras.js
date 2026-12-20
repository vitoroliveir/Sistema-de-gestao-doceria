// Confere, contra o firestore.rules REAL do projeto, as gravações que o app fez durante um teste (registradas pelo mock).
const fs = require('fs');
const path = require('path');
const { compilar } = require('./rules-engine');

const TEXTO = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
const regrasDoProjeto = () => compilar(TEXTO);

// uid: quem fez as gravações (o perfil dele precisa estar em usuarios/<uid> no banco do mock)
function conferir(escritas, uid, regras = regrasDoProjeto()) {
  return escritas.map(e => Object.assign({ metodo: e.metodo, caminho: e.caminho },
    regras.avaliar({ metodo: e.metodo, caminho: e.caminho, auth: { uid }, antes: e.antes, depois: e.depois, banco: e.banco, bancoDepois: e.bancoDepois })));
}
const resumo = r => r.filter(x => !x.ok).map(x => x.metodo + ' ' + x.caminho + '\n      ' + x.motivos.join('\n      '));

// Avalia uma gravação montada à mão (ataques): devolve true/false
function tentar(regras, { uid = 'uX', metodo, caminho, antes = null, depois = null, banco = {}, bancoDepois }) {
  return regras.avaliar({ metodo, caminho, auth: uid === null ? null : { uid }, antes, depois, banco, bancoDepois }).ok;
}
module.exports = { regrasDoProjeto, conferir, resumo, tentar };
