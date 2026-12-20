// Aplica o tema (claro/escuro) ANTES da primeira pintura, para a tela não piscar.
// Está num arquivo próprio porque a política de segurança (CSP) do sistema não permite scripts escritos dentro do HTML.
(function () {
  var tema = 'light';
  try { if (localStorage.getItem('taiste-tema') === 'dark') tema = 'dark'; } catch (e) { /* armazenamento bloqueado: segue no claro */ }
  document.documentElement.setAttribute('data-theme', tema);
  try { if (localStorage.getItem('taiste-menu') === 'min') document.documentElement.setAttribute('data-menu', 'min'); } catch (e) { /* segue com o menu aberto */ }
})();
