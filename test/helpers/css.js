// Leitor mínimo de CSS para os testes de layout: devolve [{ media, seletores: [...], decl: { propriedade: valor } }].
// Cobre o que o projeto usa (regras simples e @media com regras dentro); ignora @keyframes e comentários.
const fs = require('fs');
const path = require('path');

function parse(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const regras = [];
  (function bloco(texto, media) {
    let i = 0;
    while (i < texto.length) {
      const abre = texto.indexOf('{', i); if (abre < 0) break;
      let fundo = 1, j = abre + 1;
      while (j < texto.length && fundo) { if (texto[j] === '{') fundo++; else if (texto[j] === '}') fundo--; j++; }
      const cab = texto.slice(i, abre).trim(), corpo = texto.slice(abre + 1, j - 1);
      if (/^@media/.test(cab)) bloco(corpo, cab.replace(/^@media\s*/, ''));
      else if (!/^@/.test(cab)) {
        const decl = {};
        corpo.split(';').forEach(d => { const k = d.indexOf(':'); if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim(); });
        regras.push({ media, seletores: cab.split(',').map(s => s.trim().replace(/\s+/g, ' ')), decl });
      }
      i = j;
    }
  })(css, null);
  return regras;
}
const RAIZ = path.join(__dirname, '../..');
const carregar = () => parse(['base.css', 'components.css'].map(f => fs.readFileSync(path.join(RAIZ, 'src/styles', f), 'utf8')).join('\n'));
// Declarações que valem para um seletor (exato) fora de @media, ou dentro da @media pedida (trecho do texto da media query)
const de = (regras, seletor, media = null) => Object.assign({}, ...regras.filter(r => (media ? r.media && r.media.indexOf(media) >= 0 : !r.media) && r.seletores.includes(seletor)).map(r => r.decl));
module.exports = { parse, carregar, de };
