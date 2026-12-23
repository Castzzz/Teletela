// Salão das Atividades: a entrada, com um cartão por jogo e quem está jogando agora.
// Abrir Atividades cai aqui, a não ser que você esteja sentado numa mesa (aí volta
// pra ela). O status vem dos mesmos eventos que o servidor já manda pras mesas.
import { CAVALOS } from './corrida.js';
import { criarCarrossel } from './carrossel.js';

const CASAS = ['dados', 'cavalos', 'bacara']; // mesas feitas com mesa-casas.js

export function configurarSalao({ socket, appState }) {
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const salao = document.querySelector('#salao-jogos');
  const voltar = document.querySelector('#voltar-salao');
  const paineis = { salao, '21': document.querySelector('#jogo-21'), poker: document.querySelector('#jogo-poker'), roleta: document.querySelector('#jogo-roleta'), aviaozinho: document.querySelector('#jogo-aviaozinho'), xadrez: document.querySelector('#jogo-xadrez'), dados: document.querySelector('#jogo-dados'), cavalos: document.querySelector('#jogo-cavalos'), bacara: document.querySelector('#jogo-bacara'), comilanca: document.querySelector('#jogo-comilanca'), portais: document.querySelector('#jogo-portais'), cassino: document.querySelector('#jogo-cassino') };
  // Pela classe do cartão: o próprio palco também tem data-jogo (o jogo aberto), e o
  // seletor solto pegava o primeiro cartão de dentro dele.
  const cartao = nome => salao.querySelector('.salao-cartao[data-jogo="' + nome + '"]');
  const statusEl = nome => cartao(nome)?.querySelector('.salao-status');
  const resumo = salao.querySelector('#salao-resumo');
  const resumoTexto = resumo?.querySelector('.salao-resumo-texto');
  const metaMesas = salao.querySelector('[data-meta="mesas"]');
  const tituloExtras = salao.querySelector('#salao-titulo-extras span');
  const metaExtras = salao.querySelector('[data-meta="extras"]');

  // As mesas deslizam de lado. A seta acende quando tem mesa ativa (ou a sua vez) fora da vista:
  // sem isso, gente jogando nos cavalos passaria batido.
  const grupoMesas = salao.querySelector('[data-grupo="mesas"]');
  const setas = [...grupoMesas.querySelectorAll('.salao-passar')];
  const carrossel = criarCarrossel(grupoMesas.querySelector('.salao-cartoes'), ...setas, () => acenderSetas());
  function acenderSetas() {
    const lados = { '-1': '', 1: '' };
    if (canal && carrossel) for (const c of grupoMesas.querySelectorAll('.salao-cartao')) {
      const lado = carrossel.ladoEscondido(c);
      if (!lado) continue;
      if (c.classList.contains('chamando')) lados[lado] = 'chamando';
      else if (c.dataset.vivo && !lados[lado]) lados[lado] = 'vivo';
    }
    for (const seta of setas) {
      const estado = lados[seta.dataset.lado];
      seta.dataset.estado = estado;
      seta.setAttribute('aria-label', (seta.dataset.lado === '1' ? 'Próximas mesas' : 'Mesas anteriores')
        + (estado === 'chamando' ? ', é a sua vez numa delas' : estado ? ', tem gente jogando' : ''));
    }
  }

  let jogo = 'salao', canal = null;
  const estado = { '21': null, poker: null, roleta: null, aviaozinho: null, dados: null, cavalos: null, bacara: null, xadrez: null, aposta: null };

  function escolher(novo, focar = false) {
    const saiuDe = jogo;
    jogo = novo;
    for (const [nome, el] of Object.entries(paineis)) el.hidden = nome !== novo;
    palco.dataset.jogo = novo;
    voltar.hidden = novo === 'salao';
    if (novo === 'salao') titulo.textContent = 'Atividades';
    window.dispatchEvent(new CustomEvent('teletela-aba-jogo', { detail: { jogo: novo } }));
    if (focar) {
      const alvo = novo === 'salao'
        ? (cartao(saiuDe) || salao.querySelector('.salao-cartao:not([aria-disabled="true"])') || salao.querySelector('.salao-cartao')) // volta pro cartão de onde veio, com a fileira no lugar
        : titulo;
      alvo?.focus();
    }
  }

  // Sentado numa mesa: abrir Atividades leva de volta pra ela.
  const sentadoEm = () => estado.poker?.eu != null ? 'poker'
    : estado['21']?.some(m => m.voce) ? '21'
    : estado.xadrez?.eu != null ? 'xadrez'
    : estado.roleta?.apostas.some(a => a.id === socket.id) ? 'roleta'
    : estado.dados?.apostas.some(a => a.id === socket.id) ? 'dados'
    : estado.cavalos?.apostas.some(a => a.id === socket.id) ? 'cavalos'
    : estado.bacara?.apostas.some(a => a.id === socket.id) ? 'bacara'
    : estado.aviaozinho?.apostas.some(a => a.id === socket.id && a.saiu == null) ? 'aviaozinho' : 'salao';

  // Resumo das mesas de 21 da call (servidor antigo manda só uma mesa).
  const mesas21 = d => d.mesas || (d.mesa ? [{ modo: d.mesa.modo, pessoas: d.mesa.pessoas.length, voce: d.mesa.pessoas.some(p => p.id === socket.id) }] : []);

  function marcar(nome, texto, vivo = false, chamando = false, selo = '') {
    const c = cartao(nome);
    if (!c) return;
    const el = c.querySelector('.salao-status');
    el.textContent = texto;
    c.dataset.vivo = vivo ? '1' : '';
    c.classList.toggle('chamando', chamando);
    const seloEl = c.querySelector('.salao-selo');
    if (seloEl) seloEl.textContent = selo;
  }

  function atualizarGrupos(ativas, totalPessoas, suaVez, apostaAtiva) {
    // A Colheita pode ser removida do DOM pelo app.js logo após configurarSalao().
    const temMaquina = Boolean(cartao('comilanca'));
    if (tituloExtras) tituloExtras.textContent = temMaquina ? 'Máquinas, apostas e seu cassino' : 'Apostas e seu cassino';
    if (metaExtras) metaExtras.textContent = temMaquina ? 'Solo, palpites e sua fazenda' : 'Palpites da call e sua fazenda';

    if (metaMesas) {
      metaMesas.textContent = !canal ? 'Entre numa call pra jogar'
        : ativas > 0 ? (ativas === 1 ? '1 mesa ativa' : ativas + ' mesas ativas')
        : 'Todas livres';
      metaMesas.dataset.vivo = canal && ativas > 0 ? '1' : '';
    }
    if (!resumo || !resumoTexto) return;
    if (!canal) {
      resumo.dataset.estado = 'fora';
      resumoTexto.textContent = 'Fora da call · mesas bloqueadas';
    } else if (suaVez) {
      resumo.dataset.estado = 'chamando';
      resumoTexto.textContent = 'Sua vez no Poker!';
    } else if (ativas > 0 || apostaAtiva) {
      resumo.dataset.estado = 'vivo';
      resumoTexto.textContent = totalPessoas > 0
        ? (totalPessoas === 1 ? '1 pessoa jogando agora' : totalPessoas + ' pessoas jogando agora')
        : ativas > 0 ? (ativas === 1 ? '1 mesa rodando agora' : ativas + ' mesas rodando agora')
        : 'Aposta aberta na call';
    } else {
      resumo.dataset.estado = '';
      resumoTexto.textContent = 'Mesas livres · puxe uma cadeira';
    }
  }

  function desenhar() {
    // Somando as mesas da call; com uma só, diz o jeito de jogar.
    const m21 = estado['21'] || [];
    const n21 = m21.reduce((t, m) => t + m.pessoas, 0);
    const eu21 = m21.some(m => m.voce);
    marcar('21', !n21 ? 'Ninguém jogando'
      : (m21.length > 1 ? m21.length + ' mesas · ' : '') + (n21 === 1 ? '1 pessoa' : n21 + ' pessoas')
        + (m21.length > 1 ? '' : m21[0].modo === 'banca' ? ' contra a banca' : ' entre amigos') + (eu21 ? ' · você está numa mesa' : ''),
      n21 > 0, false, n21 > 0 ? (n21 === 1 ? '1 jogando' : n21 + ' jogando') : '');

    const mp = estado.poker;
    const np = mp ? mp.lugares.filter(Boolean).length : 0;
    const suaVez = Boolean(mp?.jogadas);
    marcar('poker', suaVez ? 'Sua vez!' : !np ? 'Ninguém jogando'
      : (np === 1 ? '1 pessoa' : np + ' pessoas') + ' na mesa' + (mp.eu != null ? ' · você está nela' : ''),
      np > 0, suaVez, suaVez ? 'Sua vez!' : np > 0 ? (np === 1 ? '1 na mesa' : np + ' na mesa') : '');

    const mr = estado.roleta;
    const nr = mr?.apostas.length || 0;
    const roletaViva = Boolean(mr && mr.fase !== 'espera');
    marcar('roleta', mr?.fase === 'girando' ? 'Girando…' : mr?.fase === 'resultado' ? 'Deu ' + mr.numero
      : mr?.fase === 'apostando' ? 'Apostas abertas · ' + (nr === 1 ? '1 pessoa' : nr + ' pessoas') : 'Ninguém jogando',
      roletaViva, false,
      mr?.fase === 'girando' ? 'Girando' : mr?.fase === 'resultado' ? 'Deu ' + mr.numero
        : mr?.fase === 'apostando' ? (nr === 1 ? '1 apostando' : nr + ' apostando') : '');

    const mv = estado.aviaozinho;
    const nv = mv?.apostas.length || 0;
    const pessoas = nv === 1 ? '1 pessoa' : nv + ' pessoas';
    const aviaoVivo = Boolean(mv && mv.fase !== 'espera');
    marcar('aviaozinho', mv?.fase === 'voando' ? 'No ar · ' + pessoas : mv?.fase === 'caiu' ? 'Voou em ' + mv.ponto.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + '×'
      : mv?.fase === 'apostando' ? 'Embarque aberto · ' + pessoas : 'Ninguém jogando',
      aviaoVivo, false,
      mv?.fase === 'voando' ? 'No ar · ' + nv : mv?.fase === 'caiu' ? mv.ponto.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + '×'
        : mv?.fase === 'apostando' ? (nv === 1 ? '1 a bordo' : nv + ' a bordo') : '');

    // Dados e cavalos: mesmo formato de mesa, só muda o que está acontecendo.
    const md = estado.dados, mc = estado.cavalos;
    const nd = md?.apostas.length || 0, nc = mc?.apostas.length || 0;
    const dadosVivo = Boolean(md && md.fase !== 'espera'), cavalosVivo = Boolean(mc && mc.fase !== 'espera');
    const seusDados = md?.fase === 'mao' && md.lancador === socket.id;
    const gente = n => n === 1 ? '1 pessoa' : n + ' pessoas';
    const apostando = n => n === 1 ? '1 apostando' : n + ' apostando';
    const somaDados = md?.dados ? md.dados[0] + md.dados[1] : 0;
    const [stDados, seloDados] = seusDados ? ['Jogue os dados!', 'Sua vez!']
      : md?.fase === 'mao' ? [md.lancadorNome + ' vai jogar', apostando(nd)]
      : md?.fase === 'rolando' ? ['Dados rolando…', 'Rolando']
      : md?.fase === 'resultado' ? ['Deu ' + somaDados, 'Deu ' + somaDados]
      : dadosVivo ? ['Apostas abertas · ' + gente(nd), apostando(nd)] : ['Ninguém jogando', ''];
    marcar('dados', stDados, dadosVivo, seusDados, seloDados);
    const [stCavalos, seloCavalos] = mc?.fase === 'correndo' ? ['Corrida rolando · ' + gente(nc), 'Correndo']
      : mc?.fase === 'resultado' ? [CAVALOS[mc.ordem[0]] + ' venceu', 'Chegada']
      : cavalosVivo ? ['Apostas abertas · ' + gente(nc), apostando(nc)] : ['Ninguém jogando', ''];
    marcar('cavalos', stCavalos, cavalosVivo, false, seloCavalos);
    const mb = estado.bacara, nb = mb?.apostas.length || 0, bacaraVivo = Boolean(mb && mb.fase !== 'espera');
    const deu = { jogador: 'Deu Jogador', banca: 'Deu Banca', empate: 'Empate' }[mb?.mao?.vencedor];
    const [stBacara, seloBacara] = mb?.fase === 'cartas' ? ['Cartas na mesa · ' + gente(nb), 'Cartas'] : mb?.fase === 'resultado' ? [deu, deu]
      : bacaraVivo ? ['Apostas abertas · ' + gente(nb), apostando(nb)] : ['Ninguém jogando', ''];
    marcar('bacara', stBacara, bacaraVivo, false, seloBacara);

    const mx = estado.xadrez;
    const nx = (mx?.assentos?.w ? 1 : 0) + (mx?.assentos?.b ? 1 : 0);
    const xadrezVivo = Boolean(mx && (mx.fase === 'jogando' || nx > 0));
    const suaVezXadrez = Boolean(mx && mx.fase === 'jogando' && mx.eu && mx.vez === mx.eu);
    if (!canal) {
      marcar('xadrez', 'Chefão disponível · entre numa call pra jogar com amigos', false, false, 'Chefão');
    } else {
      marcar('xadrez', suaVezXadrez ? 'Sua vez no Xadrez!'
        : mx?.fase === 'jogando' ? 'Partida rolando' + (mx.aposta > 0 ? ' · pote ' + (mx.aposta * 2).toLocaleString('pt-BR') : '')
        : nx === 1 ? '1 pessoa esperando adversário'
        : 'Mesa livre · Chefão disponível',
        xadrezVivo, suaVezXadrez,
        suaVezXadrez ? 'Sua vez!' : mx?.fase === 'jogando' ? 'Jogando' : nx === 1 ? '1 esperando' : '');
    }

    const a = estado.aposta;
    const aberta = a && a.fase === 'aberta';
    const apostaAtiva = Boolean(aberta || a?.fase === 'fechada');
    marcar('apostas', aberta ? 'Aberta: ' + a.titulo : a?.fase === 'fechada' ? 'Esperando o resultado' : 'Nenhuma aberta agora',
      apostaAtiva, false, aberta ? 'Aberta' : a?.fase === 'fechada' ? 'Aguardando' : '');

    const ativas = (n21 > 0 ? 1 : 0) + (np > 0 ? 1 : 0) + (roletaViva ? 1 : 0) + (aviaoVivo ? 1 : 0) + (dadosVivo ? 1 : 0) + (cavalosVivo ? 1 : 0) + (bacaraVivo ? 1 : 0) + (xadrezVivo ? 1 : 0);
    const totalPessoas = n21 + np + (roletaViva ? nr : 0) + (aviaoVivo ? nv : 0) + (dadosVivo ? nd : 0) + (cavalosVivo ? nc : 0) + (bacaraVivo ? nb : 0) + nx;
    atualizarGrupos(ativas, totalPessoas, suaVez || suaVezXadrez, apostaAtiva);

    // Quem fala por leitor de tela ouve o jogo e o status juntos.
    for (const nome of ['21', 'poker', 'roleta', 'aviaozinho', 'dados', 'cavalos', 'bacara', 'apostas']) {
      const c = cartao(nome);
      if (!c) continue;
      // Fora da call as mesas não existem (são por canal); só os jogos da conta abrem.
      c.setAttribute('aria-disabled', String(!canal));
      if (!canal) marcar(nome, 'Entre numa call pra jogar');
      c.setAttribute('aria-label', c.querySelector('strong').textContent + '. ' + statusEl(nome).textContent);
    }
    acenderSetas();
    const cx = cartao('xadrez');
    if (cx) cx.setAttribute('aria-label', cx.querySelector('strong').textContent + '. ' + statusEl('xadrez').textContent);
  }

  // Pede o estado de todas ao entrar no canal e ao abrir o salão.
  function consultar() {
    if (!canal) return;
    const pedido = canal;
    socket.timeout(6000).emit('jogar-21', { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r) { estado['21'] = mesas21(r); desenhar(); } });
    socket.timeout(6000).emit('jogar-poker', { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r && !r.erro) { estado.poker = r.mesa; desenhar(); } });
    socket.timeout(6000).emit('jogar-roleta', { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r && !r.erro) { estado.roleta = r.mesa; desenhar(); } });
    socket.timeout(6000).emit('jogar-aviaozinho', { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r && !r.erro) { estado.aviaozinho = r.mesa; desenhar(); } });
    for (const nome of CASAS) socket.timeout(6000).emit('jogar-' + nome, { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r && !r.erro) { estado[nome] = r.mesa; desenhar(); } });
    socket.timeout(6000).emit('jogar-xadrez', { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r && !r.erro) { estado.xadrez = r.mesa; desenhar(); } });
    verMissao();
    socket.timeout(6000).emit('aposta', { canal, acao: 'ver' }, (erro, r) => { if (!erro && pedido === canal && r && !r.erro) { estado.aposta = r.aposta || null; desenhar(); } });
  }
  function entrarNoCanal() {
    canal = appState.currentChannelId || null;
    estado['21'] = estado.poker = estado.roleta = estado.aviaozinho = estado.dados = estado.cavalos = estado.bacara = estado.xadrez = estado.aposta = null;
    desenhar();
    consultar();
  }

  socket.on('mesa-21', d => { if (d.canal === canal) { estado['21'] = mesas21(d); desenhar(); } });
  socket.on('mesa-poker', d => { if (d.canal === canal) { estado.poker = d.mesa; desenhar(); } });
  socket.on('mesa-roleta', d => { if (d.canal === canal) { estado.roleta = d.mesa; desenhar(); } });
  socket.on('mesa-aviaozinho', d => { if (d.canal === canal) { estado.aviaozinho = d.mesa; desenhar(); } });
  for (const nome of CASAS) socket.on('mesa-' + nome, d => { if (d.canal === canal) { estado[nome] = d.mesa; desenhar(); } });
  socket.on('mesa-xadrez', d => { if (d.canal === canal) { estado.xadrez = d.mesa; desenhar(); } });
  socket.on('aposta', d => { if (d?.canal === canal) { estado.aposta = d.aposta || null; desenhar(); } });

  // Missão do dia: a mesma pra call toda, e o botão já leva pro jogo dela.
  const missaoEl = salao.querySelector('#salao-missao');
  const JOGO_DA_MISSAO = { caca: 'comilanca', vinte: '21', mesadados: 'dados' };
  let jogoDaMissao = '';
  function mostrarMissao(m) {
    missaoEl.hidden = !m;
    if (!m) return;
    jogoDaMissao = JOGO_DA_MISSAO[m.tipo] || m.tipo;
    missaoEl.classList.toggle('pronta', m.pronta);
    missaoEl.querySelector('strong').textContent = m.texto;
    missaoEl.querySelector('.salao-missao-conta').textContent = m.pronta ? 'Feita ✓' : `${m.feito}/${m.meta} · vale 1 hora do seu cassino em F$`;
  }
  function verMissao() { socket.timeout(6000).emit('missao-do-dia', (erro, m) => { if (!erro) mostrarMissao(m); }); }
  socket.on('cassino-missao', mostrarMissao);
  missaoEl.addEventListener('click', () => {
    const c = cartao(jogoDaMissao);
    c?.scrollIntoView({ inline: 'center', block: 'nearest' });
    c?.click();
  });

  salao.addEventListener('click', ev => {
    const el = ev.target.closest('.salao-cartao');
    if (!el || el.getAttribute('aria-disabled') === 'true') return;
    // As apostas abrem no painel lateral, por cima do salão.
    if (el.dataset.jogo === 'apostas') document.querySelector('#apostas-21-botao').click();
    else {
      // No celular o painel das apostas cobre só o topo e dava pra tocar num jogo embaixo: fecha antes.
      if (!document.querySelector('#apostas-21').hidden) document.querySelector('#fechar-apostas-21').click();
      escolher(el.dataset.jogo, true);
    }
  });
  voltar.onclick = () => escolher('salao', true);

  // Ao abrir o palco: volta pra mesa onde você está, senão o salão.
  new MutationObserver(() => {
    if (palco.hidden) return;
    if (canal !== appState.currentChannelId) entrarNoCanal();
    else { desenhar(); consultar(); }
    escolher(sentadoEm());
  }).observe(palco, { attributes: true, attributeFilter: ['hidden'] });

  socket.on('connect', () => { if (appState.currentChannelId) entrarNoCanal(); });
  window.addEventListener('teletela-call-joined', entrarNoCanal);
  window.addEventListener('teletela-call-left', entrarNoCanal);
  escolher('salao');
  entrarNoCanal();
  return { escolher, jogoAberto: () => jogo };
}
