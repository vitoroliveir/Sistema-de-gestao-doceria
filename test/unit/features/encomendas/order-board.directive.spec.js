const { carrega, cria } = require('../../../helpers/injector');
carrega();

describe('tzOrderBoard', () => {
  test('arrastar uma encomenda para outra coluna emite id e status', () => {
    const t = cria(['taiste.encomendas']);
    const scope = t.scope();
    scope.mover = jest.fn();
    const root = document.createElement('section');
    root.innerHTML = '<div data-order-status="em_producao"><article data-order-id="e1"></article></div>';
    const attrs = { tzOrderBoard: 'mover({id:id,status:status})' };
    const directive = t.get('tzOrderBoardDirective')[0];
    directive.link(scope, angular.element(root), attrs);

    const transfer = { setData: jest.fn(), getData: jest.fn(() => 'e1'), effectAllowed: '', dropEffect: '' };
    const drag = new Event('dragstart', { bubbles: true });
    Object.defineProperty(drag, 'dataTransfer', { value: transfer });
    root.querySelector('[data-order-id]').dispatchEvent(drag);
    expect(transfer.setData).toHaveBeenCalledWith('text/plain', 'e1');
    expect(root.querySelector('[data-order-id]').classList.contains('arrastando')).toBe(true);

    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: transfer });
    root.querySelector('[data-order-status]').dispatchEvent(drop);
    t.root.$digest();
    expect(scope.mover).toHaveBeenCalledWith({ id: 'e1', status: 'em_producao' });

    scope.$destroy();
  });

  test('ignora soltar em coluna quando não há encomenda arrastada', () => {
    const t = cria(['taiste.encomendas']);
    const scope = t.scope(); scope.mover = jest.fn();
    const root = document.createElement('section');
    root.innerHTML = '<div data-order-status="entregue"></div>';
    t.get('tzOrderBoardDirective')[0].link(scope, angular.element(root), { tzOrderBoard: 'mover({id:id,status:status})' });
    const transfer = { getData: jest.fn(() => '') };
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: transfer });
    root.firstChild.dispatchEvent(drop); t.root.$digest();
    expect(scope.mover).not.toHaveBeenCalled();
    scope.$destroy();
  });
});
