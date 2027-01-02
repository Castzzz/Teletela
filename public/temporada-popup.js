// Popup da temporada: aparece uma vez pra cada pessoa quando o servidor diz que ela começou, mesmo sem
// versão nova. O conteúdo (#modal-temporada) vai pronto no app; temporada sem popup escrito não mostra nada.
// O desenho de cada temporada fica em temporada.css; como trocar de tema: docs/PROJETO.md, "Popup da temporada".
const TEMPORADA = { numero: 2, desde: Date.UTC(2027, 0, 1, 18) }; // a semana de teste também era a 2, por isso a data. A virada passou pras 12h de 02/01; aqui fica 15h de 01/01 pra não mudar o id e abrir duas vezes
const ESPERA = 2000;

export function setupTemporadaPopup({ socket, prefs, savePrefs, novato }) {
  const modal = document.querySelector('#modal-temporada'), id = `${TEMPORADA.numero}-${TEMPORADA.desde}`;
  let espera = null, volta = null;
  // Novidades, configurações ou outra janela na frente: espera a pessoa fechar.
  const ocupado = () => Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
  function mostrar() {
    clearTimeout(espera);
    if (prefs.seenTemporada === id) return;
    if (ocupado()) { espera = setTimeout(mostrar, ESPERA); return; }
    savePrefs({ seenTemporada: id });
    volta = document.activeElement;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    modal.querySelector('.tmp-rolagem').scrollTop = 0;
    modal.classList.remove('hidden');
    modal.querySelector('.tmp-fechar').focus();
    // A abertura só passa com a pessoa olhando. Virou com o app atrás do jogo? Fica pronto e passa quando ela voltar.
    const abertura = () => modal.classList.add('abrindo');
    if (document.hasFocus()) abertura(); else window.addEventListener('focus', abertura, { once: true });
  }
  const fechar = () => { modal.classList.add('hidden'); volta?.focus?.(); };
  modal.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); fechar(); } });
  modal.querySelector('[data-temporada-jogar]').onclick = () => {
    modal.classList.add('hidden');
    if (document.querySelector('#mesa-21').hidden) document.querySelector('#atividades-open').click();
    document.querySelector('.salao-cartao[data-jogo="cassino"]')?.click();
  };
  socket.on('temporada', t => {
    if (novato || t?.numero !== TEMPORADA.numero || !(t.inicio >= TEMPORADA.desde)) return;
    mostrar();
  });
}
