// Companhia da tela parada: depois de um tempo sem mexer o mouse nem o teclado no Teletela,
// um bicho aparece: a aranha, que tece a teia num canto, ou o gato, que vem dormir na borda de baixo.
// Custo: nada roda enquanto a pessoa usa o app; parado, desenha no máximo 30 quadros/s num
// canvas do tamanho do canto, e só enquanto algo muda. Com a janela escondida, para tudo.
import { criarAranha, carregarFolha } from './ocioso-aranha.js';
import { criarGato, carregarFolhaGato } from './ocioso-gato.js';

const BICHOS = { aranha: criarAranha, gato: criarGato };
const MINUTOS = [1, 3, 5, 10, 20];
const ATIVIDADE = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];

export function configurarOcioso({ prefs, savePrefs }) {
  const grupo = document.getElementById('ocioso-setting');
  const escolha = document.getElementById('ocioso-bicho');
  const tempo = document.getElementById('ocioso-minutos');
  const testar = document.getElementById('ocioso-testar');
  // No celular não há mouse parado de verdade: a opção nem aparece.
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) {
    grupo?.setAttribute('hidden', '');
    return;
  }

  let ultimaAtividade = performance.now();
  let vigia = null;
  let cena = null;
  let teste = false;

  const bicho = () => (BICHOS[prefs.ociosoBicho] ? prefs.ociosoBicho : 'nenhum');
  const minutos = () => (MINUTOS.includes(Number(prefs.ociosoMinutos)) ? Number(prefs.ociosoMinutos) : 5);

  function sincronizarControles() {
    if (escolha) escolha.value = bicho();
    if (tempo) {
      tempo.value = String(minutos());
      tempo.disabled = bicho() === 'nenhum';
    }
    if (testar) testar.disabled = bicho() === 'nenhum';
  }

  // Quem assiste a uma transmissão também fica parado; aí o bicho atrapalharia.
  function assistindoVideo() {
    if (document.fullscreenElement) return true;
    return [...document.querySelectorAll('video')].some((v) => !v.paused && v.readyState >= 2
      && v.offsetWidth * v.offsetHeight > 200 * 120 && v.getClientRects().length);
  }

  function aparecer(modoTeste = false) {
    if (cena || bicho() === 'nenhum' || document.hidden) return;
    teste = modoTeste;
    // Só limpa se quem sumiu é a cena atual (um bicho antigo pode terminar de sair depois).
    const nova = BICHOS[bicho()]({ aoSumir: () => { if (cena === nova) cena = null; } });
    cena = nova;
  }

  function verificar() {
    if (cena || document.hidden) return;
    if (performance.now() - ultimaAtividade >= minutos() * 60_000 && !assistindoVideo()) aparecer();
  }

  function ligarVigia() {
    if (bicho() === 'aranha') carregarFolha(); // já pronta quando ela aparecer
    if (bicho() === 'gato') carregarFolhaGato();
    clearInterval(vigia);
    vigia = bicho() === 'nenhum' ? null : setInterval(verificar, 10_000);
  }

  function atividade(evento) {
    ultimaAtividade = performance.now();
    if (!cena) return;
    // No teste, só clique ou tecla espantam (a pessoa precisa mexer o mouse pra ver).
    if (teste && (evento.type === 'pointermove' || evento.type === 'wheel')) return;
    cena.espantar();
  }

  for (const tipo of ATIVIDADE) window.addEventListener(tipo, atividade, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cena?.pausar();
    else { ultimaAtividade = performance.now(); cena?.continuar(); }
  });

  escolha?.addEventListener('change', () => {
    savePrefs({ ociosoBicho: escolha.value });
    if (bicho() === 'nenhum') cena?.espantar();
    sincronizarControles();
    ligarVigia();
  });
  tempo?.addEventListener('change', () => {
    savePrefs({ ociosoMinutos: Number(tempo.value) });
    ultimaAtividade = performance.now();
  });
  testar?.addEventListener('click', (evento) => {
    evento.stopPropagation();
    cena?.remover();
    cena = null;
    // Espera o clique terminar, senão o próprio clique espantaria.
    setTimeout(() => aparecer(true), 50);
  });

  sincronizarControles();
  ligarVigia();
}
