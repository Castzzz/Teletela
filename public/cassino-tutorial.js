// Tutorial do Seu cassino: um só pro cassino e pra fazenda. O Doorman conduz, um holofote mostra onde
// clicar e a pessoa joga de verdade. Depois vêm as dicas na hora certa (uma por vez, sem travar nada)
// e o Caderninho (botão "?"), que guarda tudo pra reler. O que mexe na conta está em R.acoes.tutorial.
import * as R from './cassino-regras.js';
import { sprite } from './cassino-clicker-arte.js';

const K = R.CK;
const visivel = el => { if (!el || el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; };

// Cada dica aparece uma vez, quando a situação acontece. Sem "quando" ela só mora no Caderninho.
// alvo: o que o holofote mostra; loja: aba que o "Me mostra" abre; cena: onde fica; solta: aparece em
// qualquer lugar, sem holofote. Os grupos são as colunas do Caderninho: mesma quantidade em cada um.
const DICAS = [
  // Cassino
  { id: 'alavanca', grupo: 'Cassino', titulo: 'Alavanca', cena: 'cassino', alvo: '.ck-slot', texto: 'Cada puxada dá F$ na hora. Saiu 7-7-7, paga mais e ainda adianta a fazenda.' },
  { id: 'cliente', grupo: 'Cassino', titulo: 'Clientes especiais', cena: 'cassino', alvo: '.ck-chamado', caderno: `De vez em quando entra alguém especial no salão. O balão diz o que ele dá, e clicar resolve. Cada um tem os prêmios inteiros dele por dia, então atender um não gasta a vez do outro.`, texto: `Tem cliente te chamando! O balão diz o que ele dá: clica antes que vá embora.`,
    quando: () => true },
  { id: 'melhoria', grupo: 'Cassino', titulo: 'Melhorias', cena: 'cassino', alvo: '.ck-up-slot.pode', caderno: 'Ficam logo acima dos jogos. A maioria faz um jogo render o dobro, então vale quase sempre.', texto: 'Essa melhoria já cabe no bolso. A maioria faz um jogo render o dobro, então vale quase sempre.',
    quando: () => true },
  { id: 'marcos', grupo: 'Cassino', titulo: 'Quantidade dobra', cena: 'cassino', alvo: '.ck-marco-linha', texto: 'Ter 25, 50, 100 do mesmo jogo dobra o que ele rende. A barrinha mostra quanto falta.',
    quando: e => Object.values(e.clicker.maq).some(n => n >= 15) },
  { id: 'supervisor', grupo: 'Cassino', titulo: 'Supervisor', cena: 'cassino', loja: 'maquinas', alvo: '[data-ck-ger]:not([aria-disabled="true"])', texto: 'Com um supervisor o jogo continua faturando com você fora. Dá pra contratar o primeiro na Loja, em Jogos.',
    quando: (e, x) => K.IDS.some(id => e.clicker.maq[id] > 0 && !e.clicker.ger[id] && K.custoGerente(id) <= x.fat) },
  { id: 'andar', grupo: 'Cassino', titulo: 'Andares', cena: 'cassino', alvo: '.ck-elevador', caderno: 'O prédio tem quatro andares, cada um com jogos que rendem muito mais que os de baixo. Você compra com F$ e troca de andar pelo elevador.', texto: 'O prédio tem mais andares, cada um com jogos que rendem muito mais. Você já tá quase abrindo o próximo!',
    quando: (e, x) => { const a = K.proximoAndar(e.clicker); return Boolean(a) && x.fat >= a.custo * .5; } },
  { id: 'fila', grupo: 'Cassino', titulo: 'Fila na porta', cena: 'cassino', alvo: '.ck-placar', caderno: 'Ficou 4 horas ou mais fora? Cada hora vira 15 minutos rendendo o dobro na volta, até 6 horas.', texto: 'Enquanto você esteve fora juntou fila na porta. Agora tudo rende o dobro por um tempo, aproveita!',
    quando: (e, x) => K.temFila(e.clicker, x.t) },
  { id: 'arrumar', grupo: 'Cassino', titulo: 'Arrumar o salão', cena: 'cassino', alvo: '.cassino-editar', texto: 'Em Editar você arrasta as mesas. Cada jogo tem um lugar preferido que dá bônus, e a dica aparece ali mesmo.',
    quando: e => K.IDS.filter(id => e.clicker.maq[id] > 0).length >= 3 },
  { id: 'fama', grupo: 'Cassino', titulo: 'Fama das mesas', cena: 'cassino', loja: 'maquinas', alvo: '.loja-fama', texto: 'Apostar coins de verdade num jogo dá fama pra ele aqui. São 5 estrelas, e depois disso a casa toda rende mais, sem limite.',
    quando: e => K.andarAberto(e.clicker, 'a1') },
  { id: 'bonus', grupo: 'Cassino', titulo: 'Bônus do dia', cena: 'cassino', loja: 'cambio', alvo: '[data-ck-bonus-dia]', texto: 'Com o Poker VIP você troca F$ por um bônus nos Portais ou nos Paraguaios, uma vez por dia.',
    quando: e => R.bonusDiaLiberado(e) },
  // Fazenda
  { id: 'plantar', grupo: 'Fazenda', titulo: 'Plantar e colher', cena: 'roca', alvo: '.cassino-fazenda-canteiros', texto: 'Toque na terra, escolha a semente e volte quando crescer. Segure e arraste pra colher vários de uma vez. Colheu, ele planta de novo sozinho.' },
  { id: 'marco', grupo: 'Fazenda', titulo: 'Marcos', cena: 'roca', alvo: '.faz-hud-tl:not([hidden]), .faz-com-menu .fz-marco', texto: 'Essa é a lista pro próximo Marco. Cada Marco libera plantas, bichos e fábricas novas.',
    quando: e => (e.stats?.colheitas || 0) >= 6 },
  { id: 'moinho', grupo: 'Fazenda', titulo: 'Fábricas', cena: 'roca', loja: 'construcoes', alvo: '.cassino-loja-lista .loja-item, .cassino-loja-lista li', caderno: 'Fábrica transforma colheita em coisa que vale bem mais no bar. O Moinho é a primeira.', texto: 'Dá pra construir o Moinho! Fábrica transforma colheita em coisa que vale bem mais no bar.',
    quando: (e, x) => !e.fabricas?.moinho && x.saldo >= R.FABRICAS.moinho.custo && (e.stats?.colheitas || 0) >= 8 },
  { id: 'bicho', grupo: 'Fazenda', titulo: 'Bichos', cena: 'roca', loja: 'bichos', caderno: 'Bicho alimentado com ração produz sozinho. O Moinho é quem faz a ração.', texto: 'Com o Moinho fazendo ração, já dá pra criar galinha. Bicho alimentado produz sozinho.',
    quando: e => Boolean(e.fabricas?.moinho) && !e.bichos?.galinha?.length },
  { id: 'freguesia', grupo: 'Fazenda', titulo: 'Barraquinha', cena: 'roca', alvo: '.faz-obj[data-faz-tipo="barraquinha"]', texto: 'O número em cima da barraca é gente querendo comprar. Entregue o que pedem e ganhe coins.',
    quando: e => (e.stats?.colheitas || 0) >= 12 },
  { id: 'vila', grupo: 'Fazenda', titulo: 'Vila', cena: 'roca', alvo: '.cassino-vila-widget', texto: 'A Vila é de todo mundo. Todo mundo ajuda na obra, e cada uma que fica pronta dá bônus pra todos e abre caminho pros próximos Marcos.',
    quando: e => R.marcoFazenda(e) >= 2 },
  { id: 'jornal', grupo: 'Fazenda', titulo: 'Jornal', cena: 'roca', alvo: '.cassino-abrir-jornal', texto: 'No Jornal você vê o que os amigos estão vendendo e quem precisa de ajuda.',
    quando: e => R.marcoFazenda(e) >= 2 && (e.stats?.colheitas || 0) >= 45 },
  { id: 'celeiro', grupo: 'Fazenda', titulo: 'Celeiro', cena: 'roca', alvo: '.faz-obj[data-faz-tipo="celeiro"]', texto: 'O celeiro guarda a sua colheita. Cheio, o que sobra é vendido na hora e bem barato. Dá pra aumentar ele na Loja.',
    quando: e => (e.stats?.colheitas || 0) >= 20 },
  { id: 'carga', grupo: 'Fazenda', titulo: 'Carga', cena: 'roca', alvo: '.faz-obj[data-faz-tipo="barraquinha"]', texto: 'Na aba Carga da Barraquinha você enche caixas pra despachar. Paga bem e conta pros Marcos. Faltou algo? Peça ajuda no "!" e um amigo completa.',
    quando: e => R.marcoFazenda(e) >= 2 && !e.stats?.cargas },
  { id: 'pomar', grupo: 'Fazenda', titulo: 'Pomar', cena: 'roca', loja: 'pomar', alvo: '#loja-sec-pomar', caderno: 'Libera no Marco 3. Cada árvore dá fruta 3 vezes sem replantar. Depois murcha, e um amigo pode reviver ela.', texto: 'O Pomar abriu! Cada árvore dá fruta 3 vezes sem replantar. Depois murcha, e um amigo pode reviver ela.',
    quando: e => R.marcoFazenda(e) >= 3 && !e.arvores?.length },
  // Dinheiro
  { id: 'cofre', grupo: 'Dinheiro e bônus', titulo: 'Cofre', alvo: '.cassino-coletar', texto: 'O bar enche o cofre de coins. Clica nele pra pegar: cheio, ele para de juntar.',
    quando: (e, x) => x.cofre >= .5 },
  { id: 'cardapio', grupo: 'Dinheiro e bônus', titulo: 'Cardápio do bar', cena: 'cassino', alvo: '.ck-sin-chip[data-ck-cardapio]', texto: 'Mais itens no cardápio fazem o cassino render mais, e cada andar tem suas comidas favoritas.',
    quando: e => Object.keys(e.despensa || {}).some(id => e.despensa[id] >= 1) },
  { id: 'cambio', grupo: 'Dinheiro e bônus', titulo: 'Câmbio', cena: 'cassino', loja: 'cambio', alvo: '[data-ck-cambio]', texto: 'Na aba Economia o F$ vira coins. As primeiras trocas do dia são as mais baratas, faça sempre que der.',
    quando: (e, x) => K.comprasHoje(e.clicker, R.diaDe(x.t)) === 0 && x.fat >= 5000 },
  { id: 'patrocinio', grupo: 'Dinheiro e bônus', titulo: 'Patrocínios', cena: 'cassino', loja: 'cambio', alvo: '[data-ck-pat]', texto: 'O F$ do cassino também acelera a fazenda: planta mais rápida, fábrica em turno extra e entrega pagando mais.',
    quando: (e, x) => R.marcoFazenda(e) >= 2 && Object.keys(R.PATROCINIOS).some(id => R.custoPatrocinio(e, id, x.t) <= x.fat * .3) },
  { id: 'estrelas', grupo: 'Dinheiro e bônus', titulo: 'Estrelas', cena: 'cassino', loja: 'estrelas', alvo: '.arv-janela', caderno: 'Você ganha no fim de cada temporada. Na árvore elas viram bônus que continuam valendo nas próximas.', texto: 'Você tem estrela sobrando! Na árvore ela vira bônus que continua valendo nas próximas temporadas.',
    quando: e => e.estrelas > 0 },
  { id: 'amigos', grupo: 'Dinheiro e bônus', titulo: 'Amigos', alvo: '[data-cena-aba="amigos"]', texto: 'Visite um amigo e ajude: os dois ganham coins, uma vez por dia com cada um.',
    quando: e => (e.clicker.stats.dias || 0) >= 2 },
  { id: 'vales', grupo: 'Dinheiro e bônus', titulo: 'Vales', cena: 'roca', solta: true, alvo: '.faz-obj[data-faz-tipo="correio"]', caderno: 'Você ganha vales ajudando os amigos. No Correio eles viram pacotes com coins, materiais e turbo. Também servem pra contratar os Mestres das fábricas.', texto: 'Esses vales que te dei são de agradecimento: você ganha mais ajudando os amigos. No Correio da fazenda eles viram pacotes, e com 2 já dá pra pagar a parte em vales do primeiro Mestre.',
    quando: e => e.vales > 0 },
  { id: 'missao', grupo: 'Dinheiro e bônus', titulo: 'Missão do dia', cena: 'cassino', alvo: '.ck-missao', texto: `Todo dia tem uma missão nova pra fazer nos jogos. Cumpriu, ganha uma hora de produção em F$ (no começo da temporada, no máximo ${Math.round(R.MISSAO.teto * 100)}% do que a casa já faturou).`,
    quando: (e, x) => K.andarAberto(e.clicker, 'a1') && !R.verMissao(e, x.t).pronta },
  { id: 'diaria', grupo: 'Dinheiro e bônus', titulo: 'Presente diário', cena: 'roca', alvo: '.cassino-checkin-btn', texto: 'Entre todo dia e pegue o presente do calendário da fazenda. No dia 7 tem um baú.' },
  { id: 'equipe', grupo: 'Dinheiro e bônus', titulo: 'Equipe', cena: 'cassino', loja: 'equipe', alvo: '.cassino-loja-lista .loja-item, .cassino-loja-lista li', texto: `Cada pessoa da equipe melhora uma coisa no cassino. O Barman é o mais barato e faz o bar vender ${Math.round((R.BARMAN - 1) * 100)}% mais caro.`,
    quando: (e, x) => !e.funcionarios.neves && x.saldo >= R.FUNCIONARIOS.neves.custo },
];
const DICA = Object.fromEntries(DICAS.map(d => [d.id, d]));
const ESPERA_DICA = 40e3, SOME_DICA = 30e3; // entre uma dica e outra, e quanto ela fica na tela

export function criarTutorial({ raiz, area, estado, saldo, agora, fat, cofre, acao, cena, trocarCena, abrirLoja, fecharLoja, irTerreo, livre, som, festa }) {
  const semMov = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const camada = document.createElement('div');
  camada.className = 'tut'; camada.hidden = true;
  camada.innerHTML = `<div class="tut-foco" hidden></div><div class="tut-mao" aria-hidden="true" hidden>${sprite('dedo', 48)}</div>
    <section class="tut-balao" role="dialog" aria-label="Doorman">
      <span class="tut-retrato" aria-hidden="true"><i></i></span>
      <div class="tut-corpo"><b class="tut-nome">Doorman</b><p class="tut-fala" aria-live="polite"></p><div class="tut-meio"></div><div class="tut-pe"></div></div>
    </section>`;
  const caderno = document.createElement('div');
  caderno.className = 'tut-caderno'; caderno.hidden = true;
  raiz.append(camada, caderno);
  const $ = s => camada.querySelector(s), foco = $('.tut-foco'), mao = $('.tut-mao'), balao = $('.tut-balao');

  let modo = null;            // 'passos' | 'dica'
  let indice = 0, base = null, refazendo = false, puxadas = 0, adubou = false, adubados = 0;
  let dica = null, dicaEm = 0, ultimaDica = 0, mostrando = null;
  let falaAtual = '', ultimaRolagem = 0, escrita = 0, chaveTela = '', timer = 0, enviando = false;

  const totalMesas = e => Object.values(e.clicker.maq).reduce((a, b) => a + b, 0);
  const plantados = e => e.canteiros.filter(Boolean).length;
  const prontos = () => raiz.querySelectorAll('.faz-canteiro.pronto').length;
  const el = sel => sel && [...raiz.querySelectorAll(sel)].find(visivel) || null;

  // O passo a passo. feito() avança sozinho; com botão, quem avança é a pessoa.
  const PASSOS = [
    { id: 'oi', fala: () => 'Opa, chefia! Eu cuido da porta. Esse boteco agora é seu, e a fazenda lá no fundo também. Em 2 minutinhos te mostro como tudo funciona.',
      botoes: [['seguir', 'Bora!', 'verde'], ['pular', 'Já sei jogar', '']] },
    { id: 'alavanca', cena: 'cassino', alvo: '.ck-slot', meta: 10, conta: () => puxadas, fala: () => 'Primeiro, dá uns tapas nessa máquina! Cada puxada cai F$, que é a ficha do cassino.' },
    { id: 'mesa', cena: 'cassino', feito: e => totalMesas(e) > base.mesas,
      alvo: () => el('[data-ck-comprar="domino"]:not([aria-disabled="true"])') || el('.ck-slot'),
      fala: e => { const falta = Math.ceil(K.custoMaq(e.clicker, 'domino', 1) - fat()); return falta > 0 ? `Boa! Mais ${falta} F$ e dá pra comprar outra mesa de dominó. Puxa aí!` : 'Já dá! Compra mais uma mesa de dominó.'; } },
    { id: 'rende', cena: 'cassino', alvo: '.ck-placar', fala: () => 'Olha o número subindo sozinho. É isso: mesa trabalha por você, mesmo sem clicar. Junta, compra mais, e um dia a gente abre a Sala VIP lá em cima.', botoes: [['seguir', 'Entendi', 'verde']] },
    { id: 'fazenda', feito: () => cena() === 'roca', alvo: '[data-cena-aba="roca"]', fala: () => 'Agora vem ver a fazenda. É dela que sai o que o bar vende.' },
    { id: 'plantar', cena: 'roca', meta: 3, conta: e => plantados(e) - (base.plantados >= 3 ? base.plantados - 3 : 0),
      alvo: () => { const pop = el('.cassino-sementes'); return pop ? { foco: pop, mao: pop.querySelector('[data-semente="trigo"]') } : el('.faz-canteiro.vazio'); },
      fala: () => 'Toca num canteiro vazio e escolhe o Trigo. Planta em 3.' },
    { id: 'colher', cena: 'roca', meta: 3, conta: e => (e.stats.colheitas || 0) - base.colheitas, aoEntrar: adubar, feito: () => (refazendo || !adubados) && adubou && !prontos(),
      alvo: () => el('.faz-canteiro.pronto'), fala: () => refazendo ? 'O que estiver pronto é só clicar pra colher. Segura e arrasta pra colher vários.' : 'Joguei um adubo do bom e já cresceu tudo! Clica pra colher, ou segura e arrasta. Ele planta de novo sozinho.' },
    { id: 'bar', cena: 'cassino', terreo: true, alvo: '.obj-bar', fala: () => 'O que você colhe vem direto pro bar. Ele vende e vira coins, a moeda que vale em todos os jogos daqui. Com bar cheio, o cassino também rende mais.', botoes: [['seguir', 'Entendi', 'verde']] },
    { id: 'cofre', cena: 'cassino', alvo: '.cassino-coletar', fala: () => 'As coins caem nesse cofre. Passa aqui de vez em quando e clica nele, porque cheio ele para de juntar.', botoes: [['seguir', 'Pode deixar', 'verde']] },
    { id: 'premio', bau: true, fala: () => refazendo ? 'Pronto, é isso! Se esquecer de algo, tá tudo no meu caderninho, no botão "?".' : 'Você leva jeito! Toma uma ajuda de custo. Se esquecer de algo, tá tudo no meu caderninho, no botão "?".', botoes: () => refazendo ? [['fim', 'Valeu!', 'verde']] : [['fim', 'Abrir o baú', 'ouro']] },
  ];
  // Quem já fez o tutorial numa temporada passada só ganha a ajuda de custo.
  const VOLTA = [{ id: 'volta', bau: true, fala: () => 'Temporada nova, chefia! O boteco voltou do zero, mas a experiência fica. Toma a ajuda de custo pra começar.', botoes: [['fim', 'Abrir o baú', 'ouro']] }];
  let passos = PASSOS;

  function tirarBase() { const e = estado(); base = { mesas: totalMesas(e), plantados: plantados(e), colheitas: e.stats.colheitas || 0 }; puxadas = 0; }
  function entrar(i) {
    indice = i; tirarBase(); chaveTela = '';
    const p = passos[i];
    p.aoEntrar?.();
    if (p.terreo) irTerreo();
  }
  function seguir() {
    if (indice + 1 >= passos.length) return;
    som('passo');
    entrar(indice + 1);
    desenhar();
  }
  // O adubo é um só: quem recarregou o app no meio não ganha outro, e o passo segue sozinho.
  async function adubar() {
    adubou = false;
    if (!refazendo) adubados = (await acao('tutorial', { op: 'adubo' }))?.prontos || 0;
    adubou = true;
  }
  async function terminar(op) {
    if (enviando) return;
    enviando = true;
    const ganhou = refazendo ? {} : await acao('tutorial', { op });
    enviando = false;
    if (!ganhou) return; // o servidor não respondeu: o botão continua ali
    if (ganhou.premioF) festa(ganhou, balao.getBoundingClientRect());
    fechar();
    ultimaDica -= ESPERA_DICA - 5e3; // a primeira dica (os vales do baú) vem logo depois
  }
  function fechar() { modo = null; dica = null; mostrando = null; refazendo = false; ultimaDica = performance.now(); camada.hidden = true; clearInterval(timer); timer = 0; clearInterval(escrita); falaAtual = chaveTela = ''; }
  function ligar(qual) { modo = qual; camada.hidden = false; falaAtual = chaveTela = ''; if (!timer) timer = setInterval(passar, 90); }

  // ---- Tela ----
  function falar(texto) {
    if (texto === falaAtual) return;
    const p = $('.tut-fala'), mudouPouco = falaAtual && texto.replace(/\d+/g, '') === falaAtual.replace(/\d+/g, '');
    falaAtual = texto;
    clearInterval(escrita);
    if (semMov.matches || mudouPouco || modo === 'dica') { p.textContent = texto; balao.classList.remove('falando'); return; }
    // O texto inteiro já ocupa o lugar (o balão não cresce) e as letras vão aparecendo.
    p.innerHTML = `<span></span><span class="tut-resto">${esc(texto)}</span>`;
    const [dito, resto] = p.children;
    let n = 0;
    balao.classList.add('falando');
    escrita = setInterval(() => {
      n = Math.min(texto.length, n + 2);
      dito.textContent = texto.slice(0, n); resto.textContent = texto.slice(n);
      if (n >= texto.length) { clearInterval(escrita); balao.classList.remove('falando'); }
    }, 28);
  }
  function mostrarTudo() { if (balao.classList.contains('falando')) { clearInterval(escrita); balao.classList.remove('falando'); $('.tut-fala').textContent = falaAtual; } }
  const htmlBotoes = lista => lista.map(([op, rotulo, cor]) => `<button type="button" class="cassino-botao ${cor || 'pequeno'}" data-tut="${op}">${rotulo}</button>`).join('');

  function desenhar() {
    const e = estado();
    if (!e || !modo) return;
    let texto, meio = '', pe, chave;
    if (modo === 'dica') {
      texto = mostrando ? dica.caderno || dica.texto : dica.texto; chave = 'd' + dica.id + (mostrando ? 'm' : '');
      pe = `<span class="tut-etiqueta">Dica: ${esc(dica.titulo)}</span>${(dica.loja || dica.solta) && !mostrando ? '<button type="button" class="cassino-botao pequeno" data-tut="mostrar">Me mostra</button>' : ''}<button type="button" class="cassino-botao pequeno verde" data-tut="valeu">Valeu!</button>`;
    } else {
      const p = passos[indice], fora = p.cena && cena() !== p.cena;
      texto = fora ? `Volta pro ${p.cena === 'roca' ? 'campo' : 'cassino'} que eu te mostro o resto.` : p.fala(e);
      const botoes = fora ? [] : typeof p.botoes === 'function' ? p.botoes() : p.botoes || [];
      const n = p.meta && !fora ? Math.max(0, Math.min(p.meta, p.conta(e))) : null;
      chave = `${p.id}|${fora}|${n}`;
      if (p.bau) meio = `<div class="tut-bau"><img src="cassino/bau.png" width="64" height="64" alt="" draggable="false">${refazendo ? '' : `<span class="tut-premios"><b>+${R.TUTORIAL.premioF.toLocaleString('pt-BR')} F$</b><b>+${R.TUTORIAL.premioCoins} coins</b><b>+${R.TUTORIAL.vales} vales</b></span>`}</div>`;
      else if (n != null) meio = `<div class="tut-conta" aria-label="${n} de ${p.meta}"><span><i style="width:${n / p.meta * 100}%"></i></span><b>${n}/${p.meta}</b></div>`;
      const pontos = passos.length > 1 ? `<span class="tut-pontos" aria-hidden="true">${passos.map((_, i) => `<i class="${i < indice ? 'foi' : i === indice ? 'aqui' : ''}"></i>`).join('')}</span>` : '<span></span>';
      const sair = botoes.length && (p.id === 'oi' || p.bau) ? '' : refazendo ? '<button type="button" class="tut-sair" data-tut="fechar">Sair</button><button type="button" class="cassino-botao pequeno" data-tut="seguir">Próximo</button>' : '<button type="button" class="tut-sair" data-tut="pular">Pular tutorial</button>';
      pe = `${pontos}${sair}${refazendo && p.id !== 'oi' && !p.bau ? '' : htmlBotoes(refazendo && p.id === 'oi' ? [['seguir', 'Bora!', 'verde'], ['fechar', 'Sair', '']] : botoes)}`;
    }
    falar(texto);
    if (chave !== chaveTela) {
      chaveTela = chave;
      $('.tut-meio').innerHTML = meio; $('.tut-pe').innerHTML = pe;
      balao.classList.remove('entra'); void balao.offsetWidth; balao.classList.add('entra');
    }
    posicionar();
  }

  function alvoDaVez() {
    if (modo === 'dica') return mostrando || !(dica.loja || dica.solta) ? el(dica.alvo || '') : null;
    const p = passos[indice];
    if (p.cena && cena() !== p.cena) return el(`[data-cena-aba="${p.cena}"]`);
    return typeof p.alvo === 'function' ? p.alvo() : p.alvo ? el(p.alvo) : null;
  }
  // O pedaço do elemento que dá pra ver: ele cortado por tudo que rola em volta.
  function recorte(no) {
    let topo = 0, chao = innerHeight, esq = 0, dir = innerWidth;
    for (let p = no.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === 'visible') continue;
      const r = p.getBoundingClientRect();
      topo = Math.max(topo, r.top); chao = Math.min(chao, r.bottom); esq = Math.max(esq, r.left); dir = Math.min(dir, r.right);
    }
    return { topo, chao, esq, dir };
  }
  // "fixed" aqui dentro conta a partir do painel da atividade, não da janela: mede e corrige.
  function encaixar(no, x, y, larg, alt) {
    const ja = no.getBoundingClientRect(); // já está no lugar: só leu, não mexe na página
    if (Math.abs(ja.left - x) < .5 && Math.abs(ja.top - y) < .5 && Math.abs(ja.width - larg) < .5 && Math.abs(ja.height - alt) < .5) return;
    Object.assign(no.style, { width: `${larg}px`, height: `${alt}px`, translate: '0 0' });
    const c = no.getBoundingClientRect();
    no.style.translate = `${x - c.left}px ${y - c.top}px`;
  }
  const encaixarCaderno = () => { if (!caderno.hidden) encaixar(caderno, 0, 0, innerWidth, innerHeight); };
  addEventListener('resize', encaixarCaderno);
  function posicionar() {
    // A camada cobre só o jogo. As contas saem do próprio retângulo dela, então servem em tela cheia e no celular.
    const a = area.getBoundingClientRect(), vista = recorte(area), topo = Math.max(vista.topo, a.top), esq = Math.max(vista.esq, a.left);
    const larg = Math.min(vista.dir, a.right) - esq, alt = Math.min(vista.chao, a.bottom) - topo;
    encaixar(camada, esq, topo, larg, alt);
    const alvo = alvoDaVez(), caixa = alvo?.foco || alvo, dedo = alvo?.mao || caixa;
    const centro = modo === 'passos' && !passos[indice].alvo && !(passos[indice].cena && cena() !== passos[indice].cena);
    camada.classList.toggle('centro', centro);
    camada.classList.toggle('dica', modo === 'dica');
    foco.hidden = mao.hidden = !caixa;
    let r = null, evita = null; // evita: o que o balão não pode tapar
    if (caixa) { // fora da vista (painel rolado, janela pequena): rola até ele, a não ser que a pessoa esteja rolando
      const b = (dedo || caixa).getBoundingClientRect(), v = recorte(caixa), t = performance.now();
      if ((b.top < v.topo - 2 || b.bottom > v.chao + 2) && b.height <= v.chao - v.topo && t - ultimaRolagem > 1500) {
        ultimaRolagem = t;
        caixa.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
    if (caixa) {
      const b = caixa.getBoundingClientRect(), f = 6;
      r = { x: Math.max(2, b.left - esq - f), y: Math.max(2, b.top - topo - f) };
      r.w = Math.min(larg - 2, b.right - esq + f) - r.x; r.h = Math.min(alt - 2, b.bottom - topo + f) - r.y;
      if (r.w < 12 || r.h < 12) { foco.hidden = mao.hidden = true; r = null; }
      else {
        Object.assign(foco.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
        const d = dedo.getBoundingClientRect();
        // a mão aponta de baixo pra cima, pro meio do alvo; perto do pé da tela ela entra no alvo
        evita = dedo === caixa ? r : { x: d.left - esq, y: d.top - topo, w: d.width, h: d.height };
        mao.style.left = `${Math.min(larg - 50, d.left - esq + d.width / 2 - 16)}px`;
        mao.style.top = `${Math.min(alt - 58, d.top - topo + Math.min(d.height * .62, d.height - 8))}px`;
      }
    }
    const bw = balao.offsetWidth, bh = balao.offsetHeight, m = 12, meioX = (larg - bw) / 2;
    const bate = p => evita && p.x < evita.x + evita.w + 10 && p.x + bw > evita.x - 10 && p.y < evita.y + evita.h + 10 && p.y + bh > evita.y - 10;
    const cabe = p => p.x >= 0 && p.y >= 0 && p.x + bw <= larg && p.y + bh <= alt;
    const pontos = centro ? [{ x: meioX, y: (alt - bh) / 2 }]
      : [...(r && modo === 'dica' ? [{ x: Math.max(m, Math.min(larg - bw - m, r.x + r.w / 2 - bw / 2)), y: r.y + r.h + 46 }] : []),
        { x: meioX, y: alt - bh - m }, { x: m, y: alt - bh - m }, { x: larg - bw - m, y: alt - bh - m }, { x: meioX, y: m }, { x: m, y: m }, { x: larg - bw - m, y: m },
        ...(r ? [{ x: r.x - bw - 16, y: Math.max(m, Math.min(alt - bh - m, r.y)) }, { x: r.x + r.w + 16, y: Math.max(m, Math.min(alt - bh - m, r.y)) }] : [])];
    const p = pontos.find(q => cabe(q) && !bate(q)) || { x: Math.max(0, meioX), y: r && r.y + r.h / 2 > alt / 2 ? m : Math.max(0, alt - bh - m) };
    balao.style.left = `${Math.round(p.x)}px`; balao.style.top = `${Math.round(p.y)}px`;
  }

  function passar() {
    const e = estado();
    if (!e?.clicker || !area.isConnected || document.hidden) return;
    if (modo === 'passos' && !refazendo && !enviando && e.tutorial?.premio) return fechar(); // terminou em outra janela
    const pode = livre(modo === 'dica' && Boolean(mostrando));
    camada.hidden = !pode;
    if (!pode) { if (modo === 'dica' && !mostrando) fechar(); return; }
    if (modo === 'dica') {
      const alvo = alvoDaVez();
      if ((!mostrando && !dica.loja && !dica.solta && !alvo) || performance.now() - dicaEm > SOME_DICA) return fechar();
      return desenhar();
    }
    const p = passos[indice];
    if (!(p.cena && cena() !== p.cena) && (p.feito?.(e) || (p.meta && p.conta(e) >= p.meta))) return seguir();
    desenhar();
  }

  // ---- Dicas ----
  function abrirDica(d, vista = true) {
    dica = d; dicaEm = performance.now(); mostrando = null;
    ligar('dica'); som('dica');
    if (vista) acao('tutorial', { op: 'dica', id: d.id });
    desenhar();
  }
  // Leva até o lugar da dica (Caderninho ou botão "Me mostra").
  function mostrar(d) {
    fecharCaderno();
    if (d.cena && cena() !== d.cena) trocarCena(d.cena);
    if (d.loja) abrirLoja(d.loja); else fecharLoja();
    dica = d; dicaEm = performance.now(); mostrando = d;
    ligar('dica');
    setTimeout(() => { if (mostrando === d) desenhar(); }, 80);
  }
  let ultimaOlhada = 0;
  // Chamado a cada desenho do cassino: abre o tutorial de conta nova ou procura uma dica que caiba agora.
  function conferir() {
    const e = estado(), t = performance.now();
    if (modo || !e?.clicker || !e.tutorial || !caderno.hidden || !livre(false)) return;
    if (!e.tutorial.premio) {
      passos = e.tutorial.visto ? VOLTA : PASSOS; refazendo = false;
      if (!e.tutorial.visto && cena() !== 'cassino') trocarCena('cassino');
      entrar(0); ligar('passos'); desenhar();
      balao.querySelector('[data-tut]')?.focus({ preventScroll: true });
      return;
    }
    if (e.tutorial.semDicas || t - ultimaDica < ESPERA_DICA || t - ultimaOlhada < 1000) return;
    ultimaOlhada = t;
    const x = { t: agora(), fat: fat(), saldo: saldo(), cofre: cofre() };
    const d = [DICA.vales, ...DICAS].find(q => q.quando && !e.tutorial.dicas.includes(q.id) && (q.solta || !q.cena || q.cena === cena()) && q.quando(e, x) && (q.loja || q.solta || el(q.alvo)));
    if (d) abrirDica(d);
  }

  // ---- Caderninho ----
  function abrirCaderno() {
    if (modo) { if (modo === 'passos' && !refazendo) return; fechar(); }
    const e = estado();
    const grupos = [...new Set(DICAS.map(d => d.grupo))], linhas = Math.max(...grupos.map(g => DICAS.filter(d => d.grupo === g).length));
    caderno.innerHTML = `<div class="tut-cad-caixa" role="dialog" aria-modal="true" aria-labelledby="tut-cad-titulo">
      <header><span class="tut-retrato" aria-hidden="true"><i></i></span><div><h3 id="tut-cad-titulo">Caderninho do Doorman</h3><small>Tudo que você precisa saber, sem enrolação.</small></div><button type="button" class="cassino-loja-fechar" data-tut="fechar-caderno" aria-label="Fechar">×</button></header>
      <div class="tut-cad-lista" style="--linhas:${linhas}">${grupos.map(g => `<section><h4>${g}</h4>${DICAS.filter(d => d.grupo === g).map(d => `<article><div><b>${d.titulo}</b><p>${esc(d.caderno || d.texto)}</p></div><button type="button" class="cassino-botao pequeno" data-tut-ver="${d.id}">Me mostra</button></article>`).join('')}</section>`).join('')}</div>
      <footer><button type="button" class="cassino-botao pequeno" data-tut="refazer">Refazer o tutorial</button><button type="button" class="cassino-botao pequeno" data-tut="dicas" aria-pressed="${!e?.tutorial?.semDicas}">Dicas na tela: ${e?.tutorial?.semDicas ? 'desligadas' : 'ligadas'}</button></footer>
    </div>`;
    caderno.hidden = false;
    encaixarCaderno();
    caderno.querySelector('.cassino-loja-fechar').focus();
  }
  function fecharCaderno() { caderno.hidden = true; caderno.innerHTML = ''; }

  async function clicou(ev) {
    if (ev.target === caderno) { fecharCaderno(); return true; }
    if (ev.target.closest('.ck-slot') && modo === 'passos') puxadas++;
    if (modo === 'dica' && !ev.target.closest('.tut-balao')) { // usou o que a dica mostrava: ela já cumpriu o papel
      const alvo = alvoDaVez();
      if (alvo?.contains?.(ev.target)) fechar();
      return false;
    }
    const b = ev.target.closest('[data-tut], [data-tut-ver], .tut-balao');
    if (!b) return false;
    ev.stopPropagation();
    if (b.dataset.tutVer) { mostrar(DICA[b.dataset.tutVer]); return true; }
    const op = b.dataset.tut;
    if (!op) mostrarTudo();
    else if (op === 'ajuda') abrirCaderno();
    else if (op === 'seguir') seguir();
    else if (op === 'fim' || op === 'pular') await terminar(op);
    else if (op === 'valeu') { const d = mostrando; fechar(); if (d?.loja) fecharLoja(); }
    else if (op === 'fechar') fechar();
    else if (op === 'mostrar') mostrar(dica);
    else if (op === 'fechar-caderno') fecharCaderno();
    else if (op === 'refazer') { fecharCaderno(); fecharLoja(); passos = PASSOS; refazendo = true; if (cena() !== 'cassino') trocarCena('cassino'); entrar(0); ligar('passos'); desenhar(); }
    else if (op === 'dicas') { await acao('tutorial', { op: 'dicas' }); abrirCaderno(); caderno.querySelector('[data-tut="dicas"]')?.focus(); }
    return true;
  }
  raiz.addEventListener('click', clicou, true); // antes do resto: o clique segue pro jogo normalmente
  raiz.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !caderno.hidden) { ev.stopPropagation(); fecharCaderno(); } }, true);
  for (const tipo of ['wheel', 'touchmove']) raiz.addEventListener(tipo, () => { ultimaRolagem = performance.now() + 1500; }, { passive: true });
  return { conferir, abrirCaderno, ativo: () => modo === 'passos' || !caderno.hidden, naFrente: () => modo === 'passos' };
}
