// A janela destacada acompanha inclusive trocas feitas enquanto ela está aberta.
export function acompanharAparencia(janela) {
  const sala = document.documentElement;
  function atualizar() {
    if (janela.closed) return;
    const raiz = janela.document.documentElement;
    raiz.dataset.theme = sala.dataset.theme || 'escuro';
    const vidro = 'vidro' in sala.dataset;
    if (raiz.dataset.visual !== sala.dataset.visual || ('vidro' in raiz.dataset) !== vidro) {
      window.aplicarVisual(vidro ? 'vidro' : sala.dataset.visual, janela.document);
    }
    // Vidro: o mesmo fundo (cores ou papel de parede) e o mesmo estilo de vidro da sala.
    if (sala.dataset.vidroEstilo) raiz.dataset.vidroEstilo = sala.dataset.vidroEstilo;
    raiz.classList.toggle('has-personal-wallpaper', sala.classList.contains('has-personal-wallpaper'));
    raiz.dataset.platform = window.electronAPI?.platform || '';
    raiz.classList.toggle('has-theme-color', sala.classList.contains('has-theme-color'));
    for (const nome of ['--theme-color', '--accent-brand', '--accent-brand-hover', '--interface-ink', '--interface-line', '--interface-tint',
      '--vidro-c1', '--vidro-c2', '--vidro-c3', '--vidro-c4', '--personal-wallpaper']) {
      raiz.style.setProperty(nome, sala.style.getPropertyValue(nome));
    }
  }
  atualizar();
  const observador = new MutationObserver(atualizar);
  observador.observe(sala, { attributes: true, attributeFilter: ['data-theme', 'data-visual', 'data-vidro', 'data-vidro-estilo', 'style', 'class'] });
  janela.addEventListener('pagehide', () => observador.disconnect(), { once: true });
}
