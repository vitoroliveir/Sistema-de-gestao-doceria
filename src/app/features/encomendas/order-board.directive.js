(function () {
  'use strict';
  // Arrastar e soltar do quadro de encomendas (HTML5 drag and drop, sem biblioteca).
  // Os cartões têm data-order-id e as colunas data-order-status; ao soltar, avisa o container com a nova etapa.
  angular.module('taiste.encomendas').directive('tzOrderBoard', function () {
    return {
      restrict: 'A',
      link: function (scope, element, attrs) {
        var root = element[0];
        function cartao(event) { return event.target.closest && event.target.closest('[data-order-id]'); }
        function coluna(event) { return event.target.closest && event.target.closest('[data-order-status]'); }
        function iniciar(event) {
          var card = cartao(event);
          if (!card || !event.dataTransfer) return;
          event.dataTransfer.setData('text/plain', card.getAttribute('data-order-id'));
          event.dataTransfer.effectAllowed = 'move';
          card.classList.add('arrastando');
        }
        function terminar(event) {
          var card = cartao(event);
          if (card) card.classList.remove('arrastando');
          Array.prototype.forEach.call(root.querySelectorAll('.receber-pedido'), function (c) { c.classList.remove('receber-pedido'); });
        }
        function sobre(event) {
          var col = coluna(event);
          if (!col) return;
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
          col.classList.add('receber-pedido');
        }
        function sair(event) {
          var col = coluna(event);
          if (col && !col.contains(event.relatedTarget)) col.classList.remove('receber-pedido');
        }
        function soltar(event) {
          var col = coluna(event), id = event.dataTransfer && event.dataTransfer.getData('text/plain');
          if (!col || !id) return;
          event.preventDefault(); col.classList.remove('receber-pedido');
          scope.$evalAsync(function () { scope.$eval(attrs.tzOrderBoard, { id: id, status: col.getAttribute('data-order-status') }); });
        }
        root.addEventListener('dragstart', iniciar);
        root.addEventListener('dragend', terminar);
        root.addEventListener('dragover', sobre);
        root.addEventListener('dragleave', sair);
        root.addEventListener('drop', soltar);
        scope.$on('$destroy', function () {
          root.removeEventListener('dragstart', iniciar); root.removeEventListener('dragend', terminar);
          root.removeEventListener('dragover', sobre); root.removeEventListener('dragleave', sair); root.removeEventListener('drop', soltar);
        });
      }
    };
  });
})();
