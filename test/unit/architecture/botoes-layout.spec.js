// Alinhamento e responsividade dos botões. O jsdom não desenha a tela, então estes testes conferem as REGRAS de layout no CSS real
// e a estrutura dos templates reais: o que alinha os botões ao lado de campos (e o que os faz caber no celular) não pode sumir sem aviso.
const fs = require('fs');
const path = require('path');
const { carregar, de } = require('../../helpers/css');
const { RAIZ } = require('../../../tools/ordem-scripts');

const R = carregar(), CEL = 'max-width: 700px', ALTURA_CAMPO = '42px', ALTURA_CAMPO_CEL = '44px';
const APP = path.join(RAIZ, 'src/app');
const listar = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]);
const htmls = listar(APP).filter(f => f.endsWith('.html')).map(f => ({ f: path.relative(APP, f), src: fs.readFileSync(f, 'utf8') }));

describe('Ingredientes da receita (Novo produto): campos, custo e Remover alinhados', () => {
  test('a linha ocupa a largura toda e alinha tudo pela base dos campos (e não mais pelo centro)', () => {
    const linha = de(R, '.ficha-form > .ficha-linha');
    expect(linha['align-items']).toBe('flex-end'); expect(linha.flex).toBe('1 1 100%'); expect(linha.display).toBe('flex'); expect(linha['flex-wrap']).toBe('wrap');
    expect(de(R, '.ficha-linha')['align-items']).toBeUndefined();       // a regra antiga (align-items: center) não pode voltar
  });
  test('o botão Remover e o custo têm a altura do campo e o custo fica centralizado nela', () => {
    expect(de(R, '.ficha-linha > button')['min-height']).toBe(ALTURA_CAMPO);
    const custo = de(R, '.ficha-linha > .ficha-custo'); expect(custo['min-height']).toBe(ALTURA_CAMPO); expect(custo['align-items']).toBe('center'); expect(custo['margin-left']).toBe('auto');
  });
  test('os campos dividem a linha (ingrediente maior que quantidade) e o botão não encolhe', () => {
    expect(de(R, '.ficha-linha > label:first-child').flex).toBe('2 1 220px'); expect(de(R, '.ficha-linha > label:nth-of-type(2)').flex).toBe('1 1 110px'); expect(de(R, '.ficha-linha > button').flex).toBe('0 0 auto');
  });
  test('o botão "+ Adicionar ingrediente" fica abaixo das linhas, alinhado à esquerda', () => {
    expect(de(R, '.ficha-form > button')['align-self']).toBe('flex-start'); expect(de(R, '.ficha-form > p').flex).toBe('1 1 100%');
  });
  test('no celular: ingrediente em linha própria, quantidade e Remover com altura de toque e botão de adicionar na largura toda', () => {
    expect(de(R, '.ficha-linha > label:first-child', CEL)['flex-basis']).toBe('100%'); expect(de(R, '.ficha-linha > button', CEL)['min-height']).toBe(ALTURA_CAMPO_CEL);
    expect(de(R, '.ficha-linha > label:nth-of-type(2)', CEL).flex).toBe('1 1 100px'); expect(de(R, '.ficha-linha > .ficha-custo', CEL)['margin-left']).toBe('0'); expect(de(R, '.ficha-form > button', CEL)['align-self']).toBe('stretch');
  });
  test('a estrutura do formulário (que o CSS espera): rótulos, custo e Remover são filhos diretos da linha', () => {
    const t = htmls.find(h => h.f.endsWith('tz-produto-form.component.html')).src, linha = /<div class="ficha-linha"[^>]*>([\s\S]*?)\n      <\/div>/.exec(t)[1];
    const ordem = [...linha.matchAll(/<(label|span|button)\b/g)].map(m => m[1]); expect(ordem).toEqual(['label', 'label', 'span', 'button']);
    expect(linha).toMatch(/class="ficha-custo"/); expect(linha).toMatch(/<button type="button" class="s danger"/);
  });
});

describe('Botões ao lado de campos ou de outros botões têm a mesma altura', () => {
  const seletores = ['form > button.s', 'form .row > button.s', 'form .row > button.p', '.edit-inline button.s', '.equipe-form-acoes button', '.order-form-actions button', '.confirm-actions button', '.config-acoes button'];
  test.each(seletores)('%s tem a altura do campo (42px; 44px no celular)', s => { expect(de(R, s)['min-height']).toBe(ALTURA_CAMPO); expect(de(R, s, CEL)['min-height']).toBe(ALTURA_CAMPO_CEL); });
  test('os botões principal e secundário continuam com a altura padrão e os das tabelas seguem compactos', () => {
    expect(de(R, 'button.p')['min-height']).toBe('42px'); expect(de(R, 'button.s')['min-height']).toBe('38px');
  });
  test('o nome do produto na lista de itens da encomenda fica centralizado na altura do campo ao lado', () => {
    const b = de(R, '.order-edit-items li > b'); expect(b['min-height']).toBe(ALTURA_CAMPO); expect(b['align-items']).toBe('center'); expect(b['align-self']).toBe('flex-end');
    expect(de(R, '.order-edit-items li > button')['min-height']).toBe(ALTURA_CAMPO);
  });
});

describe('Botões responsivos no celular (até 700px)', () => {
  const grupos = ['.action-pair', '.equipe-form-acoes', '.order-form-actions', '.confirm-actions', '.fin-acoes', '.config-acoes', '.equipe-acoes'];
  test.each(grupos)('o grupo %s ocupa a largura e os botões dividem o espaço', g => {
    expect(de(R, g, CEL).width).toBe('100%'); expect(de(R, g + ' > button', CEL).flex).toBe('1 1 auto');
  });
  test('botão solto em formulário ocupa a linha (ou divide com o vizinho) em vez de quebrar de forma torta', () => {
    ['form > button.p', 'form > button.s', '.edit-inline > button', 'form .row > button'].forEach(s => expect(de(R, s, CEL).flex).toBe('1 1 140px'));
  });
  test('os campos continuam em tamanho de toque (16px evita o zoom do iOS)', () => {
    const campos = de(R, 'input', CEL); expect(campos['font-size']).toBe('16px'); expect(campos['min-height']).toBe('46px');
  });
});

describe('Botões nos templates', () => {
  test('todo botão sem type está dentro de um <form> (senão ele não faria nada, ou enviaria o que não deve)', () => {
    htmls.forEach(({ f, src }) => {
      const doc = new DOMParser().parseFromString('<body>' + src + '</body>', 'text/html');
      const soltos = [...doc.querySelectorAll('button:not([type])')].filter(b => !b.closest('form')).map(b => b.textContent.trim().slice(0, 30));
      expect({ f, soltos }).toEqual({ f, soltos: [] });
    });
  });
  test('botões de remover/excluir/cancelar usados em formulário são type="button" (não enviam o formulário sem querer)', () => {
    htmls.forEach(({ f, src }) => {
      const doc = new DOMParser().parseFromString('<body>' + src + '</body>', 'text/html');
      const perigosos = [...doc.querySelectorAll('form button.danger:not([type="button"]), form button.s:not([type="button"])')].filter(b => /remover|excluir|cancelar|fechar|descartar/i.test(b.textContent)).map(b => b.textContent.trim());
      expect({ f, perigosos }).toEqual({ f, perigosos: [] });
    });
  });
});

describe('Mini-menu do usuário (cabeçalho)', () => {
  test('é fixo (não é cortado pela rolagem do menu lateral): ao lado do menu no computador e abaixo da barra no celular', () => {
    const m = de(R, '.user-menu'); expect(m.position).toBe('fixed'); expect(m.left).toBe('calc(var(--side) + 8px)'); expect(m.bottom).toBe('18px');
    const c = de(R, '.user-menu', 'max-width: 1024px'); expect(c.top).toBe('62px'); expect(c.right).toBe('14px'); expect(c.bottom).toBe('auto');
  });
  test('o botão do usuário ocupa a largura do menu lateral e vira só o avatar na barra do celular', () => {
    expect(de(R, '.user-badge').width).toBe('100%'); expect(de(R, '.user-badge', 'max-width: 1024px').width).toBe('auto'); expect(de(R, '.user-chevron', 'max-width: 1024px').display).toBe('none');
  });
});
