import { randomInt, randomUUID } from 'node:crypto';
import { BancaStore } from './banca-store.js';
import { FichasStore, VALORES_FICHA, MENOR_FICHA } from './fichas-store.js';

// 21 de cara: ás + carta de 10 nas duas primeiras cartas.
export const natural = cartas => cartas.length === 2 && pontos(cartas) === 21;

export function pontos(cartas) {
  let total = 0, ases = 0;
  for (const carta of cartas) {
    const valor = carta.slice(0, -1);
    if (valor === 'A') ases++;
    total += valor === 'A' ? 1 : Number(valor) || 10;
  }
  return total + (ases && total <= 11 ? 10 : 0);
}

function embaralhar() {
  const cartas = [];
  for (let baralho = 0; baralho < 2; baralho++) {
    for (const naipe of '♠♥♦♣') {
      for (const valor of 'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')) cartas.push(valor + naipe);
    }
  }
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }
  return cartas;
}

const soma = lista => lista.reduce((a, b) => a + b, 0);
const totalPilha = pilha => pilha.reduce((a, [valor, n]) => a + valor * n, 0);

// A aposta chega como a pilha que a pessoa montou: [valor da ficha, quantas], na ordem.
// Contada, não ficha por ficha: um all-in de 2 bilhões em fichas de 100 eram 20 milhões
// de itens e a mensagem derrubava a conexão. A lista solta (app antigo) ainda vale.
function lerPilha(pilha) {
  if (!Array.isArray(pilha) || !pilha.length || pilha.length > 300) return null;
  const levas = pilha.map(item => typeof item === 'number' ? [item, 1] : item);
  const ok = levas.every(l => Array.isArray(l) && l.length === 2 && VALORES_FICHA.includes(l[0]) && Number.isSafeInteger(l[1]) && l[1] >= 1);
  return ok && Number.isSafeInteger(totalPilha(levas)) ? levas.map(l => [...l]) : null;
}

// Depois do resultado, o placar fica uns segundos na tela e a mesa se limpa sozinha;
// só aí se monta a aposta da próxima rodada.
export const PAUSA_RESULTADO = 5000;
export const MAX_MESAS = 4;
// A tela só mostra o placar depois que a banca compra as cartas dela, uma a uma
// (mesmos tempos de public/vinte-e-um.js); a pausa conta a partir daí.
export function tempoDoResultado(mesa) {
  if (mesa.modo !== 'banca') return 450 + PAUSA_RESULTADO;
  const compras = mesa.banca.length - 2;
  return (compras > 0 ? 700 + (compras - 1) * 650 : 0) + 550 + PAUSA_RESULTADO;
}
const relogioReal = { setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; }, clearTimeout };

export function criarMesas21({ io, channels, novoBaralho = embaralhar, fichas = new FichasStore(), lucroBanca = new BancaStore(), placar = null, relogio = relogioReal, aoApostar = () => {}, aoAcertar = () => {} }) {
  // Até MAX_MESAS mesas por canal (alguém parado numa não trava o jogo dos outros).
  // Chave "canal#número"; cada pessoa senta em uma só e vê a que escolheu nas abas.
  const mesas = new Map();
  const usuarios = new Map(); // socket.id -> { chave, nome }
  const vendo = new Map(); // socket.id -> número da mesa aberta (0 = tela de abrir uma nova)
  const chaveMesa = (canal, n) => canal + '#' + n;
  const mesasDo = canal => Array.from({ length: MAX_MESAS }, (_, i) => mesas.get(chaveMesa(canal, i + 1))).filter(Boolean);
  const sentadoEm = (canal, id) => mesasDo(canal).find(m => m.pessoas.has(id));
  // A que a pessoa pediu; senão a que ela senta; senão a primeira aberta; senão a tela de abrir.
  function numeroVisto(canal, id) {
    const v = vendo.get(id);
    if (v === 0 || mesas.has(chaveMesa(canal, v))) return v;
    return sentadoEm(canal, id)?.numero ?? mesasDo(canal)[0]?.numero ?? 0;
  }
  const saldo = p => fichas.pegar(p.chave, p.nome).saldo;

  function distribuirCartas(mesa, baralho) {
    mesa.rodada = randomUUID();
    mesa.fase = 'jogando';
    mesa.baralho = baralho;
    mesa.banca = mesa.modo === 'banca' ? mesa.baralho.splice(-2) : [];
    mesa.pote = 0;
    const pessoas = new Set([...mesa.pessoas.values()].filter(p => p.chave).map(p => p.chave)).size;
    for (const p of mesa.pessoas.values()) {
      p.aposta = mesa.fichas ? totalPilha(p.pilha) : 0;
      fichas.mover(p.chave, -p.aposta);
      // fama do 21 no Seu cassino: só contra a banca (entre amigos dava pra combinar)
      if (mesa.modo === 'banca' && p.aposta) aoApostar(p.chave, 'vinte', p.aposta, { pessoas });
      mesa.pote += p.aposta;
      p.confirmou = false;
      p.cartas = mesa.baralho.splice(-2);
      p.parou = pontos(p.cartas) === 21;
      p.resultado = '';
      p.ganho = 0;
      p.dobrou = false;
      p.segunda = null;
    }
  }
  // Mão da vez de uma pessoa: a primeira, depois a segunda (se dividiu); null quando acabou.
  const maoDaVez = p => !p.parou ? p : p.segunda && !p.segunda.parou ? p.segunda : null;

  function concluir(mesa) {
    if (mesa.fase !== 'jogando') return;
    const pessoas = [...mesa.pessoas.values()];
    const abandono = mesa.modo === 'amigos' && pessoas.length < 2;
    if (!abandono && pessoas.some(maoDaVez)) return;
    mesa.fase = 'resultado';
    const banca = mesa.modo === 'banca';
    if (banca) while (pontos(mesa.banca) < 17) mesa.banca.push(mesa.baralho.pop());
    const totais = pessoas.map(p => pontos(p.cartas)).filter(v => v <= 21);
    const melhor = banca ? pontos(mesa.banca) : Math.max(...totais);
    // Como no cassino: 21 de cara ganha de qualquer outro 21, e o da banca leva quem não tem
    const bancaNatural = banca && natural(mesa.banca);
    // Mão dividida não vale 21 de cara (paga 1:1), como no cassino.
    for (const p of pessoas) for (const h of [p, p.segunda].filter(Boolean)) {
      const valor = pontos(h.cartas);
      const meuNatural = banca && !p.segunda && natural(h.cartas);
      if (abandono && valor <= 21) h.resultado = 'Ganhou por desistência';
      else if (valor > 21) h.resultado = 'Estourou';
      else if (meuNatural !== bancaNatural) h.resultado = meuNatural ? 'Ganhou' : 'Perdeu';
      else if (banca && valor === melhor) h.resultado = 'Empatou';
      else if (banca ? melhor > 21 || valor > melhor : valor === melhor) h.resultado = 'Ganhou';
      else h.resultado = 'Perdeu';
    }
    const vencedores = pessoas.filter(p => p.resultado.startsWith('Ganhou'));
    if (banca) {
      // 21 de cara paga 3:2 (fichas inteiras: a fração fica com a banca)
      for (const p of pessoas) for (const h of [p, p.segunda].filter(Boolean)) {
        h.ganho = h.resultado === 'Empatou' ? h.aposta : h.resultado !== 'Ganhou' ? 0
          : !p.segunda && natural(h.cartas) ? h.aposta + Math.ceil(h.aposta * 3 / 2 / 5) * 5 : 2 * h.aposta;
      }
    } else {
      // Entre amigos o pote vai pros vencedores na proporção do que cada um apostou.
      // Todo mundo estourou: não tem vencedor, e cada um recebe de volta o que pôs.
      const recebem = vencedores.length ? vencedores : pessoas;
      // Partes de 5 em 5: a sobra vai pelos assentos, de 5 em 5 (o que não fecha 5, de 1 em 1).
      // Sem aposta de ninguém, divide igual.
      const base = soma(recebem.map(p => p.aposta));
      let pago = 0;
      for (const p of recebem) {
        p.ganho = base === mesa.pote ? p.aposta : Math.floor((base ? mesa.pote * p.aposta / base : mesa.pote / recebem.length) / 5) * 5;
        pago += p.ganho;
      }
      for (let i = 0; pago < mesa.pote; i = (i + 1) % recebem.length) { const d = mesa.pote - pago >= 5 ? 5 : 1; recebem[i].ganho += d; pago += d; }
    }
    let pago = 0;
    for (const p of pessoas) {
      const aposta = p.aposta + (p.segunda?.aposta || 0);
      const ganho = p.ganho + (p.segunda?.ganho || 0);
      fichas.mover(p.chave, ganho);
      if (mesa.fichas && (aposta || ganho)) aoAcertar(p.chave, banca ? 'vinte' : 'vinte-amigos', aposta, ganho);
      pago += ganho;
    }
    if (banca) lucroBanca.registrar('vinte', mesa.pote - pago);
    relogio.clearTimeout(mesa.limpeza);
    mesa.limpeza = relogio.setTimeout(() => limpar(mesa), tempoDoResultado(mesa));
  }

  // Recolhe cartas e fichas da rodada que acabou. Cada um monta a aposta de novo.
  function limpar(mesa) {
    if (mesas.get(mesa.chave) !== mesa || mesa.fase !== 'resultado') return;
    mesa.fase = 'espera';
    mesa.banca = [];
    mesa.pote = 0;
    for (const p of mesa.pessoas.values()) Object.assign(p, { cartas: [], pilha: [], aposta: 0, ganho: 0, parou: false, resultado: '', confirmou: false, segunda: null });
    atualizar(mesa.canal);
  }

  function estado(canal, id) {
    const eu = usuarios.get(id);
    const carteira = eu?.chave ? fichas.resumo(eu.chave, eu.nome) : null;
    const numero = numeroVisto(canal, id);
    const mesa = mesas.get(chaveMesa(canal, numero));
    // Resumo de todas as mesas do canal, pras abas e pro salão.
    const lista = mesasDo(canal).map(m => ({ numero: m.numero, modo: m.modo, fase: m.fase, fichas: m.fichas, pessoas: m.pessoas.size, voce: m.pessoas.has(id) }));
    if (!mesa) return { mesa: null, numero: 0, mesas: lista, carteira };
    const revelar = mesa.fase === 'resultado';
    return {
      carteira, numero, mesas: lista,
      mesa: {
        numero, fichas: mesa.fichas, pote: mesa.pote, modo: mesa.modo, fase: mesa.fase, rodada: mesa.rodada,
        lucroBanca: mesa.modo === 'banca' ? lucroBanca.resumo('vinte') : null,
        pontosBanca: revelar && mesa.banca.length ? pontos(mesa.banca) : null,
        banca: mesa.banca.map((c, i) => i === 0 || revelar ? c : null),
        pessoas: [...mesa.pessoas.values()].map(p => {
          const visivel = revelar || p.id === id;
          const s = p.segunda;
          // aposta, ganho, resultado e pilha somam as duas mãos (a tela anima as fichas pelo total);
          // a segunda mão vai à parte, e maoAposta é a aposta só da primeira.
          const aposta = p.aposta + (s?.aposta || 0), ganho = p.ganho + (s?.ganho || 0);
          const resultado = !s || !p.resultado || !s.resultado ? p.resultado
            : p.resultado === 'Estourou' && s.resultado === 'Estourou' ? 'Estourou'
            : ganho > aposta ? 'Ganhou' : ganho === aposta ? 'Empatou' : 'Perdeu';
          return { id: p.id, nome: p.nome, saldo: mesa.fichas ? saldo(p) : null, dobrou: Boolean(p.dobrou || s?.dobrou), confirmou: p.confirmou,
            pilha: p.confirmou || p.aposta ? [...p.pilha, ...(s?.pilha || [])] : [],
            aposta, ganho, maoAposta: p.aposta, cartas: p.cartas.map(c => visivel ? c : null),
            pontos: visivel ? pontos(p.cartas) : null, parou: !maoDaVez(p), resultado,
            segunda: s && { cartas: s.cartas.map(c => visivel ? c : null), pontos: visivel ? pontos(s.cartas) : null, aposta: s.aposta,
              parou: s.parou, dobrou: Boolean(s.dobrou), resultado: s.resultado, ganho: s.ganho, primeira: p.resultado, ganhoPrimeira: p.ganho },
            naSegunda: Boolean(s && p.parou && !s.parou) };
        })
      }
    };
  }
  function atualizar(canal) {
    for (const id of channels.get(canal)?.users.keys() || []) {
      io.sockets.sockets.get(id)?.emit('mesa-21', { canal, ...estado(canal, id) });
    }
  }
  function levantar(mesa, id) {
    const saiu = mesa?.pessoas.get(id);
    if (!mesa?.pessoas.delete(id)) return;
    if (mesa.fase === 'jogando' && mesa.fichas && saiu) {
      const aposta = saiu.aposta + (saiu.segunda?.aposta || 0);
      if (aposta) aoAcertar(saiu.chave, 'vinte', aposta, 0);
    }
    if (mesa.fase !== 'jogando') for (const p of mesa.pessoas.values()) p.confirmou = false;
    if (!mesa.pessoas.size) {
      // O último jogador saiu durante a rodada e deixou o pote inteiro na mesa.
      if (mesa.modo === 'banca' && mesa.fase === 'jogando') lucroBanca.registrar('vinte', mesa.pote);
      relogio.clearTimeout(mesa.limpeza);
      mesas.delete(mesa.chave);
    }
    else concluir(mesa);
    atualizar(mesa.canal);
  }
  // Saiu do canal: levanta da mesa em que estava e esquece a aba aberta.
  function sair(canal, id) {
    vendo.delete(id);
    levantar(sentadoEm(canal, id), id);
  }
  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    const lugar = chave || user.accessId || socket.id;
    socket.on('ranking-fichas', (pedido, cb) => {
      if (typeof pedido === 'function') { cb = pedido; pedido = null; }
      if (typeof cb !== 'function') return;
      if (chave) fichas.pegar(chave, user.name);
      const periodo = pedido && typeof pedido === 'object' && ['temporada', 'semana', 'carteira'].includes(pedido.periodo)
        ? pedido.periodo : 'carteira';
      if (periodo === 'carteira' || !placar) {
        return cb({ periodo: 'carteira', lista: fichas.ranking(chave) });
      }
      cb({
        periodo,
        temporada: placar.temporada(),
        semana: placar.semanaAtual(),
        podio: periodo === 'temporada' ? placar.podioPassado() : null,
        lista: placar.ranking(periodo, chave),
      });
    });
    socket.on('disconnect', () => { usuarios.delete(socket.id); vendo.delete(socket.id); });
    socket.on('jogar-21', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      usuarios.set(socket.id, { chave, nome: user.name });
      const canal = user.channelId;
      if (!canal || canal !== pedido?.canal || !channels.get(canal)?.users.has(socket.id)) return cb({ erro: 'Entre no canal de voz.' });
      // Sem "mesa" (versão antiga do app, salão): segue a aba que já estava aberta.
      if (Number.isInteger(pedido.mesa) && pedido.mesa >= 0 && pedido.mesa <= MAX_MESAS) vendo.set(socket.id, pedido.mesa);
      let mesa = mesas.get(chaveMesa(canal, numeroVisto(canal, socket.id)));
      const { acao, modo } = pedido;
      if (acao === 'ver') return cb(estado(canal, socket.id));
      const comFichas = mesa ? mesa.fichas : pedido.fichas !== false;
      if (comFichas && !chave && ['criar', 'entrar'].includes(acao)) {
        return cb({ erro: 'Entre na sua conta pra jogar valendo coins.' });
      }
      const outra = sentadoEm(canal, socket.id);
      if (['criar', 'entrar'].includes(acao) && outra && outra !== mesa) return cb({ erro: `Você já está na mesa ${outra.numero}. Saia dela antes.` });
      if (acao === 'criar') {
        if (mesa || !['banca', 'amigos'].includes(modo)) return cb({ erro: 'Escolha uma mesa disponível.' });
        const numero = Array.from({ length: MAX_MESAS }, (_, i) => i + 1).find(n => !mesas.has(chaveMesa(canal, n)));
        if (!numero) return cb({ erro: `Já tem ${MAX_MESAS} mesas abertas nesta call.` });
        mesa = { canal, numero, chave: chaveMesa(canal, numero), fichas: pedido.fichas !== false, pote: 0, modo, fase: 'espera', rodada: randomUUID(), banca: [], pessoas: new Map() };
        mesas.set(mesa.chave, mesa);
        vendo.set(socket.id, numero);
      } else if (!mesa || pedido.rodada !== mesa.rodada) return cb({ erro: 'A mesa mudou. Confira a rodada atual.' });
      const pessoa = mesa.pessoas.get(socket.id);
      const minimo = mesa.modo === 'amigos' ? 2 : 1;
      if (['criar', 'entrar'].includes(acao) && !pessoa && mesa.fase !== 'jogando' && mesa.pessoas.size < 8) {
        if ([...mesa.pessoas.values()].some(p => p.chave === lugar)) return cb({ erro: 'Você já ocupa um lugar nesta mesa.' });
        if (mesa.fichas && fichas.pegar(chave, user.name).saldo < MENOR_FICHA) {
          if (!mesa.pessoas.size) mesas.delete(mesa.chave);
          return cb({ erro: 'Seus coins acabaram. Junte mais no Seu cassino.' });
        }
        for (const p of mesa.pessoas.values()) p.confirmou = false;
        mesa.pessoas.set(socket.id, { chave: lugar, confirmou: false, pilha: [], aposta: 0, ganho: 0, id: socket.id, nome: user.name, cartas: [], parou: false, resultado: '' });
      } else if (acao === 'sair' && pessoa) {
        levantar(mesa, socket.id);
        return cb({});
      } else if (acao === 'iniciar' && pessoa && mesa.fase === 'espera' && mesa.pessoas.size >= minimo) {
        if (mesa.fichas) {
          const pilha = lerPilha(pedido.pilha);
          if (!pilha) return cb({ erro: 'Monte a aposta com os coins.' });
          if (totalPilha(pilha) > saldo(pessoa)) return cb({ erro: 'Você não tem coins para essa aposta.' });
          pessoa.pilha = pilha;
          pessoa.confirmou = true;
        }
        const jogadores = [...mesa.pessoas.values()].filter(p => !mesa.fichas || saldo(p) >= MENOR_FICHA);
        if (jogadores.length < minimo) {
          pessoa.confirmou = false;
          return cb({ erro: 'Aguarde outro jogador com coins.' });
        }
        // A aposta só sai da carteira ao dar as cartas. Quem confirmou e gastou os coins em
        // outro jogo enquanto esperava perde a confirmação; antes a carteira só ia a zero e a
        // aposta inteira valia (e pagava) assim mesmo.
        for (const p of jogadores) if (mesa.fichas && p.confirmou && totalPilha(p.pilha) > saldo(p)) p.confirmou = false;
        if (mesa.fichas && !pessoa.confirmou) return cb({ erro: 'Você não tem coins para essa aposta.' });
        if (!mesa.fichas || jogadores.every(p => p.confirmou)) {
          // Quem ficou sem fichas pode acompanhar o resultado antes da próxima rodada.
          for (const p of mesa.pessoas.values()) if (!jogadores.includes(p)) mesa.pessoas.delete(p.id);
          distribuirCartas(mesa, novoBaralho());
        }
      } else if (acao === 'cancelar' && pessoa?.confirmou && mesa.fase === 'espera') {
        pessoa.confirmou = false;
      } else if (acao === 'dividir' && pessoa && maoDaVez(pessoa) === pessoa && !pessoa.segunda && mesa.fase === 'jogando' && mesa.modo === 'banca'
        && pessoa.cartas.length === 2 && pontos([pessoa.cartas[0]]) === pontos([pessoa.cartas[1]]) && pedido.quantidade === 2) {
        // Dividir par (cartas do mesmo valor): cada uma vira uma mão com a mesma aposta e
        // ganha mais uma carta. Uma divisão só; par de ases recebe uma carta cada e para.
        if (mesa.fichas) {
          if (saldo(pessoa) < pessoa.aposta) return cb({ erro: 'Você não tem coins para dividir.' });
          fichas.mover(pessoa.chave, -pessoa.aposta);
          aoApostar(pessoa.chave, 'vinte', pessoa.aposta, { mesmaMao: true });
          mesa.pote += pessoa.aposta;
        }
        const ases = pessoa.cartas[0].startsWith('A');
        const segunda = { cartas: [pessoa.cartas.pop(), mesa.baralho.pop()], aposta: pessoa.aposta, pilha: [...pessoa.pilha], parou: false, dobrou: false, resultado: '', ganho: 0 };
        pessoa.cartas.push(mesa.baralho.pop());
        pessoa.parou = ases || pontos(pessoa.cartas) >= 21;
        segunda.parou = ases || pontos(segunda.cartas) >= 21;
        pessoa.segunda = segunda;
      } else if (acao === 'dobrar' && pessoa && maoDaVez(pessoa) && mesa.fase === 'jogando' && mesa.modo === 'banca' && maoDaVez(pessoa).cartas.length === 2 && pedido.quantidade === 2) {
        // Dobrar: a aposta da mão da vez dobra e vem só mais uma carta (vale depois de dividir)
        const mao = maoDaVez(pessoa);
        if (mesa.fichas) {
          if (saldo(pessoa) < mao.aposta) return cb({ erro: 'Você não tem coins para dobrar.' });
          fichas.mover(pessoa.chave, -mao.aposta);
          aoApostar(pessoa.chave, 'vinte', mao.aposta, { mesmaMao: true });
          mesa.pote += mao.aposta;
          mao.aposta *= 2;
          mao.pilha = [...mao.pilha, ...mao.pilha];
        }
        mao.dobrou = true;
        mao.cartas.push(mesa.baralho.pop());
        mao.parou = true;
      } else if (pessoa && maoDaVez(pessoa) && mesa.fase === 'jogando' && ['pedir', 'parar'].includes(acao) && pedido.quantidade === maoDaVez(pessoa).cartas.length) {
        const mao = maoDaVez(pessoa);
        if (acao === 'pedir') mao.cartas.push(mesa.baralho.pop());
        mao.parou = acao === 'parar' || pontos(mao.cartas) >= 21;
      } else return cb({ erro: 'Essa jogada está indisponível.' });
      concluir(mesa);
      atualizar(canal);
      cb({});
    });
  }
  // Virada da temporada ou servidor fechando: a rodada para e as fichas voltam pra carteira.
  function encerrarRodadas() {
    for (const mesa of [...mesas.values()]) {
      if (mesa.fase !== 'jogando' || !mesa.fichas) continue;
      for (const p of mesa.pessoas.values()) fichas.mover(p.chave, p.aposta + (p.segunda?.aposta || 0));
      mesa.fase = 'resultado';
      limpar(mesa);
    }
  }
  // Depois de um reset do dono, as mesas abertas mostram o saldo novo.
  function atualizarTodas() { for (const canal of new Set([...mesas.values()].map(m => m.canal))) atualizar(canal); }
  return { conectar, sair, atualizarTodas, encerrarRodadas };
}
