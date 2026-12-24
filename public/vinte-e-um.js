// Mesa de 21 no palco da call. O servidor manda a mesa inteira a cada mudança;
// aqui a gente compara com a anterior pra saber o que animar e qual som tocar.
import { medalhasHtml } from './medalhas.js';
import { criarSons, somLigado, ligarSom, somDeCarta, somDeFicha } from './sons-mesa.js';
import { contadorParado, premioPreso } from './carteira-segura.js';
import { mostrarLucroBanca, numero, decompor, totalPilha, porFicha, tirarFicha, semMovimento, cartaVisual, pilha, voarFichas as voarPecas, rosto as rostoPeca, COR_FICHA, cairFicha, virarRetro, brilhar, embaralharMonte } from './mesa-pecas.js';
const MENOR_FICHA = 5;

export function configurarMesa21(socket, appState, mostrarSala, pessoaDaCall = () => null) {
  const palco = document.querySelector('#mesa-21');
  // Celular: a mesa pode não caber na tela; quando chega a sua vez, rola até a sua mão
  // e as jogadas (o cabeçalho sai de vista, as jogadas ficam grudadas embaixo).
  let vezVista = false;
  function rolarNaVez(vez) {
    // Espera as cartas pousarem: a mesa ainda cresce logo depois de desenhada.
    if (vez && !vezVista && matchMedia('(max-width: 760px)').matches) {
      setTimeout(() => { if (palco.scrollHeight > palco.clientHeight) palco.scrollTo({ top: palco.scrollHeight, behavior: 'smooth' }); }, 400);
    }
    vezVista = vez;
  }
  const linhaBanca = document.querySelector('#jogo-21 .lucro-banca');
  const titulo = document.querySelector('#titulo-21');
  const aviso = document.querySelector('#aviso-21');
  const maos = document.querySelector('#maos-21');
  const fichas = document.querySelector('#fichas-na-mesa');
  const entrada = document.querySelector('#entrada-21');
  const acoes = document.querySelector('#acoes-21');
  const painel = acoes.closest('.painel-21');
  const monte = document.querySelector('#monte-21');
  const bandeja = document.querySelector('#bandeja-21');
  const feltro = document.querySelector('.feltro-21');
  const arco = document.querySelector('#faixa-21');
  const faixa = arco.querySelector('textPath');
  const placar = document.querySelector('#placar-21');
  const montar = document.querySelector('#montar-21');
  const carteiraEl = document.querySelector('#carteira-21');
  const painelRanking = document.querySelector('#ranking-21');
  const botaoRanking = document.querySelector('#ranking-21-botao');
  const botaoSom = document.querySelector('#som-21');
  const abas = document.querySelector('#abas-21');
  // Mesa aberta nas abas (0 = tela de abrir uma nova; null = o servidor escolhe) e o resumo das mesas da call.
  let numeroMesa = null, listaMesas = [];
  let canal, mesa, anterior, ocupado, restaurarChat, consulta = 0, revelacao, resultadoVisto, carteira, limpando, embaralhado;
  // A pilha que você está montando. Zera quando a mesa é limpa: cada rodada se monta de novo.
  let montando = [];

  // ---------- Sons ----------
  // Tocam só pra quem está com a mesa aberta. O botão do cabeçalho desliga os sons
  // das atividades (21 e apostas); ensurdecer cala tudo.
  const tocar = criarSons(appState, () => !palco.hidden && palco.dataset.jogo === '21');
  const carta = somDeCarta, ficha = somDeFicha;
  function mostrarBotaoSom() {
    const rotulo = somLigado() ? 'Desligar sons da mesa' : 'Ligar sons da mesa';
    botaoSom.setAttribute('aria-pressed', String(somLigado()));
    botaoSom.setAttribute('aria-label', rotulo);
    botaoSom.title = rotulo;
  }
  botaoSom.onclick = () => {
    ligarSom(!somLigado());
    mostrarBotaoSom();
    tocar(ficha());
  };
  mostrarBotaoSom();

  // O título é do jogo aberto no salão; com outro na frente, o 21 guarda o seu.
  let titulo21 = 'Jogar 21';
  function mostrarTitulo(texto) {
    titulo21 = texto;
    if (palco.dataset.jogo === '21') titulo.textContent = texto;
  }
  window.addEventListener('teletela-aba-jogo', ev => { if (ev.detail.jogo === '21') titulo.textContent = titulo21; });

  // ---------- Peças ----------
  // cor: jogada da vez (.jogada-mesa), que vai pro grupo grande das jogadas.
  function botao(texto, acao, modo, secundario = false, cor) {
    const el = document.createElement('button');
    el.className = cor ? 'jogada-mesa' : secundario ? 'btn-secondary' : 'btn-primary';
    el.textContent = texto;
    el.dataset.acao = modo || acao;
    if (cor) el.dataset.cor = cor;
    el.disabled = ocupado;
    el.onclick = () => enviar(acao, modo);
    if (cor) {
      let grupo = acoes.querySelector('.jogadas-mesa');
      if (!grupo) { grupo = document.createElement('div'); grupo.className = 'jogadas-mesa'; acoes.prepend(grupo); }
      grupo.append(el);
    } else acoes.append(el);
    return el;
  }

  // Abas das mesas da call: alguém parado numa mesa não trava quem quer jogar.
  function desenharAbas() {
    abas.replaceChildren();
    abas.hidden = !canal || !listaMesas.length;
    if (abas.hidden) return;
    const aba = (n, texto, detalhe, voce) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'aba-21';
      el.dataset.mesa = n;
      if (voce) el.dataset.voce = '1';
      el.setAttribute('aria-pressed', String(n === (numeroMesa ?? 0)));
      el.textContent = texto;
      if (detalhe) { const d = document.createElement('small'); d.textContent = detalhe; el.append(d); }
      abas.append(el);
    };
    for (const m of listaMesas) aba(m.numero, 'Mesa ' + m.numero, (m.modo === 'banca' ? 'banca' : 'amigos') + ' · ' + (m.voce ? 'você' : m.pessoas + '/8'), m.voce);
    if (listaMesas.length < 4) aba(0, '+ Nova mesa');
  }
  abas.addEventListener('click', ev => {
    const el = ev.target.closest('[data-mesa]');
    if (!el || ocupado || Number(el.dataset.mesa) === numeroMesa) return;
    numeroMesa = Number(el.dataset.mesa);
    montando = [];
    tocar(ficha(), 0, .3);
    enviar('ver');
  });

  // O círculo de aposta impresso no feltro, na frente de cada lugar.
  function encher(roda, valor, ordem) {
    roda.replaceChildren();
    if (!valor) return;
    roda.append(pilha(valor, 'Aposta de ' + numero(valor) + ' coins', ordem));
    const rotulo = document.createElement('small');
    rotulo.textContent = numero(valor);
    roda.append(rotulo);
  }

  const voarFichas = (...args) => voarPecas(feltro, ...args);
  const rosto = (id, nome) => rostoPeca(id, nome, pessoaDaCall);

  const ESTADOS = { Ganhou: 'ganhou', 'Ganhou por desistência': 'ganhou', Perdeu: 'perdeu', Estourou: 'estourou', Empatou: 'empatou' };

  // Mão da vez (a segunda, depois de terminar a primeira) e se dá pra dividir: par do
  // mesmo valor (K e Q contam), uma vez só, contra a banca e com coins pra outra aposta.
  const maoDaVez = eu => (eu.naSegunda ? { ...eu.segunda } : { cartas: eu.cartas, aposta: eu.maoAposta ?? eu.aposta });
  const valorCarta = c => c?.startsWith('A') ? 11 : /^[JQK]/.test(c || '') ? 10 : parseInt(c, 10);
  const podeDividir = eu => mesa.modo === 'banca' && !eu.segunda && eu.cartas.length === 2
    && valorCarta(eu.cartas[0]) === valorCarta(eu.cartas[1]) && (!mesa.fichas || eu.saldo >= eu.maoAposta);

  // ---------- Assentos ----------
  // angulo: onde a pessoa senta na borda (90° é embaixo, no meio).
  // agenda: quando cada carta nova sai do monte (ms), por assento e índice.
  function assento({ id, nome, cartas, pontos, segunda, ativa, lugar, estado, linha, aposta, ordem, ganhoRodada, angulo }, agenda, onde = maos) {
    const bloco = document.createElement('section');
    bloco.className = 'lugar-21 ' + lugar;
    if (id) bloco.dataset.id = id;
    if (estado) bloco.dataset.estado = estado;
    if (angulo != null) {
      const rad = angulo * Math.PI / 180;
      bloco.classList.add('ao-redor');
      bloco.style.setProperty('--cos', Math.cos(rad).toFixed(3));
      bloco.style.setProperty('--sin', Math.sin(rad).toFixed(3));
      if (Math.sin(rad) < -.2) bloco.classList.add('em-cima');
    }
    const jogo = document.createElement('div');
    jogo.className = 'jogo-21';
    if (aposta !== undefined) {
      const roda = document.createElement('span');
      roda.className = 'aposta-21';
      encher(roda, aposta, ordem);
      jogo.append(roda);
    }
    const novas = [];
    // Uma fileira de cartas com o total; quem dividiu tem duas (a segunda com a chave ":s").
    const fileira = (cartas, pontos, chave) => {
    const leque = document.createElement('div');
    leque.className = 'leque-21';
    const novasAqui = [];
    for (const [i, valor] of cartas.entries()) {
      const el = cartaVisual(valor);
      leque.append(el);
      const quando = agenda?.get(chave + ':' + i);
      if (quando != null) novasAqui.push([el, quando]);
    }
    novas.push(...novasAqui);
    if (pontos != null && cartas.length) {
      const marca = document.createElement('span');
      marca.className = 'pontos-21';
      marca.textContent = pontos;
      if (pontos > 21) marca.classList.add('estouro');
      else if (pontos === 21) marca.classList.add('vinte-e-um');
      leque.append(marca);
      // O total só aparece quando a última carta pousa, pra não entregar a carta no ar.
      const ultima = Math.max(-1, ...novasAqui.map(([, t]) => t));
      if (ultima >= 0 && !semMovimento.matches) {
        marca.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: 260, delay: ultima + 340, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
      }
    }
    return leque;
    };
    const primeira = fileira(cartas, pontos, id);
    jogo.append(primeira);
    if (segunda) {
      const outra = fileira(segunda.cartas, segunda.pontos, id + ':s');
      outra.classList.add('segunda-21');
      jogo.append(outra);
      jogo.classList.add('dividida-21');
      // A mão da vez fica acesa; a outra, apagada.
      if (ativa) (ativa === 2 ? outra : primeira).classList.add('ativa-21');
    }
    bloco.append(jogo);
    if (nome) {
      const placa = document.createElement('div');
      placa.className = 'placa-21';
      placa.append(id === 'banca' ? iconeBanca() : rosto(id, nome));
      const textos = document.createElement('span');
      textos.className = 'textos-21';
      const cabecalho = document.createElement('h3');
      cabecalho.textContent = nome;
      textos.append(cabecalho);
      if (linha) {
        const info = document.createElement('small');
        info.textContent = linha;
        textos.append(info);
      }
      placa.append(textos);
      if (ganhoRodada != null) {
        const saldo = document.createElement('b');
        saldo.className = 'ganho-21';
        saldo.textContent = (ganhoRodada > 0 ? '+' : ganhoRodada < 0 ? '−' : '±') + Math.abs(ganhoRodada);
        placa.append(saldo);
      }
      bloco.append(placa);
    } else bloco.setAttribute('aria-hidden', 'true');
    onde.append(bloco);
    return novas;
  }

  // Lugares na borda. Contra a banca, todo mundo fica na metade de baixo e dos lados,
  // de frente pra banca; entre amigos, a roda fecha. Você sempre embaixo, no meio.
  function angulos() {
    const n = mesa.pessoas.length;
    const meu = Math.max(0, mesa.pessoas.findIndex(p => p.id === socket.id));
    if (mesa.modo === 'amigos') return new Map(mesa.pessoas.map((p, i) => [p.id, 90 + ((i - meu + n) % n) * 360 / n]));
    // Contra a banca, todo mundo no arco de baixo, de frente pra banca. Com passo fixo em
    // graus os lados empilhavam (perto de 0° e 180° a elipse sobe quase reto), então os
    // lugares vão espaçados pelo comprimento da borda; o seu, no meio, ocupa mais.
    const m = Math.ceil((n - 1) / 2);
    const pesos = Array.from({ length: 2 * m + 1 }, (_, s) => s === m ? 2.2 : 1);
    const a = maos.clientWidth || 4, b = maos.clientHeight || 3;
    // Com a mesa cheia o arco sobe pelos lados, até a altura do nome do cassino.
    const de = n >= 8 ? -38 : n >= 6 ? -30 : n >= 5 ? -22 : 5, ate = 180 - de;
    const borda = [0];
    for (let g = de + 1; g <= ate; g++) {
      const r0 = (g - 1) * Math.PI / 180, r1 = g * Math.PI / 180;
      borda.push(borda.at(-1) + Math.hypot(a * (Math.cos(r1) - Math.cos(r0)), b * (Math.sin(r1) - Math.sin(r0))));
    }
    const total = pesos.reduce((x, y) => x + y, 0);
    let antes = 0;
    const angulo = pesos.map(peso => {
      const alvo = (antes + peso / 2) / total * borda.at(-1);
      antes += peso;
      return de + borda.findIndex(d => d >= alvo);
    });
    angulo[m] = 90;
    return new Map(mesa.pessoas.map((p, i) => {
      const k = (i - meu + n) % n;
      return [p.id, angulo[m + (k <= (n - 1) / 2 ? k : k - n)]];
    }));
  }

  const rodaDe = id => maos.querySelector('[data-id="' + CSS.escape(id) + '"] .aposta-21');


  function iconeBanca() {
    const el = document.createElement('span');
    el.className = 'rosto-21 banca';
    el.innerHTML = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="12" height="15" rx="2"/><path d="M9 3h10a2 2 0 0 1 2 2v12"/><path d="m9 11 1.5 2.5L9 16l-1.5-2.5z"/></svg>';
    return el;
  }

  // Ordem de mesa de verdade: uma carta pra cada um, a da banca, e a segunda volta.
  function agendaDaRodada() {
    const agenda = new Map();
    const lugares = [...mesa.pessoas.map(p => p.id), ...(mesa.modo === 'banca' ? ['banca'] : [])];
    let t = 650;
    for (const volta of [0, 1]) {
      for (const id of lugares) { agenda.set(id + ':' + volta, t); t += 150; }
    }
    return agenda;
  }

  function agendaDasNovas() {
    const agenda = new Map();
    const novaRodada = mesa.fase === 'jogando' && (anterior?.rodada !== mesa.rodada || anterior?.fase !== 'jogando');
    if (novaRodada) return [agendaDaRodada(), true];
    if (anterior?.rodada !== mesa.rodada) return [agenda, false];
    for (const p of mesa.pessoas) {
      const velho = anterior.pessoas.find(a => a.id === p.id);
      const antes = velho?.cartas.length ?? p.cartas.length;
      for (let i = antes; i < p.cartas.length; i++) agenda.set(p.id + ':' + i, 0);
      // Acabou de dividir: a carta nova de cada mão sai do monte (a de baixo só muda de lugar).
      if (p.segunda && !velho?.segunda) { agenda.set(p.id + ':1', 0); agenda.set(p.id + ':s:1', 160); }
      else if (p.segunda) for (let i = velho.segunda.cartas.length; i < p.segunda.cartas.length; i++) agenda.set(p.id + ':s:' + i, 0);
    }
    // A banca compra uma por vez, com pausa, depois de virar a carta escondida.
    const antesBanca = anterior.banca.length;
    for (let i = antesBanca; i < mesa.banca.length; i++) agenda.set('banca:' + i, 700 + (i - antesBanca) * 650);
    return [agenda, false];
  }

  function voar(novas) {
    const origem = monte.getBoundingClientRect();
    for (const [el, quando] of novas) {
      tocar(carta(), quando);
      if (semMovimento.matches) continue;
      const alvo = el.getBoundingClientRect();
      const dx = origem.left + origem.width / 2 - (alvo.left + alvo.width / 2);
      const dy = origem.top + origem.height / 2 - (alvo.top + alvo.height / 2);
      // Sem girar no caminho: pixel art inclinado fica serrilhado.
      el.animate([
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
        { opacity: 1, offset: .12 },
        { transform: 'translate(0, 0)', opacity: 1 }
      ], { duration: 420, delay: quando, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
    }
  }

  // ---------- Desenho ----------
  function desenhar(foco = document.activeElement?.dataset.acao) {
    clearTimeout(revelacao);
    maos.replaceChildren();
    acoes.replaceChildren(); painel.removeAttribute('data-vez');
    placar.hidden = true;
    mostrarTitulo(!mesa ? 'Jogar 21' : (mesa.modo === 'banca' ? '21 contra a banca' : '21 entre amigos') + (listaMesas.length > 1 ? ' · mesa ' + mesa.numero : ''));
    mostrarLucroBanca(linhaBanca, mesa?.lucroBanca);
    desenharAbas();
    // Sentado em outra mesa da call: dá pra olhar esta, mas não sentar nela.
    const outra = listaMesas.find(m => m.voce && m.numero !== mesa?.numero);
    palco.dataset.fase = mesa?.fase || 'abertura';
    palco.dataset.modo = mesa?.modo || '';
    const outros = mesa?.pessoas.filter(p => p.id !== socket.id).length || 1;
    maos.style.setProperty('--lugares', Math.min(4, outros));
    maos.style.setProperty('--lugares-movel', Math.min(2, outros));
    // Mesa cheia: os amigos viram assento compacto pra caber todo mundo no arco.
    const cheia = mesa?.modo === 'banca' && outros >= 4;
    if (cheia) maos.dataset.cheia = outros >= 5 ? 'lotada' : '';
    else delete maos.dataset.cheia;
    entrada.hidden = Boolean(mesa || outra);
    entrada.querySelector('[value="1"]').disabled = !appState.myUser.accountId;
    if (!appState.myUser.accountId) entrada.querySelector('[value="0"]').checked = true;
    montar.hidden = true;
    mostrarCarteira();
    faixa.textContent = 'Cassino Colheita';
    if (!mesa) {
      anterior = null;
      const centro = document.createElement('div');
      centro.className = 'centro-21';
      maos.append(centro);
      assento({ cartas: [null, 'K♥', 'A♠'], lugar: 'amostra-21' }, null, centro);
      centro.append(arco);
      aviso.textContent = !appState.myUser.accountId ? 'Jogue só por diversão ou entre na sua conta pra apostar coins.' : semFichas() ? 'Seus coins acabaram. ' + quandoVolta() + ' Dá pra jogar só por diversão.' : 'Chegue perto de 21 sem passar. Escolha se vale coins e o jeito de jogar.';
      fichas.hidden = true;
      if (outra) { aviso.textContent = `Você está na mesa ${outra.numero}. Saia dela pra abrir outra.`; return; }
      botao('Contra a banca', 'criar', 'banca');
      botao('Entre amigos', 'criar', 'amigos', true);
      return;
    }
    const eu = mesa.pessoas.find(p => p.id === socket.id);
    const jogando = mesa.fase === 'jogando';
    const espera = mesa.fase === 'espera';
    const resultado = mesa.fase === 'resultado';
    const minimo = mesa.modo === 'amigos' ? 2 : 1;
    const [agenda, rodadaNova] = agendaDasNovas();
    const bancaVirou = resultado && anterior?.rodada === mesa.rodada && anterior.fase === 'jogando';
    const ultimaCartaBanca = Math.max(0, ...[...agenda].filter(([k]) => k.startsWith('banca:')).map(([, t]) => t));
    // Com a banca comprando, o resultado espera a última carta chegar.
    const atrasoResultado = bancaVirou && resultadoVisto !== mesa.rodada && !semMovimento.matches
      ? (mesa.modo === 'banca' ? ultimaCartaBanca + 550 : 450) : 0;

    // Esperando a rodada não precisa de explicação, só entre amigos sozinho na mesa.
    if (espera) aviso.textContent = mesa.modo === 'amigos' && mesa.pessoas.length < 2 ? 'Precisa de pelo menos duas pessoas.' : '';
    else if (jogando) aviso.textContent = !eu ? 'Rodada em andamento. Você entra na próxima.'
      : eu.segunda && !eu.parou ? `Jogando a ${eu.naSegunda ? 'segunda' : 'primeira'} mão. Peça carta ou pare.` : eu.parou ? (eu.pontos > 21 ? 'Passou de 21. Aguardando a mesa.' : 'Sua mão está fechada. Aguardando a mesa.') : 'Peça carta ou pare. O ás vale 1 ou 11.';
    else aviso.textContent = 'Rodada encerrada. ' + (eu?.resultado ? eu.resultado + '.' : 'Confira as mãos.') + ' A mesa já vai ser limpa.';
    // Pode montar a aposta: está sentado, a mesa vale fichas e a rodada ainda não começou.
    // Só com a mesa limpa: durante o resultado as fichas da rodada ainda estão nela.
    const podeApostar = Boolean(eu && mesa.fichas && espera && !eu.confirmou && eu.saldo >= MENOR_FICHA);
    if (eu) while (totalPilha(montando) > eu.saldo) montando = tirarFicha(montando);
    fichas.hidden = !mesa.fichas;
    if (mesa.fichas) {
      fichas.textContent = mesa.modo === 'amigos' && !espera && mesa.pote ? 'Pote de ' + numero(mesa.pote) + ' coins' : '';
      if (jogando && eu) aviso.textContent += ' Sair agora perde a aposta.';
      if (eu?.confirmou) aviso.textContent += ' Aposta feita. Esperando a mesa.';
      if (eu && !jogando && eu.saldo < MENOR_FICHA) aviso.textContent += ' Seus coins acabaram. ' + quandoVolta();
    }
    montar.hidden = !podeApostar;
    if (podeApostar) for (const el of montar.querySelectorAll('[data-ficha]')) el.disabled = totalPilha(montando) + Number(el.dataset.ficha) > eu.saldo;

    const novas = [];
    const lugares = angulos();
    // Contra a banca: bandeja, banca e monte no alto. Entre amigos: monte e pote no meio.
    const centro = document.createElement('div');
    centro.className = 'centro-21';
    let pote = null;
    if (mesa.modo === 'banca') {
      const topo = document.createElement('div');
      topo.className = 'topo-21';
      topo.append(bandeja);
      novas.push(...assento({ id: 'banca', nome: 'Banca', cartas: mesa.banca, lugar: 'banca-21',
        pontos: mesa.pontosBanca, linha: resultado ? (mesa.pontosBanca > 21 ? 'Estourou' : 'Fechou') : jogando ? 'Para em 17' : '' }, agenda, topo));
      topo.append(monte);
      maos.append(topo);
      centro.append(arco, placar);
    } else {
      // Entre amigos o monte fica no meio, do lado do pote.
      const meio = document.createElement('div');
      meio.className = 'meio-21';
      meio.append(monte);
      centro.append(arco, placar, meio);
      if (mesa.fichas && !espera && mesa.pote) {
        pote = document.createElement('div');
        pote.className = 'pote-21';
        pote.append(pilha(mesa.pote, 'Pote de ' + numero(mesa.pote) + ' coins'));
        const rotulo = document.createElement('small');
        rotulo.textContent = 'Pote · ' + numero(mesa.pote);
        pote.append(rotulo);
        meio.append(pote);
      }
    }
    maos.append(centro);
    for (const p of mesa.pessoas) {
      const meu = p.id === socket.id;
      const estado = resultado ? ESTADOS[p.resultado] : jogando ? (p.parou ? (p.pontos > 21 ? 'estourou' : 'parou') : 'vez') : p.confirmou ? 'pronto' : '';
      const linha = [
        resultado ? p.resultado : jogando ? (p.segunda ? 'Dividiu' : p.dobrou ? 'Dobrou' : p.parou ? 'Parou' : 'Jogando…') : p.confirmou ? 'Apostou' : '',
        mesa.fichas && (meu || !cheia) && numero(p.saldo) + ' coins'
      ].filter(Boolean).join(' · ');
      // O que está no círculo: a aposta da vez; entre amigos, ela vai pro pote ao distribuir.
      // Você montando vê a pilha crescer no seu círculo.
      const ordem = meu && podeApostar ? montando : p.confirmou || (mesa.modo === 'banca' && p.aposta && (jogando || resultado)) ? p.pilha : null;
      const naRoda = !mesa.fichas ? undefined
        : ordem ? totalPilha(ordem) : mesa.modo === 'banca' && (jogando || (resultado && p.cartas.length)) ? p.aposta : 0;
      novas.push(...assento({ id: p.id, nome: p.nome + (meu ? ' (você)' : ''), cartas: p.cartas, pontos: p.cartas.length ? p.pontos : null,
        segunda: p.segunda, ativa: jogando && p.segunda && !p.parou ? (p.naSegunda ? 2 : 1) : null,
        lugar: meu ? 'minha-mao' : 'amigo-21', estado, linha, aposta: naRoda, ordem, angulo: lugares.get(p.id),
        ganhoRodada: mesa.fichas && resultado && p.resultado ? p.ganho - p.aposta : null }, agenda));
    }

    // Sons e fichas que não são de carta.
    // Se o monte já foi embaralhado na limpeza, não embaralha de novo ao dar as cartas.
    if (rodadaNova && !embaralhado) tocar('embaralhar', 0, .5);
    if (rodadaNova) embaralhado = false;
    for (const p of mesa.pessoas) {
      const antes = anterior?.pessoas.find(a => a.id === p.id);
      if (p.confirmou && antes && !antes.confirmou && p.id !== socket.id) {
        tocar(ficha());
        const roda = rodaDe(p.id);
        const pilhaNova = roda?.querySelector('.pilhas-21');
        const placa = roda?.closest('.lugar-21').querySelector('.placa-21');
        if (pilhaNova && placa && !semMovimento.matches) {
          const a = placa.getBoundingClientRect(), b = pilhaNova.getBoundingClientRect();
          pilhaNova.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
        }
      }
    }
    // Entre amigos, as apostas saem dos círculos e formam o pote.
    if (rodadaNova && pote && anterior) {
      const destino = pote.querySelector('.pilhas-21');
      if (!semMovimento.matches) destino?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 520, fill: 'backwards' });
      for (const [i, p] of mesa.pessoas.entries()) voarFichas(rodaDe(p.id), destino, p.aposta, i * 70);
      tocar('fichas', .2, .45);
    }
    if (anterior?.rodada === mesa.rodada && mesa.pessoas.some(p => {
      const antes = anterior.pessoas.find(a => a.id === p.id);
      return (p.dobrou && !antes?.dobrou) || (p.segunda && !antes?.segunda);
    })) tocar(ficha());
    if (bancaVirou && mesa.modo === 'banca') tocar('virar', 80);
    if (eu && jogando && anterior?.rodada === mesa.rodada) {
      const antes = anterior.pessoas.find(a => a.id === eu.id);
      if (eu.pontos > 21 && antes?.pontos <= 21) tocar('bater', 260, .5);
    }

    if (resultado) {
      maos.classList.toggle('revelando', atrasoResultado > 0);
      const mostrar = () => {
        maos.classList.remove('revelando');
        mostrarPlacar(eu);
        liquidar(pote, resultadoVisto !== mesa.rodada);
        resultadoVisto = mesa.rodada;
      };
      if (atrasoResultado) revelacao = setTimeout(mostrar, atrasoResultado);
      else mostrar();
      if (bancaVirou && mesa.modo === 'banca' && !semMovimento.matches) {
        virarRetro(maos.querySelector('.banca-21 .carta-21:nth-child(2)'), 80);
      }
    } else maos.classList.remove('revelando');
    voar(novas);
    anterior = mesa;

    if (!eu && mesa.fichas && !appState.myUser.accountId) aviso.textContent = 'Entre na sua conta pra jogar valendo coins.';
    else if (!eu && outra) aviso.textContent = `Você está na mesa ${outra.numero}. Esta aqui dá só pra olhar.`;
    else if (!eu && !jogando && mesa.pessoas.length < 8) botao('Entrar na mesa', 'entrar');
    const comFichas = mesa.pessoas.filter(p => !mesa.fichas || p.saldo >= MENOR_FICHA).length;
    if (eu && espera && comFichas >= minimo && (!mesa.fichas || eu.saldo >= MENOR_FICHA)) {
      if (eu.confirmou) botao('Cancelar aposta', 'cancelar', undefined, true);
      else if (mesa.fichas) {
        const total = totalPilha(montando);
        const el = botao(total ? 'Apostar ' + numero(total) + ' coins' : 'Monte a aposta', 'iniciar');
        el.dataset.vazio = total ? '' : '1';
        el.disabled = !total || ocupado;
      } else botao('Dar as cartas', 'iniciar');
    }
    // Sua vez: parar, pedir e dobrar, sempre nessa ordem e com a cor de cada uma.
    const vez = Boolean(eu && jogando && !eu.parou);
    painel.toggleAttribute('data-vez', vez);
    rolarNaVez(vez);
    if (vez) {
      botao('Parar', 'parar', undefined, true, 'vermelho');
      botao('Pedir carta', 'pedir', undefined, false, 'verde');
      // Dobrar: só contra a banca, nas duas primeiras cartas da mão da vez e com fichas pra cobrir
      const atual = maoDaVez(eu);
      if (mesa.modo === 'banca' && atual.cartas.length === 2 && (!mesa.fichas || eu.saldo >= atual.aposta)) {
        const el = botao('Dobrar', 'dobrar', undefined, true, 'amarelo');
        if (mesa.fichas) { const q = document.createElement('small'); q.textContent = '+' + numero(atual.aposta) + ' coins'; el.append(q); }
      }
      // Dividir: par do mesmo valor nas duas primeiras cartas, uma vez só
      if (podeDividir(eu)) {
        const el = botao('Dividir', 'dividir', undefined, true, 'azul');
        if (mesa.fichas) { const q = document.createElement('small'); q.textContent = '+' + numero(eu.maoAposta) + ' coins'; el.append(q); }
      }
    }
    if (eu) botao('Sair da mesa', 'sair', undefined, true);
    if (foco && !ocupado) acoes.querySelector('[data-acao="' + foco + '"]')?.focus();
  }

  // Acerto das fichas: a banca recolhe de quem perdeu e paga quem ganhou;
  // entre amigos, o pote vai pros vencedores.
  function liquidar(pote, animar) {
    if (!mesa.fichas) return;
    let perdeu = false, ganhou = false;
    for (const p of mesa.pessoas) {
      const roda = rodaDe(p.id);
      if (!roda || !p.cartas.length || p.confirmou) continue;
      const final = p.resultado === 'Empatou' ? p.aposta : mesa.modo === 'amigos' || p.resultado.startsWith('Ganhou') ? p.ganho : 0;
      if (!animar) { encher(roda, final); continue; }
      if (mesa.modo === 'banca') {
        if (p.resultado.startsWith('Ganhou')) { ganhou = true; voarFichas(bandeja, roda, p.ganho - p.aposta, 0, () => { encher(roda, final); brilhar(roda); }); }
        else if (!final) { perdeu = true; voarFichas(roda, bandeja, p.aposta); encher(roda, 0); }
      } else if (final) { ganhou = true; voarFichas(pote?.querySelector('.pilhas-21'), roda, final, 0, () => { encher(roda, final); brilhar(roda); }); }
    }
    // O pote some assim que as fichas saem dele.
    pote?.remove();
    if (perdeu) tocar('fichas', .05, .4);
    if (ganhou) tocar('pote', .45, .6);
  }

  // O resultado de quem joga aparece no meio do feltro; quem assiste vê quem levou.
  function mostrarPlacar(eu) {
    let grande = '', pequeno = '', tom = '';
    const delta = eu && mesa.fichas ? eu.ganho - eu.aposta : 0;
    const fichasTexto = n => numero(Math.abs(n)) + (Math.abs(n) === 1 ? ' coin' : ' coins');
    if (eu) {
      const r = eu.resultado;
      if (r.startsWith('Ganhou')) { grande = r === 'Ganhou' ? (mesa.modo === 'banca' && !eu.segunda && eu.cartas.length === 2 && eu.pontos === 21 ? '21 de cara!' : eu.pontos === 21 ? 'Vinte e um!' : 'Você ganhou') : 'Ganhou por W.O.'; tom = 'ganhou'; }
      else if (r === 'Empatou') { grande = 'Empate'; tom = 'empatou'; pequeno = mesa.fichas && eu.aposta ? 'Aposta devolvida' : ''; }
      else if (r === 'Estourou') { grande = 'Estourou'; tom = 'perdeu'; pequeno = mesa.modo === 'amigos' && eu.aposta && !delta ? 'Ninguém ganhou: aposta devolvida' : ''; }
      else { grande = mesa.modo === 'banca' ? 'A banca levou' : 'Não foi dessa vez'; tom = 'perdeu'; }
      if (mesa.fichas && delta) pequeno = (delta > 0 ? '+' : '−') + fichasTexto(delta);
      // Dividiu: conta como foi cada mão.
      if (eu.segunda?.resultado) pequeno = [`1ª mão: ${eu.segunda.primeira.toLowerCase()}`, `2ª: ${eu.segunda.resultado.toLowerCase()}`, pequeno].filter(Boolean).join(' · ');
    } else {
      const vencedores = mesa.pessoas.filter(p => p.resultado.startsWith('Ganhou')).map(p => p.nome);
      if (!vencedores.length) return;
      grande = vencedores.length === 1 ? vencedores[0] + ' levou' : vencedores.join(' e ') + ' levaram';
      tom = 'neutro';
    }
    placar.dataset.tom = tom;
    placar.querySelector('strong').textContent = grande;
    placar.querySelector('span').textContent = pequeno;
    placar.hidden = false;
    if (!semMovimento.matches && resultadoVisto !== mesa.rodada) {
      placar.animate([
        { opacity: 0, transform: 'scale(.86)', filter: 'blur(6px)' },
        { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }
      ], { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
  }

  function enviar(acao, modo) {
    if (ocupado) return;
    if (!socket.connected) {
      aviso.textContent = 'Conecte-se ao servidor para jogar.';
      acoes.replaceChildren(); painel.removeAttribute('data-vez');
      botao('Atualizar mesa', 'ver');
      return;
    }
    const foco = document.activeElement?.dataset.acao;
    ocupado = true;
    for (const el of acoes.querySelectorAll('button')) el.disabled = true;
    const vez = ++consulta;
    const eu = mesa?.pessoas.find(p => p.id === socket.id);
    tocar.precarregar();
    socket.timeout(5000).emit('jogar-21', { canal, acao, modo, fichas: entrada.querySelector(':checked').value === '1', mesa: numeroMesa ?? undefined, pilha: montando, rodada: mesa?.rodada, quantidade: eu ? maoDaVez(eu).cartas.length : undefined }, (erro, resposta) => {
      if (vez !== consulta || canal !== appState.currentChannelId || palco.hidden) return;
      ocupado = false;
      if (erro) {
        acoes.replaceChildren(); painel.removeAttribute('data-vez');
        aviso.textContent = 'A mesa não respondeu.';
        botao('Atualizar mesa', 'ver');
        return;
      }
      if (resposta?.carteira) novaCarteira(resposta.carteira);
      if (acao === 'ver') {
        mesa = resposta?.mesa;
        numeroMesa = resposta?.numero ?? null;
        listaMesas = resposta?.mesas || [];
        anterior = mesa;
        resultadoVisto = mesa?.fase === 'resultado' ? mesa.rodada : resultadoVisto;
        desenhar(foco);
      } else {
        // O servidor já enviou a mesa. Preserva as cartas que estão chegando.
        for (const el of acoes.querySelectorAll('button')) el.disabled = el.dataset.vazio === '1';
        if (foco) acoes.querySelector('[data-acao="' + foco + '"]')?.focus();
      }
      if (foco && document.activeElement === document.body) acoes.querySelector('button')?.focus();
      if (resposta?.erro) aviso.textContent = resposta.erro;
    });
  }

  // ---------- Carteira, aposta e ranking ----------
  const semFichas = () => Boolean(carteira && carteira.saldo < MENOR_FICHA);
  // Sem crédito semanal: quem zerou junta mais no Seu cassino.
  const quandoVolta = () => 'Junte mais no Seu cassino.';
  // Uma carteira só pra todas as atividades: avisa as outras e ouve quando elas mudam.
  function novaCarteira(c) {
    carteira = c;
    window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira: c, de: '21' } }));
  }
  window.addEventListener('teletela-carteira', ev => {
    if (ev.detail.de === '21') return;
    carteira = ev.detail.carteira;
    const eu = mesa?.pessoas.find(p => p.id === socket.id);
    if (eu) eu.saldo = carteira.saldo;
    if (!palco.hidden) mostrarCarteira();
  });
  window.addEventListener('teletela-carteira-solta', () => { if (!palco.hidden) mostrarCarteira(); });
  function mostrarCarteira() {
    if (contadorParado()) return;
    const eu = mesa?.pessoas.find(p => p.id === socket.id);
    // Caça-níquel animando: o servidor já somou o prêmio, mas ele só aparece no fim.
    const real = eu?.saldo ?? carteira?.saldo;
    const saldo = real == null ? null : real - premioPreso();
    carteiraEl.hidden = saldo == null;
    if (saldo == null) return;
    carteiraEl.lastElementChild.textContent = numero(saldo);
    carteiraEl.title = 'Seus Colheita Coins: ' + numero(saldo);
    carteiraEl.setAttribute('aria-label', 'Seus Colheita Coins: ' + numero(saldo));
  }
  // Clicar numa ficha põe ela na pilha; a pilha cresce no seu círculo na mesa.
  montar.addEventListener('click', ev => {
    const el = ev.target.closest('button');
    const eu = mesa?.pessoas.find(p => p.id === socket.id);
    if (!el || !eu) return;
    if (el.dataset.ficha) {
      const v = Number(el.dataset.ficha);
      if (totalPilha(montando) + v > eu.saldo) return;
      montando = porFicha(montando, v);
    } else if (el.dataset.montar === 'tudo') montando = decompor(eu.saldo).reverse();
    else montando = [];
    tocar(montando.length ? ficha() : 'bater', 0, montando.length ? .55 : .35);
    const foco = el.dataset.ficha ? '[data-ficha="' + el.dataset.ficha + '"]' : '[data-montar="' + el.dataset.montar + '"]';
    desenhar();
    // A ficha clicada cai no topo da coluna da cor dela.
    if (el.dataset.ficha) cairFicha(feltro, [...(rodaDe(socket.id)?.querySelectorAll('.pilha-21') || [])].findLast(c => c.dataset.cor === COR_FICHA[el.dataset.ficha]));
    montar.querySelector(foco)?.focus();
  });
  entrada.addEventListener('change', () => tocar(ficha()));

  let periodoRanking = 'temporada', consultaRanking = 0;
  const abasRanking = painelRanking.querySelector('.abas-ranking-21');
  const subtituloRanking = painelRanking.querySelector('.subtitulo-ranking-21');
  const podioPassado = painelRanking.querySelector('.podio-passado-21');
  const valorSinal = n => (n > 0 ? '+' : n < 0 ? '−' : '') + numero(Math.abs(n));

  function carregarRanking(periodo = periodoRanking) {
    periodoRanking = periodo;
    for (const aba of abasRanking.querySelectorAll('[data-periodo]')) {
      aba.setAttribute('aria-selected', String(aba.dataset.periodo === periodo));
    }
    const lista = painelRanking.querySelector('ol');
    lista.replaceChildren();
    lista.setAttribute('aria-busy', 'true');
    subtituloRanking.hidden = podioPassado.hidden = true;
    const vez = ++consultaRanking;
    socket.timeout(5000).emit('ranking-fichas', { periodo }, (erro, resposta) => {
      if (vez !== consultaRanking || painelRanking.hidden) return;
      lista.removeAttribute('aria-busy');
      if (erro || !resposta?.lista) {
        const li = document.createElement('li');
        li.className = 'vazio-21';
        li.textContent = 'O ranking não respondeu.';
        lista.replaceChildren(li);
        return;
      }
      const modo = resposta.periodo || 'carteira';
      if (modo === 'temporada') {
        subtituloRanking.textContent = (resposta.temporada ? `Temporada ${resposta.temporada}` : 'Temporada atual')
          + (resposta.lista[0]?.partes || !resposta.lista.length ? ' · renda, ganhos nas mesas e maior sorte valem até 1.000 pontos cada. Sorte é quantas vezes a aposta voltou, a partir de 100 coins (21 entre amigos e apostas da call não contam)' : ' · lucro + 5% apostado + cassino');
        if (resposta.podio) {
          podioPassado.replaceChildren(...resposta.podio.nomes.map(p => {
            const li = document.createElement('div'), nome = document.createElement('span'); li.setAttribute('role', 'listitem');
            li.innerHTML = medalhasHtml([{ lugar: p.lugar, temporada: resposta.podio.temporada }]).replace(/^<li[^>]*>|<\/li>$/g, '');
            nome.textContent = p.nome; li.title = `${p.lugar}º na Temporada ${resposta.podio.temporada}: ${p.nome}`; li.append(nome);
            return li;
          }));
          podioPassado.hidden = false;
        }
        subtituloRanking.hidden = false;
      } else if (modo === 'semana') {
        subtituloRanking.textContent = 'Semana atual · zera segunda 00h (Brasília)';
        subtituloRanking.hidden = false;
      } else {
        subtituloRanking.textContent = 'Saldo atual de Colheita Coins';
        subtituloRanking.hidden = false;
      }
      if (!resposta.lista.length) {
        const li = document.createElement('li');
        li.className = 'vazio-21';
        li.textContent = modo === 'carteira' ? 'Nenhuma conta no ranking ainda.' : 'Ninguém pontuou neste período ainda.';
        lista.replaceChildren(li);
        return;
      }
      for (const p of resposta.lista) {
        const li = document.createElement('li');
        if (p.voce) li.classList.add('voce');
        if (p.posicao <= 3) li.dataset.podio = p.posicao;
        const pos = document.createElement('span');
        pos.className = 'posicao-21';
        pos.textContent = p.posicao;
        const nome = document.createElement('span');
        nome.className = 'nome-21';
        const tituloNome = document.createElement('span');
        tituloNome.className = 'nome-texto-21';
        tituloNome.textContent = p.nome + (p.voce ? ' (você)' : '');
        nome.append(tituloNome);
        const saldo = document.createElement('span');
        saldo.className = 'saldo-21';
        if (modo !== 'carteira' && p.pontos != null) {
          const detalhe = document.createElement('small');
          detalhe.className = 'detalhe-ranking-21';
          detalhe.textContent = p.partes ? `renda\u00a0${numero(p.partes.renda)} · ganhos\u00a0${numero(p.partes.ganhos)} · sorte\u00a0${numero(p.partes.sorte)}`
            : `apostou ${numero(p.apostado)} · lucro ${valorSinal(p.lucro)} · cassino ${numero(p.cassino)}`;
          if (p.partes) li.title = `Renda: ${numero(p.cassino)} coins · Ganhos nas rodadas vencidas: ${numero(p.ganhos)} · Maior sorte: ${numero(p.sorte / 100)}× a aposta`;
          nome.append(detalhe);
          saldo.textContent = (p.pontos < 0 ? '−' : '') + numero(Math.abs(p.pontos)) + ' pts';
        } else {
          if (p.zerado) {
            const zerou = document.createElement('small');
            zerou.textContent = 'zerou';
            nome.append(zerou);
          }
          saldo.textContent = numero(p.saldo);
        }
        li.append(pos, nome, saldo);
        lista.append(li);
      }
    });
  }

  function abrirRanking(abrir = painelRanking.hidden) {
    painelRanking.hidden = !abrir;
    botaoRanking.setAttribute('aria-expanded', String(abrir));
    if (!abrir) { consultaRanking++; return; }
    carregarRanking(periodoRanking);
  }
  abasRanking.addEventListener('click', ev => {
    const aba = ev.target.closest('[data-periodo]');
    if (!aba || aba.dataset.periodo === periodoRanking) return;
    carregarRanking(aba.dataset.periodo);
  });
  botaoRanking.onclick = () => abrirRanking();
  document.querySelector('#fechar-ranking-21').onclick = () => { abrirRanking(false); botaoRanking.focus(); };
  painelRanking.addEventListener('keydown', ev => { if (ev.key === 'Escape') { abrirRanking(false); botaoRanking.focus(); } });

  const atividades = document.querySelector('#btn-atividades');
  const atividadesLateral = document.querySelector('#atividades-open');
  const ampliar = document.querySelector('#ampliar-21');

  function recolher() {
    if (palco.hidden) return;
    if (document.fullscreenElement === palco) document.exitFullscreen().catch(() => {});
    clearTimeout(revelacao);
    abrirRanking(false);
    feltro.querySelectorAll('.voando-21').forEach(el => el.remove());
    // Fechar é sair do jogo aberto: música, carona e animações param. Antes de esconder, senão o jogo já se acha fechado.
    window.dispatchEvent(new CustomEvent('teletela-aba-jogo', { detail: { jogo: 'salao' } }));
    palco.hidden = true;
    atividades.setAttribute('aria-expanded', 'false');
    atividadesLateral.setAttribute('aria-expanded', 'false');
    restaurarChat?.();
    restaurarChat = null;
    consulta++;
  }

  document.querySelector('#voltar-21').onclick = () => {
    const fora = !canal;
    recolher();
    const retorno = fora ? atividadesLateral : atividades.offsetWidth ? atividades : document.querySelector('#mobile-call-more');
    retorno?.focus();
  };
  ampliar.hidden = !document.fullscreenEnabled;
  ampliar.onclick = async () => {
    try {
      if (document.fullscreenElement === palco) await document.exitFullscreen();
      else await palco.requestFullscreen();
    } catch {
      aviso.textContent = 'A tela cheia está indisponível nesta janela.';
    }
  };
  document.addEventListener('fullscreenchange', () => {
    const rotulo = document.fullscreenElement === palco ? 'Reduzir mesa' : 'Tela cheia';
    ampliar.title = rotulo;
    ampliar.setAttribute('aria-label', rotulo);
  });

  // Se a pessoa ajustar o chat enquanto joga, vale a escolha dela.
  for (const id of ['btn-toggle-chat', 'btn-close-chat']) {
    document.getElementById(id)?.addEventListener('click', () => { restaurarChat = null; });
  }

  atividades.onclick = () => {
    if (!palco.hidden) { recolher(); return; }
    // Sem call abre só o salão: o Seu cassino e a Colheita são da conta, não do canal.
    canal = appState.currentChannelId || null;
    document.querySelector('#voltar-21').textContent = canal ? 'Voltar à call' : 'Fechar';
    restaurarChat = mostrarSala();
    mesa = null;
    numeroMesa = null;
    listaMesas = [];
    abas.hidden = true;
    anterior = null;
    ocupado = false;
    mostrarTitulo('Jogar 21');
    aviso.textContent = 'Abrindo a mesa…';
    entrada.hidden = true;
    fichas.hidden = true;
    montar.hidden = true;
    placar.hidden = true;
    maos.replaceChildren();
    acoes.replaceChildren(); painel.removeAttribute('data-vez');
    palco.hidden = false;
    atividades.setAttribute('aria-expanded', 'true');
    atividadesLateral.setAttribute('aria-expanded', 'true');
    titulo.focus();
    if (canal) enviar('ver');
  };
  // Fim do resultado: as cartas voltam pro monte e as fichas que ficaram nos círculos
  // vão pra placa de cada um. Depois a mesa é redesenhada vazia.
  function limparMesa(depois) {
    const origem = monte.getBoundingClientRect();
    const cartas = [...maos.querySelectorAll('.carta-21')];
    cartas.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      el.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .7 },
        { transform: `translate(${origem.left + origem.width / 2 - r.left - r.width / 2}px, ${origem.top + origem.height / 2 - r.top - r.height / 2}px)`, opacity: 0 }],
      { duration: 380, delay: i * 35, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' });
    });
    for (const roda of maos.querySelectorAll('.aposta-21')) {
      const valor = Number(roda.querySelector('small')?.textContent.replace(/\D/g, ''));
      if (valor) voarFichas(roda, roda.closest('.lugar-21')?.querySelector('.placa-21'), valor);
      roda.replaceChildren();
    }
    tocar('leque', 0, .4);
    limpando = setTimeout(depois, 420 + cartas.length * 35);
  }
  socket.on('mesa-21', dados => {
    if (!palco.hidden && dados.canal === canal && canal === appState.currentChannelId) {
      // Outra mesa na frente: desenha sem animar o que já estava nela.
      const trocou = (dados.numero ?? null) !== numeroMesa;
      numeroMesa = dados.numero ?? null;
      listaMesas = dados.mesas || [];
      if (trocou) { anterior = dados.mesa; montando = []; }
      const limpou = !trocou && mesa?.fase === 'resultado' && dados.mesa?.fase === 'espera' && dados.mesa.rodada === mesa.rodada;
      clearTimeout(limpando);
      mesa = dados.mesa;
      if (dados.carteira) novaCarteira(dados.carteira);
      if (limpou) montando = [];
      if (limpou && !semMovimento.matches) limparMesa(() => {
        desenhar();
        // Enquanto todo mundo monta a aposta, a banca embaralha o monte.
        embaralharMonte(monte);
        tocar('embaralhar', 0, .5);
        embaralhado = true;
      });
      else desenhar();
    }
  });
  socket.on('disconnect', recolher);
  atividadesLateral.onclick = () => atividades.onclick();
  return {
    recolher,
    sincronizar() {
      if (canal !== appState.currentChannelId || appState.browsingHome) recolher();
    }
  };
}
