// Base da tela das mesas "ponha a ficha na casa" (Dados, Cavalos e Bacará), par de
// server/jogos/mesa-de-casas.js: monta o painel de fichas, conversa com o servidor e põe as
// fichas em cima de todo elemento com data-alvo. O que é só do jogo (cenário, animação, textos)
// fica em dados.js, cavalos.js e bacara.js.
import { criarSons, somDeFicha } from './sons-mesa.js';
import { mostrarLucroBanca, FICHAS, numero, brilhar } from './mesa-pecas.js';

const ROTULO = { 1000: '1k', 5000: '5k', 10000: '10k', 100000: '100k', 500000: '500k' };
export const escapar = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Cotação em décimos: 23 → ×2,3; 350 → ×35.
export const vezes = decimos => '×' + (decimos / 10).toLocaleString('pt-BR');
// Total escrito na ficha, que é pequena: 1.500 → 1k, 2.500.000 → 2mi.
export const curto = v => v >= 1e9 ? Math.floor(v / 1e9) + 'bi' : v >= 1e6 ? Math.floor(v / 1e6) + 'mi' : v >= 1000 ? Math.floor(v / 1000) + 'k' : String(v);

// jogo: { nome, titulo, miolo (HTML do feltro), pronto (o que acontece quando todos estão),
//   nomeAlvo(alvo), ganhou(mesa, alvo), aviso(mesa, eu, segundos), resultado(mesa) → título do placar,
//   desenhar(mesa, eu), fichasProprias (não põe a ficha com o total em cada casa) }
export function criarMesaDeCasas({ socket, appState, showToast, jogo }) {
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const raiz = document.querySelector('#jogo-' + jogo.nome);
  raiz.classList.add('mesa-casas');
  raiz.innerHTML = `<p class="lucro-banca" hidden>Banca hoje <span></span> · total <span></span></p>
    <div class="trilho-21"><div class="feltro-21">${jogo.miolo}</div></div>
    <div class="painel-21 painel-casas">
      <div class="estado-21"><p class="aviso-casas" role="status"></p><p class="apostadores-casas"></p></div>
      <div class="fichas-casas" role="group" aria-label="Valor da ficha">${[...FICHAS].reverse().map(([v, cor]) =>
        `<button type="button" class="ficha-botao-21 ${cor}" data-valor="${v}" aria-pressed="false" aria-label="Ficha de ${numero(v)}">${ROTULO[v] || v}</button>`).join('')}</div>
      <footer class="acoes-casas">
        <button type="button" class="atalho-mesa" data-acao="desfazer">Desfazer</button>
        <button type="button" class="atalho-mesa" data-acao="limpar">Limpar</button>
        <button type="button" class="jogada-mesa" data-acao="pronto"><span>Pronto</span><small>${jogo.pronto}</small></button>
      </footer>
    </div>`;
  const $ = seletor => raiz.querySelector(seletor);
  const linhaBanca = $('.lucro-banca'), aviso = $('.aviso-casas'), apostadores = $('.apostadores-casas');
  const fichasEl = $('.fichas-casas'), acoes = $('.acoes-casas'), placar = $('.placar-casas');

  let aba = palco.dataset.jogo;
  let canal = null, mesa = null, carteira = null, recebidoEm = 0, valor = 10, pagouRodada = null, contagem = 0;
  const ativo = () => !palco.hidden && aba === jogo.nome;
  const tocar = criarSons(appState, ativo);
  const comConta = () => Boolean(appState.myUser?.accountId);
  const restante = () => Math.max(0, (mesa?.restante ?? 0) - (performance.now() - recebidoEm));

  // ---------- Conversa com o servidor ----------
  function pedir(acao, extra = {}) {
    if (!canal) return Promise.resolve({ erro: 'Entre num canal de voz.' });
    if (acao !== 'ver') tocar.precarregar();
    return new Promise(resolve => {
      socket.timeout(6000).emit('jogar-' + jogo.nome, { canal, acao, rodada: mesa?.rodada, ...extra },
        (erro, r) => resolve(erro ? { erro: 'A mesa não respondeu.' } : r || {}));
    });
  }
  async function jogar(acao, extra) {
    const pedido = canal;
    const r = await pedir(acao, extra);
    if (r.mesa !== undefined) receber({ canal: pedido, ...r });
    if (r.erro) { showToast(r.erro, 'error'); tocar('bater', 0, .25); }
    return !r.erro;
  }
  function receber(dados) {
    if (!dados || dados.canal !== canal) return;
    mostrarLucroBanca(linhaBanca, dados.lucroBanca);
    mesa = dados.mesa;
    recebidoEm = performance.now();
    if (dados.carteira) {
      carteira = dados.carteira;
      window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira, de: jogo.nome } }));
    }
    if (ativo()) desenhar();
  }
  window.addEventListener('teletela-carteira', ev => {
    if (ev.detail.de === jogo.nome) return;
    carteira = ev.detail.carteira;
    if (ativo()) desenharPainel();
  });
  socket.on('mesa-' + jogo.nome, receber);

  function entrarNoCanal() {
    const pedido = canal = appState.currentChannelId || null;
    linhaBanca.hidden = true;
    mesa = null;
    if (canal) pedir('ver').then(r => { if (r.mesa !== undefined) receber({ canal: pedido, ...r }); });
    if (ativo()) desenhar();
  }
  window.addEventListener('teletela-call-joined', entrarNoCanal);
  window.addEventListener('teletela-call-left', entrarNoCanal);
  socket.on('connect', () => { if (appState.currentChannelId) entrarNoCanal(); });
  window.addEventListener('teletela-aba-jogo', ev => {
    aba = ev.detail.jogo;
    if (!ativo()) return clearInterval(contagem);
    titulo.textContent = jogo.titulo;
    if (canal !== appState.currentChannelId) entrarNoCanal();
    desenhar();
  });

  // ---------- Desenho ----------
  function desenhar() {
    raiz.dataset.fase = mesa?.fase || 'espera';
    desenharCasas();
    desenharPainel();
    jogo.desenhar(mesa, minha());
  }
  const minha = () => mesa?.apostas.find(a => a.id === socket.id);

  function desenharCasas() {
    const porAlvo = new Map(), meus = new Set();
    for (const a of mesa?.apostas || []) for (const [alvo, v] of a.fichas) {
      porAlvo.set(alvo, (porAlvo.get(alvo) || 0) + v);
      if (a.id === socket.id) meus.add(alvo);
    }
    const aberto = comConta() && mesa && ['espera', 'apostando'].includes(mesa.fase);
    for (const casa of raiz.querySelectorAll('[data-alvo]')) {
      const alvo = casa.dataset.alvo, total = porAlvo.get(alvo) || 0;
      let marca = casa.querySelector('.marca-roleta');
      if (jogo.fichasProprias) marca = null; // o jogo desenha as fichas dele em desenhar()
      else if (total && !marca) { marca = document.createElement('span'); marca.className = 'marca-roleta'; casa.append(marca); }
      if (!total) marca?.remove();
      else if (marca) {
        // A ficha mostrada é a maior que cabe no total, com o total escrito nela.
        marca.dataset.cor = (FICHAS.find(([v]) => v <= total) || FICHAS.at(-1))[1];
        marca.textContent = curto(total);
        marca.classList.toggle('minha', meus.has(alvo));
      }
      casa.classList.toggle('ganhou', mesa?.fase === 'resultado' && Boolean(jogo.ganhou(mesa, alvo)));
      casa.setAttribute('aria-disabled', String(!aberto));
      casa.setAttribute('aria-label', jogo.nomeAlvo(alvo, mesa) + (total ? ', ' + numero(total) + ' coins' + (meus.has(alvo) ? ' (com fichas suas)' : '') : ''));
    }
  }

  function desenharPainel() {
    clearInterval(contagem);
    const eu = minha(), fase = mesa?.fase || 'espera', saldo = carteira?.saldo;
    for (const b of fichasEl.children) {
      const v = Number(b.dataset.valor);
      b.setAttribute('aria-pressed', String(v === valor));
      b.disabled = !comConta() || (saldo != null && saldo < v);
    }
    fichasEl.hidden = !comConta() || !['espera', 'apostando'].includes(fase);
    acoes.hidden = !comConta() || fase !== 'apostando' || !eu?.fichas.length;
    const pronto = acoes.querySelector('[data-acao="pronto"]');
    pronto.disabled = Boolean(eu?.pronto);
    pronto.firstElementChild.textContent = eu?.pronto ? 'Pronto ✓' : 'Pronto';

    // Quem está apostando e quanto; no resultado, quanto cada pessoa levou.
    apostadores.innerHTML = (mesa?.apostas || []).map(a => {
      const extra = fase === 'resultado' ? (a.ganho ? ` <b class="ganho">+${numero(a.ganho)}</b>` : ' <span>perdeu</span>') : a.pronto ? ' <span>pronto</span>' : '';
      return `<span class="apostador"><strong>${escapar(a.nome)}</strong> ${numero(a.total)}${extra}</span>`;
    }).join('');

    placar.hidden = fase !== 'resultado';
    if (fase === 'resultado') {
      placar.querySelector('strong').textContent = jogo.resultado(mesa);
      placar.querySelector('span').textContent = !eu ? '' : eu.ganho ? `Você levou ${numero(eu.ganho)} coins` : `Não foi dessa vez (${numero(eu.total)})`;
      placar.dataset.tom = eu?.ganho ? 'ganhou' : eu ? 'perdeu' : '';
      if (pagouRodada !== mesa.rodada) {
        pagouRodada = mesa.rodada;
        if (eu?.ganho) { tocar('pote', 0, .6); brilhar(placar); }
      }
    }
    const texto = () => !canal ? 'Entre numa call pra jogar.'
      : !comConta() && fase === 'espera' ? 'Entre na sua conta pra apostar. Dá pra assistir daqui.'
      : jogo.aviso(mesa, eu, Math.ceil(restante() / 1000));
    aviso.textContent = texto();
    if (mesa?.restante) contagem = setInterval(() => { if (ativo()) aviso.textContent = texto(); }, 500);
  }

  // ---------- Cliques ----------
  $('.feltro-21').addEventListener('click', async ev => {
    const casa = ev.target.closest('[data-alvo]');
    if (!casa) return;
    if (casa.getAttribute('aria-disabled') === 'true') {
      if (!comConta()) return showToast('Entre na sua conta pra apostar.', 'error');
      return showToast('As apostas estão fechadas. Espere a próxima rodada.');
    }
    if (carteira && carteira.saldo < valor) return showToast('Você não tem coins pra essa ficha.', 'error');
    if (await jogar('apostar', { alvo: casa.dataset.alvo, valor })) tocar(somDeFicha(), 0, .45);
  });
  fichasEl.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    valor = Number(b.dataset.valor);
    tocar(somDeFicha(), 0, .3);
    desenharPainel();
  });
  acoes.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    if (await jogar(b.dataset.acao) && b.dataset.acao !== 'pronto') tocar('fichas', 0, .35);
  });

  return { $, tocar, ativo, jogar, restante, mesa: () => mesa, iniciar: entrarNoCanal };
}
