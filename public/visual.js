window.temasTeletela = { escuro: 'Escuro', preto: 'Preto', claro: 'Claro' };
// Compartilhado com a janela de entrada, que também abre via file://.
window.aplicarVisual = function (preferencia, pagina = document) {
  // Violeta, Roda e Aconchego viraram o visual padrão: perfis salvos com eles caem no Clássico.
  const visual = preferencia === 'terminal' ? 'terminal' : 'classico';
  pagina.documentElement.dataset.visual = visual;
  // Vidro é o Clássico com os painéis translúcidos por cima: todo seletor do Clássico continua valendo.
  // Só nas páginas que carregam o vidro.css (sala, tela de entrada e janela da transmissão).
  const vidro = preferencia === 'vidro' && Boolean(pagina.querySelector('link[data-visual-css="vidro"]'));
  if (vidro) pagina.documentElement.dataset.vidro = ''; else delete pagina.documentElement.dataset.vidro;
  for (const elemento of pagina.querySelectorAll('[data-somente-terminal]')) elemento.hidden = visual !== 'terminal';
  for (const folha of pagina.querySelectorAll('link[data-visual-css]')) {
    const ativa = folha.dataset.visualCss === visual || (folha.dataset.visualCss === 'alternativo' && visual !== 'classico')
      || (folha.dataset.visualCss === 'vidro' && vidro);
    folha.media = ativa ? 'all' : 'not all';
  }
};
