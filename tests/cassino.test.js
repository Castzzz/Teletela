import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarCassino } from '../server/jogos/cassino.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import * as R from '../public/cassino-regras.js';

// Estes testes são da economia de antes do clicker (máquinas em coins), que segue valendo com a
// chave desligada. O clicker tem os testes dele em cassino-clicker.test.js.
R.usarClicker(false);

// O servidor agrupa a gravação em 1 s: apagar a pasta logo depois do teste derrubava o arquivo todo.
const pastas = [];
const apagarNoFim = dir => pastas.push(dir);
process.on('exit', () => { for (const dir of pastas) fs.rmSync(dir, { recursive: true, force: true }); });

function montar({ diretorio = '', teste = false, perfilDe = () => null } = {}) {
  let relogio = Date.UTC(2026, 10, 25, 15); // quarta, meio-dia em Brasília
  const agora = () => relogio;
  const fichas = new FichasStore(diretorio, agora);
  const cassino = criarCassino({ io: {}, fichas, diretorio, agora, teste, perfilDe });
  function conectar(nome, accountId = nome) {
    const ouvintes = {}, avisos = [];
    const socket = { id: nome, on(ev, fn) { ouvintes[ev] = fn; }, emit(ev, dados) { avisos.push([ev, dados]); } };
    cassino.conectar(socket, { name: nome, accessId: nome, accountId });
    const pedir = (acao, extra = {}) => { let r; ouvintes.cassino({ acao, ...extra }, x => { r = x; }); return r; };
    return { pedir, avisos, get saldo() { return fichas.resumo(nome).saldo; } };
  }
  return { conectar, fichas, cassino, passar: ms => { relogio += ms; } };
}

test('visitante não tem cassino e ação estranha é recusada', () => {
  const { conectar } = montar();
  assert.equal(conectar('Anon', null).pedir('ver').erro, 'Entre na sua conta pra ter seu cassino.');
  const a = conectar('Ana');
  assert.ok(a.pedir('maquina', { id: 'constructor' }).erro);
  assert.ok(a.pedir('plantar', { i: -1, cultura: 'milho' }).erro);
  assert.ok(a.pedir('plantar', { i: 0, cultura: '__proto__' }).erro);
  assert.ok(a.pedir('pular', { ms: R.DIA }).erro, 'pular só no servidor de teste');
  assert.ok(a.pedir('hackear').erro);
});

test('comprar desconta da carteira e o cofre só vira ficha ao coletar, até o limite', () => {
  const { conectar, passar } = montar();
  const a = conectar('Ana');
  const inicial = a.saldo;
  const r = a.pedir('maquina', { id: 'caca' });
  assert.equal(r.estado.maquinas.caca, 1);
  assert.equal(a.saldo, inicial - R.MAQUINAS.caca.custo);
  passar(2 * R.HORA);
  assert.equal(a.saldo, inicial - 200, 'produção fica no cofre');
  const c = a.pedir('coletar');
  assert.equal(c.resultado.valor, 2 * R.MAQUINAS.caca.taxa, '2 h de produção, sem dobro');
  assert.equal(a.saldo, inicial - 200 + 2 * R.MAQUINAS.caca.taxa);
  // Uma semana fora: o cofre para nas 6 h.
  passar(7 * R.DIA);
  assert.equal(a.pedir('coletar').resultado.valor, 6 * R.MAQUINAS.caca.taxa);
  assert.equal(a.pedir('coletar').erro, 'O cofre está vazio.');
});

test('6.0: começo de temporada não rende em dobro, nem em save que ainda guarda a inauguração antiga', () => {
  const e = R.novoEstado(0);
  e.maquinas.caca = 1; e.inauguracao = { de: 0, ate: 48 * R.HORA };
  assert.equal(R.taxaHora(e, 0), R.MAQUINAS.caca.taxa);
  R.avancar(e, R.HORA);
  assert.equal(Math.round(e.cofre), R.MAQUINAS.caca.taxa);
});

test('fazendeiro com o celeiro cheio vende a sobra na feira pro cofre', () => {
  const e = R.novoEstado(0);
  e.niveis.fazendeiro = 1;
  e.maquinas.caca = 1;
  e.estoque.milho = R.capacidadeCeleiro(e); // celeiro cheio
  e.canteiros[0] = { cultura: 'milho', plantado: 0 };
  R.avancar(e, R.HORA);
  assert.equal(e.estoque.milho, R.capacidadeCeleiro(e));
  // 1 h: o caça-níquel + 12 pipocas na feira a 1 (metade dos 2 do bar)
  assert.ok(Math.abs(e.cofre - (R.MAQUINAS.caca.taxa + 12 * 1)) < 1e-6, String(e.cofre));
  assert.equal(e.canteiros[0].plantado, R.HORA);
});

test('fazendeiro trabalha as horas dele depois da última visita, até sem máquina', () => {
  const e = R.novoEstado(0); // nenhuma máquina: o cofre das máquinas fica em 0
  e.niveis.fazendeiro = 1; // 6 h
  e.niveis.cofre = 3; e.funcionarios.gg = true; // o cofre não muda as horas do fazendeiro
  e.canteiros[0] = { cultura: 'milho', plantado: 0 };
  R.avancar(e, 10 * R.HORA);
  // 6 h: colheu até 6 h depois da visita (72 pipocas, celeiro de 60, 12 na feira)
  assert.equal(e.estoque.milho, 60);
  assert.ok(Math.abs(e.cofre - 12) < 1e-6, String(e.cofre));
  assert.equal(e.canteiros[0].plantado, 6 * R.HORA, 'parou pronto, esperando');
  // com a melhoria no máximo (12 h) e uma visita às 10 h, vai até as 22 h
  e.niveis.fazendeiro = 4; e.visto = 10 * R.HORA;
  R.avancar(e, 30 * R.HORA);
  assert.equal(e.canteiros[0].plantado, 22 * R.HORA);
});

test('ao voltar, o fazendeiro colhe só o que esperava e não as horas em que ficou parado', () => {
  // Caso do teste do Codex: 3 canteiros de milho, 24 h fora, celeiro cheio (tudo vai pra feira).
  const e = R.novoEstado(0);
  e.niveis.fazendeiro = 1;
  for (let i = 0; i < 3; i++) e.canteiros[i] = { cultura: 'milho', plantado: 0 };
  e.estoque.milho = R.capacidadeCeleiro(e);
  R.avancar(e, 24 * R.HORA);
  const primeira = e.cofre;
  // você entrou: o fazendeiro volta, e no minuto seguinte não pode surgir uma segunda coleta
  e.visto = 24 * R.HORA;
  R.avancar(e, 24 * R.HORA + R.MIN);
  const umaColheita = 3 * R.CULTURAS.milho.porcoes * R.precoVenda('milho');
  assert.ok(e.cofre - primeira <= umaColheita + 1e-6, `veio ${e.cofre - primeira} de uma vez`);
  for (const c of e.canteiros.slice(0, 3)) assert.equal(c.plantado, 24 * R.HORA, 'replantou na volta');
});

test('vender máquina devolve 70% da última comprada, sem contar como ganho', () => {
  const { conectar } = montar();
  const a = conectar('Ana');
  const inicial = a.saldo;
  a.pedir('maquina', { id: 'caca' });
  a.pedir('maquina', { id: 'caca' }); // a 2ª custa 20% a mais: 240
  assert.equal(a.saldo, inicial - 200 - 240);
  const r = a.pedir('venderMaquina', { id: 'caca' });
  assert.equal(r.resultado.valor, 170); // 70% de 240 = 168 → 170
  assert.equal(r.estado.maquinas.caca, 1);
  assert.equal(r.estado.layout.caca.length, 1);
  assert.equal(r.estado.ganhoTemporada, 0);
  assert.equal(a.saldo, inicial - 200 - 240 + 170);
  assert.equal(a.pedir('venderMaquina', { id: 'caca' }).resultado.valor, 140);
  assert.equal(a.pedir('venderMaquina', { id: 'caca' }).erro, 'Você não tem essa máquina.');
  assert.ok(a.pedir('venderMaquina', { id: 'constructor' }).erro);
});

test('roça: começa manual com 5 canteiros, faz 35 colheitas, contrata o fazendeiro no Marco 2 e colhe sozinho', () => {
  const { conectar, fichas, passar } = montar();
  const a = conectar('Ana');
  a.pedir('ver');
  fichas.ajustar('Ana', 5000);
  assert.ok(a.pedir('plantar', { i: 0, cultura: 'morango' }).erro, 'semente bloqueada');
  assert.equal(a.pedir('plantarVazios', { cultura: 'milho' }).resultado.plantados, 5);
  assert.equal(a.pedir('colher', { i: 0 }).erro, 'Ainda não está pronto.');
  // Moinho + 2 Galinhas + 35 colheitas + 10 produções -> Marco 2!
  assert.ok(!a.pedir('construir', { id: 'moinho' }).erro);
  assert.ok(!a.pedir('comprarBicho', { tipo: 'galinha' }).erro);
  assert.ok(!a.pedir('comprarBicho', { tipo: 'galinha' }).erro);
  for (let k = 0; k < 7; k++) {
    passar(5 * R.MIN);
    assert.equal(a.pedir('colherTudo').resultado.porcoes, 5);
  }
  assert.equal(a.pedir('ver').estado.estoque.milho, 35);
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 3 && k * 3 + j < 10; j++) a.pedir('produzir', { receita: 'racao' });
    passar(R.RECEITAS.racao.tempo);
    a.pedir('recolherFabrica', { id: 'moinho' });
    a.pedir('venderItem', { item: 'racao', n: 9 });
  }
  // contrata o fazendeiro (350 coins): agora colhe e replanta sozinho
  assert.ok(!a.pedir('melhorar', { id: 'fazendeiro' }).erro);
  passar(5 * R.MIN);
  let r = a.pedir('ver');
  assert.equal(r.estado.estoque.milho, 25);
  assert.equal(r.estado.canteiros.filter(c => c?.cultura === 'milho').length, 5);
  assert.equal(a.pedir('colherTudo').erro, 'Nada pronto ainda.');
  const antes = a.saldo;
  // 25 pipocas a 1 (metade do bar)
  assert.equal(a.pedir('vender', { cultura: 'milho' }).resultado.valor, 25);
  passar(5 * R.MIN);
  assert.equal(a.pedir('vender', { cultura: 'milho' }).resultado.valor, 5);
  assert.equal(a.saldo, antes + 30);
});

test('alavanca tem limite por segundo e por dia', () => {
  const { conectar, passar } = montar();
  const a = conectar('Ana');
  for (let i = 0; i < R.CLIQUES_POR_SEGUNDO; i++) assert.ok(!a.pedir('alavanca').erro);
  assert.equal(a.pedir('alavanca').erro, 'Calma!');
  let n = R.CLIQUES_POR_SEGUNDO;
  while (n < R.CLIQUES_DIA) { passar(1000); for (let i = 0; i < 10 && n < R.CLIQUES_DIA; i++, n++) a.pedir('alavanca'); }
  passar(1000);
  assert.equal(a.pedir('alavanca').erro, 'A alavanca esfriou. Volta amanhã.');
  passar(R.DIA);
  assert.ok(!a.pedir('alavanca').erro, 'volta no outro dia');
});

test('ajudar um amigo dá fichas pros dois, uma vez por dia, e avisa quem recebeu', () => {
  const { conectar } = montar();
  const a = conectar('Ana'), b = conectar('Bia');
  a.pedir('ver'); b.pedir('plantar', { i: 0, cultura: 'milho' });
  const lista = a.pedir('amigos').amigos;
  assert.deepEqual(lista.map(x => x.nome), ['Bia']);
  const [sa, sb] = [a.saldo, b.saldo];
  const r = a.pedir('ajudar', { chave: 'Bia' });
  assert.equal(a.saldo, sa + 15);
  assert.equal(b.saldo, sb + 15);
  assert.deepEqual(b.avisos.at(-1), ['cassino-ajuda', { nome: 'Ana', valor: 15 }]);
  assert.equal(r.resultado.amigo.nome, 'Bia');
  assert.equal(r.resultado.amigo.valor, r.resultado.valor, 'o amigo recebe o mesmo que quem ajudou');
  assert.equal(a.pedir('ajudar', { chave: 'Bia' }).erro, 'Você já ajudou hoje.');
  assert.ok(a.pedir('ajudar', { chave: 'Ana' }).erro, 'não ajuda a si mesmo');
  assert.equal(a.pedir('visitar', { chave: 'Bia' }).amigo.nome, 'Bia');
});

test('aba Amigos: só quem joga, abrir o cassino não basta', () => {
  const { conectar, passar } = montar({ teste: true });
  const a = conectar('Ana'), b = conectar('Bia'), c = conectar('Caio');
  const nomes = () => a.pedir('amigos').amigos.filter(x => !x.chave.startsWith('demo-')).map(x => x.nome);
  c.pedir('ver'); b.pedir('ver');
  passar(R.DIA); // a mesa de dominó de presente fatura sozinha: não vale como jogar
  assert.deepEqual(nomes(), [], 'só abrir não põe ninguém na lista');
  assert.equal(b.pedir('plantar', { i: 0, cultura: 'milho' }).erro, undefined);
  assert.deepEqual(nomes(), ['Bia']);
});

test('servidor de teste: amigos de mentira, pular o tempo e encerrar a temporada', () => {
  const { conectar } = montar({ teste: true });
  const a = conectar('Ana');
  assert.equal(a.pedir('amigos').amigos.length, 3);
  a.pedir('maquina', { id: 'caca' });
  a.pedir('pular', { ms: R.HORA });
  assert.equal(Math.round(a.pedir('ver').estado.cofre), R.MAQUINAS.caca.taxa, 'a hora pulada rende o normal');
  const fim = a.pedir('encerrarTemporada');
  assert.equal(fim.estado.temporada, 2);
  assert.deepEqual(fim.estado.culturas, { milho: true, trigo: true });
  assert.equal(a.saldo, R.FICHAS_TEMPORADA);
});

test('lojinha das estrelas: paga em estrelas e o que comprou passa pelo reset', () => {
  const agora = Date.UTC(2026, 10, 25, 15);
  const e = R.novoEstado(agora, 4);
  e.culturas.uva = true;
  assert.match(R.acoes.legado(e, 'celeiro').erro, /Aprenda antes: Ração boa/);
  assert.equal(e.estrelas, 4, 'caminho fechado não cobra');
  e.estrelas = 6;
  for (const id of ['canteiros', 'adubo', 'racao', 'celeiro']) assert.equal(R.acoes.legado(e, id).ok, true, id);
  assert.equal(R.capacidadeCeleiro(e), 72, 'vale na hora');
  assert.equal(R.acoes.legado(e, 'fama').ok, true);
  assert.equal(e.canteiros.length, 6);
  assert.equal(e.estrelas, 6 - 5);
  assert.equal(R.acoes.legado(e, 'terra_preta').erro, 'Estrelas insuficientes.');
  assert.equal(R.acoes.legado(e, 'celeiro').erro, 'Você já aprendeu.');
  assert.ok(Math.abs(R.multiplicadorGeral(e) - 1.03) < 1e-9);
  const { estado } = R.fimTemporada(e, agora + R.DIA);
  assert.equal(R.capacidadeCeleiro(estado), 72);
  assert.equal(estado.canteiros.length, 6);
  assert.deepEqual(estado.culturas, { milho: true, trigo: true }, 'sem o banco de sementes a fazenda zera');
  assert.equal(estado.legado.fama, 1);
  assert.equal(estado.estrelas, 1 + R.ESTRELAS_BASE, 'sem tudo no máximo ganha 1');
  // Só o cassino no máximo: 2 estrelas.
  const m = R.novoEstado(agora);
  for (const [id, x] of Object.entries(R.MAQUINAS)) m.maquinas[id] = x.max;
  for (const id of ['salao', 'cofre', 'bar', 'cardapio']) m.niveis[id] = R.MELHORIAS[id].valores.length - 1;
  for (const id of Object.keys(R.FUNCIONARIOS)) m.funcionarios[id] = true;
  assert.equal(R.faltamPorLado(m).cassino, 0);
  assert.equal(R.fimTemporada(m, agora).novas, R.ESTRELAS_LADO, 'só o cassino no máximo ganha 2');
  // Só a fazenda no máximo também ganha 2.
  const f = R.novoEstado(agora);
  for (const [id, x] of Object.entries(R.MELHORIAS)) if (!['salao', 'cofre', 'bar'].includes(id)) f.niveis[id] = x.valores.length - 1;
  for (const [id, b] of Object.entries(R.BICHOS)) f.bichos[id] = Array.from({ length: b.max }, () => ({ comeu: null }));
  for (const id of Object.keys(R.FABRICAS)) f.fabricas[id] = { fila: [] };
  for (const id of Object.keys(R.CULTURAS)) f.culturas[id] = true;
  assert.equal(R.faltamPorLado(f).fazenda, 0);
  assert.equal(R.estrelasGanhas(f), R.ESTRELAS_LADO, 'só a fazenda no máximo ganha 2');
  // Tudo no máximo: 3 estrelas.
  for (const [id, x] of Object.entries(R.MELHORIAS)) m.niveis[id] = x.valores.length - 1;
  // 5.2: bichos e fábricas da fazenda também contam
  for (const [id, b] of Object.entries(R.BICHOS)) m.bichos[id] = Array.from({ length: b.max }, () => ({ comeu: null }));
  for (const id of Object.keys(R.FABRICAS)) m.fabricas[id] = { fila: [] };
  assert.equal(R.faltamProMaximo(m), Object.keys(R.CULTURAS).length - 2);
  for (const id of Object.keys(R.CULTURAS)) m.culturas[id] = true;
  assert.equal(R.fimTemporada(m, agora).novas, R.ESTRELAS_MAXIMO);
});

test('estado sobrevive a reinício', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-'));
  try {
    const um = montar({ diretorio: dir });
    um.conectar('Ana').pedir('maquina', { id: 'caca' });
    um.cassino.gravar();
    const dois = montar({ diretorio: dir });
    assert.equal(dois.conectar('Ana').pedir('ver').estado.maquinas.caca, 1);
  } finally { apagarNoFim(dir); }
});

test('salão em grade: máquina nova ganha lugar, nada se sobrepõe e mover respeita a porta', () => {
  const { conectar, fichas } = montar();
  const a = conectar('Ana');
  a.pedir('ver');
  fichas.ajustar('Ana', 10_000_000);
  const sobrepoe = e => {
    const rs = R.retangulos(e);
    return rs.some((p, i) => rs.some((q, j) => i < j && p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h));
  };
  let r = a.pedir('maquina', { id: 'caca' });
  assert.equal(r.estado.layout.caca.length, 1);
  // salão cheio: 26 lugares com as maiores peças
  for (let i = 0; i < 5; i++) a.pedir('melhorar', { id: 'salao' });
  for (const [id, n] of [['roleta', 8], ['vinte', 4], ['poker', 2], ['caca', 11]]) for (let i = 0; i < n; i++) r = a.pedir('maquina', { id });
  const e = r.estado;
  assert.deepEqual([e.layout.caca.length, e.layout.roleta.length, e.layout.vinte.length, e.layout.poker.length], [12, 8, 4, 2]);
  assert.ok(!sobrepoe(e), 'peças sobrepostas');
  for (const p of R.retangulos(e)) assert.ok(R.cabe(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `${p.tipo} fora do lugar`);
  // mover: pra cima de outra peça, pra porta ou pra fora não pode; pra um vazio pode
  const s = R.sala(e);
  const [bx, by] = e.layout.bar[0];
  assert.equal(a.pedir('mover', { tipo: 'caca', i: 0, x: bx, y: by }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('mover', { tipo: 'dados', i: 0, x: s.porta.x, y: s.porta.y }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('mover', { tipo: 'vaso', i: 0, x: s.w, y: 5 }).erro, 'Não cabe aí.');
  assert.ok(a.pedir('mover', { tipo: 'nada', i: 0, x: 1, y: 3 }).erro);
  assert.ok(a.pedir('mover', { tipo: 'caca', i: 99, x: 1, y: 3 }).erro);
  let livre = null;
  for (let y = R.PAREDE; y < s.h && !livre; y++) for (let x = 0; x < s.w && !livre; x++) if (R.cabe(e, 'dados', x, y, { tipo: 'dados', i: 0 })) livre = [x, y];
  r = a.pedir('mover', { tipo: 'dados', i: 0, x: livre[0], y: livre[1] });
  assert.deepEqual(r.estado.layout.dados[0], livre);
});

test('estado antigo sem layout ganha um ao carregar', () => {
  const e = R.novoEstado(0);
  delete e.layout;
  e.maquinas.caca = 3; e.maquinas.roleta = 2;
  R.avancar(e, 1000);
  assert.equal(e.layout.caca.length, 3);
  assert.equal(e.layout.roleta.length, 2);
  assert.equal(e.layout.bar.length, 1);
});

test('fazendeiro: dá pra escolher a próxima cultura e arrancar', () => {
  const { conectar, fichas, passar } = montar();
  const a = conectar('Ana');
  a.pedir('ver');
  fichas.ajustar('Ana', 1_000_000);
  a.pedir('construir', { id: 'moinho' });
  a.pedir('comprarBicho', { tipo: 'galinha' });
  a.pedir('comprarBicho', { tipo: 'galinha' });
  a.pedir('plantarVazios', { cultura: 'trigo' });
  for (let k = 0; k < 7; k++) { passar(3 * R.MIN); a.pedir('colherTudo'); }
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 3 && k * 3 + j < 10; j++) a.pedir('produzir', { receita: 'farinha' });
    passar(R.RECEITAS.farinha.tempo);
    a.pedir('recolherFabrica', { id: 'moinho' });
  }
  for (let i = 0; i < 5; i++) a.pedir('arrancar', { i });
  a.pedir('melhorar', { id: 'fazendeiro' });
  a.pedir('liberar', { cultura: 'morango' });
  a.pedir('plantar', { i: 0, cultura: 'milho' });
  a.pedir('plantar', { i: 1, cultura: 'milho' });
  assert.ok(a.pedir('proxima', { i: 0, cultura: 'laranja' }).erro, 'semente não liberada');
  assert.ok(a.pedir('proxima', { i: 2, cultura: 'morango' }).erro, 'canteiro vazio');
  let r = a.pedir('proxima', { i: 0, cultura: 'morango' });
  assert.equal(r.estado.canteiros[0].proxima, 'morango');
  // passa a colheita do milho: o fazendeiro colhe e replanta morango no 0 e milho no 1
  passar(R.CULTURAS.milho.tempo + 1000);
  r = a.pedir('ver');
  assert.equal(r.estado.canteiros[0].cultura, 'morango');
  assert.equal(r.estado.canteiros[0].proxima, undefined);
  assert.equal(r.estado.canteiros[1].cultura, 'milho');
  // trocar todos e voltar atrás
  r = a.pedir('proximaTodos', { cultura: 'milho' });
  assert.equal(r.estado.canteiros[0].proxima, 'milho');
  r = a.pedir('proxima', { i: 0, cultura: null });
  assert.equal(r.estado.canteiros[0].proxima, undefined);
  // arrancar esvazia na hora
  r = a.pedir('arrancar', { i: 1 });
  assert.equal(r.estado.canteiros[1], null);
  assert.ok(a.pedir('arrancar', { i: 1 }).erro);
});

test('temporada global: começa sem tirar coins, acaba às 03h e recomeça todo mundo com 5.000', () => {
  const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-temporada-'));
  let relogio = Date.UTC(2026, 10, 28, 6, 10); // 28/11, 03h10 em Brasília (dia do lançamento)
  const agora = () => relogio;
  const fichas = new FichasStore(diretorio, agora);
  fichas.pegar('Pobre'); fichas.mover('Pobre', 300 - fichas.resumo('Pobre').saldo);
  fichas.pegar('Rico'); fichas.mover('Rico', 8000 - fichas.resumo('Rico').saldo);
  const cassino = criarCassino({ io: {}, fichas, diretorio, agora });
  assert.equal(fichas.resumo('Pobre').saldo, 5000, 'quem tem menos sobe pra 5.000');
  assert.equal(fichas.resumo('Rico').saldo, 8000, 'ninguém perde coins no lançamento');
  const t = cassino.temporada();
  assert.equal(t.numero, 1);
  assert.equal(new Date(t.fim).getUTCHours(), 6, 'acaba às 03h de Brasília');
  assert.ok(t.fim - t.inicio >= R.MIN_DIAS_TEMPORADA * R.DIA && t.fim - t.inicio < (R.MIN_DIAS_TEMPORADA + 31) * R.DIA);
  assert.equal(new Date(t.fim).toISOString().slice(8, 16), '01T06:00', 'acaba num dia 1, às 03h de Brasília');

  const ouvintes = {}, avisos = [];
  cassino.conectar({ id: 'Ana', on(ev, fn) { ouvintes[ev] = fn; }, emit(ev) { avisos.push(ev); } }, { name: 'Ana', accessId: 'Ana', accountId: 'Ana' });
  const pedir = (acao, extra = {}) => { let r; ouvintes.cassino({ acao, ...extra }, x => { r = x; }); return r; };
  assert.ok(!pedir('maquina', { id: 'caca' }).erro);
  let r = pedir('ver');
  assert.deepEqual([r.temporada.numero, r.fimTemporada], [1, null]);

  relogio = t.fim - 60e3; cassino.verificarTemporada();
  assert.equal(cassino.temporada().numero, 1, 'um minuto antes ainda não acabou');
  relogio = t.fim + 30e3; cassino.verificarTemporada();
  assert.equal(cassino.temporada().numero, 2);
  assert.ok(avisos.includes('cassino-temporada'), 'quem está com o cassino aberto é avisado');
  r = pedir('ver');
  assert.equal(r.estado.maquinas.caca, 0, 'cassino recomeça do zero');
  assert.equal(r.estado.estrelas, R.ESTRELAS_BASE, 'quem não chegou no máximo ganha 1 estrela');
  assert.equal(r.estado.temporada, 2);
  assert.deepEqual([r.fimTemporada.numero, r.fimTemporada.novas], [1, R.ESTRELAS_BASE]);
  for (const quem of ['Pobre', 'Rico', 'Ana']) assert.equal(fichas.resumo(quem).saldo, R.FICHAS_TEMPORADA, quem);
  assert.equal(cassino.temporada().inicio, t.fim, 'a próxima conta a partir do fim, não de agora');

  // Reinício: a temporada continua a mesma e não mexe nas carteiras de novo.
  cassino.gravar(); cassino.parar();
  fichas.mover('Rico', 100 - fichas.resumo('Rico').saldo);
  const depois = criarCassino({ io: {}, fichas, diretorio, agora });
  assert.equal(depois.temporada().numero, 2);
  assert.equal(fichas.resumo('Rico').saldo, 100);
  depois.parar();
});

test('salão de antes da 5.1.5 sobe pro degrau novo sem perder lugar', () => {
  const lugaresDe = antigo => {
    const e = R.novoEstado(Date.UTC(2026, 10, 25, 15));
    delete e.salao2; e.niveis.salao = antigo;
    return R.lugares(R.migrarSalao(R.migrarSalao(e)));
  };
  assert.deepEqual([0, 1, 2, 3, 4].map(lugaresDe), [6, 10, 14, 21, 26]);
});

test('qualquer combinação de máquinas cabe na sala, comprando uma de cada vez', () => {
  const ids = Object.keys(R.MAQUINAS);
  for (let n = 0; n < R.MELHORIAS.salao.valores.length; n++) {
    for (let p = 0; p <= 2; p++) for (let v = 0; v <= 4; v++) for (let r = 0; r <= 8; r++) {
      const quer = { poker: p, vinte: v, roleta: r, caca: Math.min(R.MAQUINAS.caca.max, R.MELHORIAS.salao.valores[n] - p - v - r) };
      if (quer.caca < 0) continue;
      const e = R.novoEstado(0);
      e.niveis.salao = n;
      // compra na ordem mais difícil: as pequenas primeiro, as mesas grandes por último
      for (const id of ['caca', 'roleta', 'vinte', 'poker']) while (e.maquinas[id] < quer[id]) { e.maquinas[id]++; R.garantirLayout(e); }
      for (const id of ids) assert.equal(e.layout[id].length, quer[id], `salão ${n}, ${JSON.stringify(quer)}: ${id} sem lugar`);
      const rs = R.retangulos(e);
      assert.equal(rs.length, R.usados(e) + 5);
      for (const q of rs) assert.ok(R.cabe(e, q.tipo, q.x, q.y, { tipo: q.tipo, i: q.i }));
    }
  }
});

test('fazenda de antes da 5.1.6: celeiro sobe pro degrau novo e a irrigação volta em coins', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-fazenda2-'));
  const t = Date.UTC(2026, 10, 25, 15);
  const velho = celeiro => { const e = R.novoEstado(t); delete e.fazenda2; delete e.encomendas; delete e.visto; e.niveis.celeiro = celeiro; return e; };
  assert.deepEqual([0, 1, 2, 3].map(n => { const e = velho(n); R.migrarFazenda(e); return R.capacidadeCeleiro(e); }), [60, 200, 750, 1500]);
  const comIrrigacao = velho(1); comIrrigacao.niveis.irrigacao = 1;
  fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify({ version: 1, jogadores: { Ana: { nome: 'Ana', estado: comIrrigacao }, Bia: { nome: 'Bia', estado: velho(2) } } }));
  const { conectar } = montar({ diretorio: dir });
  const a = conectar('Ana'), b = conectar('Bia');
  const r = a.pedir('ver');
  assert.equal(r.estado.niveis.irrigacao, undefined);
  assert.equal(r.estado.encomendas, undefined, '6.0: a Carga substituiu as encomendas');
  assert.equal(a.saldo - b.saldo, 6000, 'só quem tinha irrigação recebe');
  apagarNoFim(dir);
});

test('ajuda: quem recebe ganha metade da renda por hora de quem ajudou', () => {
  const t = Date.UTC(2026, 0, 5, 12);
  const rico = R.novoEstado(t), pobre = R.novoEstado(t);
  rico.maquinas.caca = 11; rico.maquinas.roleta = 8;
  pobre.fichas = 0; rico.fichas = 0;
  const dado = R.acoes.ajudar(rico, 'pobre', t);
  assert.equal(dado.valor, Math.max(15, Math.floor(R.taxaHora(rico, t) / 2)));
  assert.ok(dado.valor > Math.floor(R.taxaHora(pobre, t) / 2), 'cassino maior ajuda mais');
  assert.equal(R.receberAjuda(pobre, dado.valor), dado.valor);
  assert.equal(pobre.fichas, dado.valor);
  assert.equal(R.receberAjuda(pobre, 3), 15, 'mínimo de 15');
});

test('fama das mesas: apostar sobe o nível, +5% por nível só naquele tipo, poker até 100 mãos por dia, zera na temporada', () => {
  const { conectar, cassino, fichas } = montar();
  const a = conectar('Ana');
  a.pedir('ver'); fichas.ajustar('Ana', 10000);
  a.pedir('maquina', { id: 'caca' }); a.pedir('maquina', { id: 'roleta' });
  const taxa = () => R.taxaBase(a.pedir('ver').estado), base = R.MAQUINAS.caca.taxa + R.MAQUINAS.roleta.taxa;
  assert.equal(taxa(), base);
  cassino.fama('Ana', 'roleta', 9999);
  assert.equal(taxa(), base);
  assert.deepEqual(a.avisos, []);
  cassino.fama('Ana', 'roleta', 1);
  assert.deepEqual(a.avisos.at(-1), ['cassino-fama', { tipo: 'roleta', nivel: 1 }]);
  assert.ok(Math.abs(taxa() - (R.MAQUINAS.caca.taxa + R.MAQUINAS.roleta.taxa * 1.05)) < 1e-9);
  cassino.fama('Ana', 'roleta', 2e6);
  assert.equal(R.nivelFama(a.pedir('ver').estado, 'roleta'), 5);
  assert.ok(Math.abs(taxa() - (R.MAQUINAS.caca.taxa + R.MAQUINAS.roleta.taxa * 1.25)) < 1e-9);
  // poker conta mãos, com teto por dia
  for (let i = 0; i < 150; i++) cassino.fama('Ana', 'poker', 1);
  let e = a.pedir('ver').estado;
  assert.equal(e.fama.poker, 100);
  assert.equal(R.nivelFama(e, 'poker'), 2);
  // tipo estranho e conta sem chave são ignorados
  cassino.fama('Ana', 'constructor', 1e9); cassino.fama('', 'caca', 1e9);
  assert.equal(R.nivelFama(a.pedir('ver').estado, 'caca'), 0);
  const { estado } = R.fimTemporada(a.pedir('ver').estado, Date.UTC(2026, 11, 30));
  assert.deepEqual(estado.fama, {});
});

test('fama do poker: o teto de 100 mãos volta no dia seguinte', () => {
  const e = R.novoEstado(Date.UTC(2026, 10, 25, 15));
  const t = Date.UTC(2026, 10, 25, 15);
  assert.equal(R.registrarFama(e, 'poker', 120, t), 2);
  assert.equal(e.fama.poker, 100);
  R.registrarFama(e, 'poker', 50, t + R.DIA);
  assert.equal(e.fama.poker, 150);
});

test('fazenda 5.2: começa sem construções; constrói moinho e galinheiro, galinha bota ovo, padaria faz pão', () => {
  const { conectar, passar } = montar({ teste: true }); // começa com 5.000
  const ana = conectar('Ana');
  let r = ana.pedir('ver');
  assert.equal(r.estado.bichos.galinha.length, 0, 'começa só com celeiro, canteiros e barraquinha');
  assert.equal(r.estado.fabricas.moinho, undefined, 'moinho é comprado na loja');
  assert.deepEqual(R.retangulosFazenda(r.estado).map(p => p.tipo), ['celeiro', 'barraquinha', 'correio', 'campo']);
  // constrói moinho e galinheiro (1ª + 2ª galinha)
  const s0 = ana.saldo;
  assert.ok(!ana.pedir('construir', { id: 'moinho' }).erro);
  assert.equal(ana.saldo, s0 - R.FABRICAS.moinho.custo);
  assert.ok(!ana.pedir('comprarBicho', { tipo: 'galinha' }).erro);
  assert.ok(!ana.pedir('comprarBicho', { tipo: 'galinha' }).erro);
  r = ana.pedir('ver');
  assert.equal(r.estado.bichos.galinha.length, 2);
  assert.equal(r.estado.fazendaLayout.moinho.length, 1);
  assert.equal(r.estado.fazendaLayout.galinheiro.length, 1);
  assert.match(ana.pedir('alimentar', { tipo: 'galinha' }).erro, /ração/);
  // colhe milho pra fazer ração e cumpre Marco 2 (35 colheitas + 10 produções + Moinho + 2 Galinhas)
  ana.pedir('plantarVazios', { cultura: 'milho' });
  for (let k = 0; k < 7; k++) { passar(R.CULTURAS.milho.tempo); ana.pedir('colherTudo'); }
  assert.equal(ana.pedir('ver').estado.estoque.milho, 35);
  ana.pedir('produzir', { receita: 'racao' });
  assert.match(ana.pedir('recolherFabrica', { id: 'moinho' }).erro, /pronto/);
  passar(R.RECEITAS.racao.tempo);
  assert.equal(ana.pedir('recolherFabrica', { id: 'moinho' }).resultado.recolhidos, 3);
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < 3; j++) ana.pedir('produzir', { receita: 'racao' });
    passar(R.RECEITAS.racao.tempo);
    ana.pedir('recolherFabrica', { id: 'moinho' });
  }
  r = ana.pedir('alimentar', { tipo: 'galinha' });
  assert.equal(r.resultado.alimentados, 2);
  assert.equal(r.estado.despensa.racao, 28);
  ana.pedir('venderItem', { item: 'racao', n: 20 }); // libera espaço na despensa pra farinha e ovos
  assert.match(ana.pedir('recolher', { tipo: 'galinha' }).erro, /pronto/);
  passar(R.BICHOS.galinha.tempo);
  r = ana.pedir('recolher', { tipo: 'galinha' });
  assert.equal(r.resultado.recolhidos, 2);
  assert.equal(r.estado.despensa.ovo, 2);
  assert.ok(r.estado.bichos.galinha.every(b => b.comeu === null), 'voltam a ter fome');
  // padaria: já no Marco 2 (15 colheitas + moinho + galinha), precisa construir e ter os ingredientes
  assert.match(ana.pedir('produzir', { receita: 'pao' }).erro, /padaria/i);
  const antes = ana.saldo;
  ana.pedir('construir', { id: 'padaria' });
  assert.equal(ana.saldo, antes - R.FABRICAS.padaria.custo);
  // colhe trigo e mói farinha pro pão caseiro (2 farinha + 1 ovo)
  ana.pedir('loteCanteiros', { indices: [0, 1, 2], modo: 'arrancar' });
  ana.pedir('plantarVazios', { cultura: 'trigo' });
  passar(R.CULTURAS.trigo.tempo);
  ana.pedir('colherTudo');
  ana.pedir('produzir', { receita: 'farinha' });
  passar(R.RECEITAS.farinha.tempo);
  ana.pedir('recolherFabrica', { id: 'moinho' });
  r = ana.pedir('produzir', { receita: 'pao' });
  assert.equal(r.estado.despensa.ovo, 1);
  assert.equal(r.estado.despensa.farinha, 0);
  assert.equal(r.estado.fabricas.padaria.fila[0].receita, 'pao');
  // vender na feira paga metade do valor
  const s = ana.saldo;
  assert.equal(ana.pedir('venderItem', { item: 'ovo', n: 1 }).resultado.valor, R.ITENS.ovo.valor / 2);
  assert.equal(ana.saldo, s + R.ITENS.ovo.valor / 2);
});

test('fazenda 6.0: a fábrica produz em paralelo nos espaços disponíveis e trava em 3', () => {
  const e = R.novoEstado(0);
  R.acoes.construir(e, 'moinho');
  e.estoque.milho = 20; e.estoque.trigo = 20;
  // coloca farinha (3m) e 2 rações (2m): todas começam juntas no t=0!
  assert.ok(R.acoes.produzir(e, 'farinha', 0).ok);
  assert.ok(R.acoes.produzir(e, 'racao', 0).ok);
  assert.ok(R.acoes.produzir(e, 'racao', 0).ok);
  assert.match(R.acoes.produzir(e, 'racao', 0).erro, /espaços|ocupados/);
  assert.deepEqual(e.fabricas.moinho.fila.map(p => p.fim), [R.RECEITAS.farinha.tempo, R.RECEITAS.racao.tempo, R.RECEITAS.racao.tempo]);
  // aos 2 min, as 2 rações já saem mesmo tendo sido postas depois da farinha (3m)!
  assert.equal(R.acoes.recolherFabrica(e, 'moinho', R.RECEITAS.racao.tempo).recolhidos, 6);
  assert.equal(e.fabricas.moinho.fila.length, 1, 'farinha continua rodando até 3m');
  // despensa cheia: o que não cabe espera na fábrica
  e.despensa.ovo = R.capacidadeDespensa(e) - R.totalDespensa(e) - 1;
  assert.match(R.acoes.recolherFabrica(e, 'moinho', 5 * R.MIN).erro, /cheia/);
  assert.equal(e.fabricas.moinho.fila.length, 1);
});

test('balcão: atender paga no prazo, quem espera demais vai embora e o pedido é o mesmo no app', () => {
  const { conectar, passar } = montar();
  const ana = conectar('Ana');
  let r = ana.pedir('ver');
  assert.equal(r.estado.balcao.length, R.BALCAO.vagas);
  // o app, com as mesmas regras, chega no mesmo pedido
  const copia = structuredClone(r.estado);
  assert.deepEqual(R.avancar(copia, r.agora).balcao, r.estado.balcao);
  const i = 0, p = r.estado.balcao[i];
  const antes = ana.saldo;
  // sem os itens, recusa
  assert.match(ana.pedir('atender', { i, n: p.n }).erro, /Falta/);
  // pedido que a pessoa não viu (outra janela atendeu e chegou outro) é recusado
  assert.match(ana.pedir('atender', { i, n: p.n + 99 }).erro, /já foi atendido/);
  assert.match(ana.pedir('dispensar', { i }).erro, /já foi atendido/, 'sem o número também não');
  assert.ok(!ana.pedir('dispensar', { i: 1, n: r.estado.balcao[1].n }).erro);
  // depois do prazo, o vizinho foi embora e outro chega
  passar(R.BALCAO.prazo + R.BALCAO.espera);
  r = ana.pedir('ver');
  assert.ok(r.estado.balcao[i].itens, 'chegou outro');
  assert.notDeepEqual(r.estado.balcao[i], p);
  assert.equal(ana.saldo, antes);
});

test('balcão: atender tira da despensa e do celeiro e paga 1,6× o valor', () => {
  const e = R.novoEstado(0);
  e.balcao[0] = { itens: { ovo: 2, milho: 3 }, paga: 42, ate: R.MIN };
  e.despensa.ovo = 2; e.estoque.milho = 3;
  e.fichas = 0;
  const esperado = Math.round(42 * (R.bonusDoDia(0)?.id === 'balcao' ? 1.25 : 1));
  assert.equal(R.acoes.atender(e, 0, 0).valor, esperado);
  assert.equal(e.fichas, esperado);
  assert.equal(e.despensa.ovo, 0);
  assert.equal(e.estoque.milho, 0);
  assert.match(R.acoes.atender(e, 0, 0).erro, /embora/);
});

test('barraquinha (regras): faixa de preço, compra entre contas e devolução', () => {
  const vend = R.novoEstado(0), comp = R.novoEstado(0);
  vend.despensa.ovo = 5;
  const [min, max] = R.faixaPreco('ovo', 3);
  assert.deepEqual([min, max], [1, 360]); // 5.2.4: de 1 coin até 10× o valor justo (ovo 12 × 3)
  assert.match(R.acoes.porNaBarraca(vend, 0, 'ovo', 3, max + 1).erro, /preço/);
  assert.ok(R.acoes.porNaBarraca(vend, 0, 'ovo', 3, 30).ok);
  assert.equal(vend.despensa.ovo, 2);
  comp.fichas = 10;
  assert.match(R.acoes.comprarDaBarraca(comp, vend.barraca[0]).erro, /Coins/);
  comp.fichas = 100;
  assert.ok(R.acoes.comprarDaBarraca(comp, vend.barraca[0]).ok);
  assert.equal(comp.fichas, 70);
  assert.equal(comp.despensa.ovo, 3);
  vend.fichas = 0;
  R.venderDaBarraca(vend, 0);
  assert.equal(vend.fichas, 30);
  assert.equal(vend.ganhoTemporada, 30);
  assert.equal(vend.barraca[0], null);
  // tirar da barraca devolve
  assert.ok(R.acoes.porNaBarraca(vend, 1, 'ovo', 2, 16).ok);
  assert.ok(R.acoes.tirarDaBarraca(vend, 1).ok);
  assert.equal(vend.despensa.ovo, 2);
});

test('barraquinha pelo servidor: compra de amigo avisa o dono e recusa oferta trocada', () => {
  const { conectar, passar } = montar();
  const ana = conectar('Ana'), bia = conectar('Bia');
  ana.pedir('ver'); bia.pedir('ver');
  assert.match(ana.pedir('porNaBarraca', { vaga: 0, item: 'ovo', qtd: 1, preco: 8 }).erro, /não tem/);
  // Ana colhe milho e põe 3 porções à venda
  ana.pedir('plantarVazios', { cultura: 'milho' });
  passar(R.CULTURAS.milho.tempo);
  ana.pedir('colherTudo');
  assert.ok(!ana.pedir('porNaBarraca', { vaga: 0, item: 'milho', qtd: 3, preco: 10 }).erro);
  // oferta diferente da que está lá (preço trocado) é recusada
  assert.match(bia.pedir('comprarBarraca', { chave: 'Ana', vaga: 0, item: 'milho', qtd: 3, preco: 6 }).erro, /comprou antes/);
  const sa = ana.saldo, sb = bia.saldo;
  const r = bia.pedir('comprarBarraca', { chave: 'Ana', vaga: 0, item: 'milho', qtd: 3, preco: 10 });
  assert.equal(r.resultado.valor, 10);
  assert.equal(bia.saldo, sb - 10);
  assert.equal(ana.saldo, sa + 10);
  assert.equal(r.estado.estoque.milho, 3, 'o milho foi pro celeiro da Bia');
  assert.deepEqual(ana.avisos.at(-1), ['cassino-barraca', { nome: 'Bia', item: 'milho', qtd: 3, preco: 10 }]);
  assert.match(bia.pedir('comprarBarraca', { chave: 'Ana', vaga: 0, item: 'milho', qtd: 3, preco: 10 }).erro, /comprou antes/, 'não compra duas vezes');
});

test('gorjetas: só com máquina, cada uma uma vez, VIP paga mais e tem limite por dia', () => {
  const e = R.novoEstado(Date.UTC(2026, 11, 2, 15));
  const t = e.inicio + 60e3;
  assert.deepEqual(R.gorjetasEm(e, t), [], 'sem máquina, sem cliente');
  e.maquinas.caca = 3;
  // acha uma gorjeta aparecendo
  let g = null, quando = t;
  for (; !g; quando += R.GORJETA.intervalo) g = R.gorjetasEm(e, quando)[0];
  quando -= R.GORJETA.intervalo;
  e.fichas = 0;
  const r = R.acoes.gorjeta(e, g.id, quando);
  assert.ok(r.ok && r.valor >= 2);
  assert.equal(e.fichas, r.valor);
  assert.match(R.acoes.gorjeta(e, g.id, quando).erro, /já foi/, 'não pega duas vezes');
  assert.ok(!R.gorjetasEm(e, quando).some(x => x.id === g.id), 'some da tela');
  // id inventado (sem gorjeta sorteada) ou fora da hora é recusado
  assert.match(R.acoes.gorjeta(e, g.id + 1e6, quando).erro, /já foi/);
  // VIP vale bem mais que a comum
  assert.ok(R.valorGorjeta(e, true, quando) > R.valorGorjeta(e, false, quando) * 5);
  e.gorjetasHoje = R.GORJETA.porDia;
  assert.deepEqual(R.gorjetasEm(e, quando), []);
});

test('save de antes da 5.2 ganha a estrutura da fazenda nova (despensa, balcão, barraquinha, grade) ao carregar', () => {
  const e = R.novoEstado(0);
  for (const k of ['fazenda3', 'fazenda4', 'fazendaLayout', 'bichos', 'fabricas', 'despensa', 'balcao', 'barraca', 'balcaoN', 'gorjetasPegas', 'gorjetasHoje']) delete e[k];
  delete e.niveis.despensa;
  R.avancar(e, R.HORA);
  assert.equal(e.bichos.galinha.length, 0, 'só celeiro e canteiros vêm de padrão');
  assert.equal(Object.keys(e.fabricas).length, 0);
  assert.equal(e.fazenda4, true);
  assert.deepEqual(R.retangulosFazenda(e).map(p => p.tipo), ['celeiro', 'barraquinha', 'correio', 'campo']);
  assert.equal(R.capacidadeDespensa(e), R.MELHORIAS.despensa.valores[0]);
  assert.equal(e.balcao.filter(v => v.itens).length, R.BALCAO.vagas);
});

test('feira: vender de 1 em 1 não paga mais que vender tudo junto', () => {
  const um = R.novoEstado(0), junto = R.novoEstado(0);
  um.despensa.racao = junto.despensa.racao = 6;
  um.fichas = junto.fichas = 0;
  for (let k = 0; k < 6; k++) R.acoes.venderItem(um, 'racao', 1);
  R.acoes.venderItem(junto, 'racao', null);
  assert.equal(junto.fichas, 3);
  assert.equal(um.fichas, junto.fichas);
});

test('ação que mexe em coins grava o cassino na hora (queda logo depois não paga de novo)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-gravar-'));
  try {
    const { conectar, passar } = montar({ diretorio: dir });
    const ana = conectar('Ana'), bia = conectar('Bia');
    ana.pedir('ver'); bia.pedir('ver');
    ana.pedir('plantarVazios', { cultura: 'milho' });
    passar(R.CULTURAS.milho.tempo);
    ana.pedir('colherTudo');
    ana.pedir('porNaBarraca', { vaga: 0, item: 'milho', qtd: 3, preco: 10 });
    assert.ok(!bia.pedir('comprarBarraca', { chave: 'Ana', vaga: 0, item: 'milho', qtd: 3, preco: 10 }).erro);
    // sem esperar o timer de 1 s: o disco já tem as duas contas atualizadas
    const salvo = JSON.parse(fs.readFileSync(path.join(dir, 'cassino.json'), 'utf8'));
    assert.equal(salvo.jogadores.Ana.estado.barraca[0], null, 'a oferta saiu da barraca da Ana');
    assert.equal(salvo.jogadores.Bia.estado.estoque.milho, 3, 'o milho está no celeiro da Bia');
  } finally { apagarNoFim(dir); }
});

test('caça-níquel estreito cola lado a lado com folga 0 e respeita folga com outras peças', () => {
  assert.equal(R.PECAS.caca.w, 2);
  assert.equal(R.PECAS.caca.h, 6);
  const e = R.novoEstado(0);
  e.maquinas.caca = 4;
  R.garantirLayout(e);
  assert.equal(e.layout.caca.length, 4);
  // comprados automaticamente ficam colados lado a lado (dx = w = 2, mesmo y)
  for (let i = 1; i < 4; i++) {
    assert.equal(e.layout.caca[i][0] - e.layout.caca[i - 1][0], R.PECAS.caca.w);
    assert.equal(e.layout.caca[i][1], e.layout.caca[0][1]);
  }
  const [x0, y0] = e.layout.caca[0];
  // com folga 2: cabe colado ao lado de outro caça-níquel, mas não colado embaixo nem em uma roleta
  assert.equal(R.cabe(e, 'caca', x0 + R.PECAS.caca.w * 4, y0, null, 2), true);
  assert.equal(R.cabe(e, 'caca', x0, y0 + R.PECAS.caca.h, null, 2), false);
  assert.equal(R.cabe(e, 'roleta', x0 + R.PECAS.caca.w * 4, y0, null, 2), false);
  // manualmente (folga 0) pode encostar em qualquer direção sem sobrepor
  assert.equal(R.cabe(e, 'caca', x0, y0 + R.PECAS.caca.h, null, 0), true);
  assert.equal(R.cabe(e, 'caca', x0 + 1, y0, null, 0), false);
});

test('migração de save com layout antigo (caça-níquel 4×6) preserva máquinas, fichas e demais peças', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-salao3-'));
  try {
    const t = Date.UTC(2026, 10, 25, 15);
    const antigo = R.novoEstado(t);
    delete antigo.salao3;
    antigo.niveis.salao = 2;
    antigo.maquinas = { caca: 6, roleta: 2, vinte: 1, poker: 0 };
    // layout antigo com caça-níqueis de largura 4 espaçados de 6 em 6 e roleta em posição escolhida
    antigo.layout = {
      bar: [[52, 3]],
      dados: [[47, 5]],
      vaso: [[1, 33], [66, 33]],
      caca: [[1, 3], [7, 3], [13, 3], [19, 3], [25, 3], [31, 3]],
      roleta: [[2, 14], [20, 14]],
      vinte: [[40, 14]],
      poker: [],
    };
    const fichasAntes = 12345;
    fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify({
      version: 1,
      temporada: { numero: 1, inicio: t, fim: Date.UTC(2027, 0, 1) },
      jogadores: { Ana: { nome: 'Ana', estado: antigo } },
    }));
    const { conectar, fichas } = montar({ diretorio: dir });
    fichas.pegar('Ana', 'Ana');
    fichas.ajustar('Ana', fichasAntes - fichas.resumo('Ana').saldo);
    const a = conectar('Ana');
    const r = a.pedir('ver');
    assert.equal(a.saldo, fichasAntes, 'não perde fichas');
    assert.deepEqual(r.estado.maquinas, { caca: 6, roleta: 2, vinte: 1, poker: 0 }, 'não perde máquinas');
    assert.equal(r.estado.layout.caca.length, 6);
    assert.deepEqual(r.estado.layout.roleta, [[2, 14], [20, 14]], 'preserva peças já arrumadas');
    assert.deepEqual(r.estado.layout.vinte, [[40, 14]]);
    // caça-níqueis antigos foram compactados colados lado a lado
    assert.equal(r.estado.layout.caca[1][0] - r.estado.layout.caca[0][0], R.PECAS.caca.w);
    assert.equal(r.estado.layout.dados.length, 2, 'dados rosas separados em 2 peças');
    const s = R.sala(r.estado);
    assert.ok(r.estado.layout.dados[0][0] < s.porta.x && r.estado.layout.dados[1][0] >= s.porta.x + s.porta.w, 'um dado de cada lado da porta');
    for (const p of R.retangulos(r.estado)) assert.ok(R.cabe(r.estado, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }));
  } finally {
    apagarNoFim(dir);
  }
});

test('dados rosas: 2 peças separadas nos lados da porta e ambas móveis pelo jogador', () => {
  const { conectar } = montar();
  const a = conectar('Ana');
  const r = a.pedir('ver');
  const s = R.sala(r.estado);
  assert.equal(r.estado.layout.dados.length, 2);
  assert.ok(r.estado.layout.dados[0][0] + R.PECAS.dados.w <= s.porta.x);
  assert.ok(r.estado.layout.dados[1][0] >= s.porta.x + s.porta.w);
  assert.ok(!a.pedir('mover', { tipo: 'dados', i: 0, x: 10, y: 12 }).erro);
  const r2 = a.pedir('mover', { tipo: 'dados', i: 1, x: 14, y: 12 });
  assert.ok(!r2.erro);
  assert.deepEqual(r2.estado.layout.dados, [[10, 12], [14, 12]]);
});

test('personalização do salão: chão, parede, peças soltas móveis, remoção e reset na temporada', () => {
  const { conectar } = montar({ teste: true });
  const a = conectar('Ana');
  let r = a.pedir('ver');
  assert.equal(r.estado.decoracao.chao, 'vermelho');
  assert.equal(r.estado.decoracao.parede, 'preta');
  const faltaAntes = R.faltamProMaximo(r.estado);
  const saldo0 = a.saldo;

  // troca chão pra azul (cobra) e volta pro vermelho e pro azul (grátis depois de comprado)
  r = a.pedir('decoracao', { categoria: 'chao', id: 'azul' });
  assert.ok(!r.erro);
  assert.equal(r.estado.decoracao.chao, 'azul');
  assert.equal(a.saldo, saldo0 - R.CHAOS.azul.custo);
  r = a.pedir('decoracao', { categoria: 'chao', id: 'vermelho' });
  assert.equal(r.estado.decoracao.chao, 'vermelho');
  assert.equal(a.saldo, saldo0 - R.CHAOS.azul.custo);
  r = a.pedir('decoracao', { categoria: 'chao', id: 'azul' });
  assert.equal(r.estado.decoracao.chao, 'azul');
  assert.equal(a.saldo, saldo0 - R.CHAOS.azul.custo);

  // troca parede pra bege e vermelha
  r = a.pedir('decoracao', { categoria: 'parede', id: 'bege' });
  assert.equal(r.estado.decoracao.parede, 'bege');
  r = a.pedir('decoracao', { categoria: 'parede', id: 'vermelha' });
  assert.equal(r.estado.decoracao.parede, 'vermelha');

  // compra uma de cada peça solta: entra na grade sem gastar vaga de máquina nem mexer no máximo
  for (const id of ['banquinho', 'cadeira', 'grade', 'luz']) {
    r = a.pedir('decoracao', { categoria: 'peca', id });
    assert.ok(!r.erro, id);
    assert.equal(r.estado.decoracao.pecas[id], 1);
    assert.equal(r.estado.layout[id].length, 1);
  }
  assert.equal(R.usados(r.estado), 0, 'peças decorativas não ocupam vaga de máquina');
  assert.equal(R.faltamProMaximo(r.estado), faltaAntes, 'decoração é só cosmético');

  // mover peça decorativa funciona na grade
  const rMov = a.pedir('mover', { tipo: 'luz', i: 0, x: 20, y: 15 });
  assert.ok(!rMov.erro);
  assert.deepEqual(rMov.estado.layout.luz[0], [20, 15]);

  // remover devolve parte dos coins sem contar como ganho da temporada
  const antesRem = a.saldo;
  const rRem = a.pedir('removerDecoracao', { id: 'grade' });
  assert.ok(!rRem.erro);
  assert.equal(rRem.resultado.valor, R.valorRemoverDecoracao('grade'));
  assert.equal(a.saldo, antesRem + R.valorRemoverDecoracao('grade'));
  assert.equal(rRem.estado.decoracao.pecas.grade, 0);
  assert.equal(rRem.estado.layout.grade.length, 0);
  assert.equal(rRem.estado.ganhoTemporada, 0);

  // entradas inválidas são recusadas
  assert.ok(a.pedir('decoracao', { categoria: 'chao', id: 'constructor' }).erro);
  assert.ok(a.pedir('decoracao', { categoria: 'outra', id: 'azul' }).erro);
  assert.ok(a.pedir('removerDecoracao', { id: 'grade' }).erro);
  assert.ok(a.pedir('removerDecoracao', { id: 'constructor' }).erro);

  // zera junto na temporada
  const fim = a.pedir('encerrarTemporada');
  assert.equal(fim.estado.decoracao.chao, 'vermelho');
  assert.equal(fim.estado.decoracao.parede, 'preta');
  assert.deepEqual(fim.estado.decoracao.pecas, { banquinho: 0, cadeira: 0, grade: 0, luz: 0 });
  assert.equal(fim.estado.layout.luz.length, 0);
});

test('fazenda em grade: comprar construções, validar posição/coins, mover e respeitar fixos', () => {
  const { conectar, fichas } = montar({ teste: true });
  const a = conectar('Ana');
  a.pedir('ver');
  fichas.ajustar('Ana', 50_000);
  const terreno = R.terrenoFazenda();
  const campo = { x: 1, y: 4 }; // posição padrão do 1º conjunto de canteiros (móvel desde a 6.0)
  const celeiro = { x: 42, y: 3 }; // posição padrão do celeiro (móvel desde a 5.2)

  // sem Marco 4 não dá pra construir o curral (vaca)
  assert.match(a.pedir('comprarBicho', { tipo: 'vaca' }).erro, /Marco 4/i);
  // posição inválida (em cima do campo ou do celeiro ou nos pinheiros) é recusada sem descontar coins
  const sAntes = a.saldo;
  assert.equal(a.pedir('construir', { id: 'moinho', x: campo.x, y: campo.y }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('construir', { id: 'moinho', x: celeiro.x, y: celeiro.y }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('construir', { id: 'moinho', x: 10, y: 0 }).erro, 'Não cabe aí.');
  assert.equal(a.saldo, sAntes, 'não desconta quando a posição é inválida');

  // constrói moinho (posição explícita) + galinheiro e maximiza os pré-requisitos pra testar o encaixe na grade
  assert.ok(!a.pedir('construir', { id: 'moinho', x: 33, y: 5 }).erro);
  assert.ok(!a.pedir('comprarBicho', { tipo: 'galinha' }).erro);
  // alcança Marco 2 com 15 colheitas manuais (3 rodadas de 5 canteiros)
  a.pedir('plantarVazios', { cultura: 'trigo' });
  const { passar } = { passar: null };
  // usa maximizarTeste parcial? Não: este teste não usa passar; basta testar moinho + galinheiro + padaria se tiver 15 colheitas.
  // Vamos testar com construir/mover na grade após maximizar os pré-requisitos de Marco 4 no estado.
  const r = a.pedir('ver');
  const e = r.estado;
  assert.deepEqual(e.fazendaLayout.moinho, [[33, 5]]);
  for (const tipo of ['celeiro', 'moinho', 'galinheiro', 'barraquinha']) {
    assert.equal(e.fazendaLayout[tipo].length, 1, `${tipo} posicionado`);
  }
  const rs = R.retangulosFazenda(e);
  for (const p of rs) assert.ok(R.cabeFazenda(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `${p.tipo} em lugar válido`);

  // mover na fazenda: aceita lugar livre e recusa sobreposição / fixos / tipo estranho
  assert.equal(a.pedir('mover', { mapa: 'fazenda', tipo: 'moinho', i: 0, x: campo.x, y: campo.y }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('mover', { mapa: 'fazenda', tipo: 'moinho', i: 0, x: celeiro.x, y: celeiro.y }).erro, 'Não cabe aí.');
  assert.ok(a.pedir('mover', { mapa: 'fazenda', tipo: 'caca', i: 0, x: 5, y: 28 }).erro, 'peça do salão não move na fazenda');
  assert.ok(a.pedir('mover', { mapa: 'fazenda', tipo: 'moinho', i: 99, x: 5, y: 28 }).erro);
  const rMov = a.pedir('mover', { mapa: 'fazenda', tipo: 'moinho', i: 0, x: 26, y: 26 });
  assert.ok(!rMov.erro);
  assert.deepEqual(rMov.estado.fazendaLayout.moinho[0], [26, 26]);

  // comprar mais galinhas não cria outro galinheiro e mantém a posição escolhida
  const posGalAntes = [...rMov.estado.fazendaLayout.galinheiro[0]];
  const rGal = a.pedir('comprarBicho', { tipo: 'galinha' });
  assert.equal(rGal.estado.bichos.galinha.length, 2);
  assert.equal(rGal.estado.fazendaLayout.galinheiro.length, 1);
  assert.deepEqual(rGal.estado.fazendaLayout.galinheiro[0], posGalAntes);

  // sem coins suficientes recusa comprar
  fichas.ajustar('Ana', -a.saldo);
  const rSem = a.pedir('comprarBicho', { tipo: 'galinha' });
  assert.equal(rSem.erro, 'Coins insuficientes.');

  // reset da temporada zera as construções compradas e mantém a barraquinha padrão
  const fim = a.pedir('encerrarTemporada');
  assert.deepEqual(R.retangulosFazenda(fim.estado).map(p => p.tipo), ['celeiro', 'barraquinha', 'correio', 'campo']);
  assert.equal(fim.estado.bichos.galinha.length, 0);
  assert.equal(Object.keys(fim.estado.fabricas).length, 0);
});

test('migração fazenda4: save existente com bichos, fábricas, filas, itens e coins ganha construções sem perder nada', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-fazenda4-'));
  try {
    const t = Date.UTC(2026, 10, 25, 15);
    const antigo = R.novoEstado(t);
    delete antigo.fazenda4;
    delete antigo.fazendaLayout;
    antigo.bichos = {
      galinha: [{ comeu: t - 5 * R.MIN }, { comeu: null }, { comeu: t - 20 * R.MIN }],
      vaca: [{ comeu: t - 10 * R.MIN }],
    };
    antigo.fabricas = {
      moinho: { fila: [{ receita: 'racao', fim: t + R.MIN }] },
      padaria: { fila: [{ receita: 'pao', fim: t + 4 * R.MIN }, { receita: 'croissant', fim: t + 19 * R.MIN }] },
      laticinio: { fila: [] },
    };
    antigo.despensa = { racao: 7, ovo: 4, leite: 2, pao: 1 };
    const fichasAntes = 9876;
    fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify({
      version: 1,
      temporada: { numero: 1, inicio: t, fim: Date.UTC(2027, 0, 1) },
      jogadores: { Ana: { nome: 'Ana', estado: antigo } },
    }));
    const { conectar, fichas } = montar({ diretorio: dir });
    fichas.pegar('Ana', 'Ana');
    fichas.ajustar('Ana', fichasAntes - fichas.resumo('Ana').saldo);
    const a = conectar('Ana');
    const r = a.pedir('ver');
    const e = r.estado;
    assert.equal(a.saldo, fichasAntes, 'não perde coins');
    assert.equal(e.fazenda4, true, 'ganha flag fazenda4');
    assert.equal(e.bichos.galinha.length, 3, 'mantém todas as galinhas');
    assert.equal(e.bichos.galinha[0].comeu, t - 5 * R.MIN, 'mantém estado de alimentação');
    assert.equal(e.bichos.vaca.length, 1, 'mantém as vacas');
    assert.equal(e.fabricas.moinho.fila.length, 1, 'mantém fila do moinho');
    assert.equal(e.fabricas.padaria.fila.length, 2, 'mantém fila da padaria');
    assert.equal(e.fabricas.padaria.fila[1].receita, 'croissant');
    assert.deepEqual(e.despensa, { racao: 7, ovo: 4, leite: 2, pao: 1 }, 'mantém itens da despensa');
    // todas as 5 construções + a barraquinha foram posicionadas automaticamente na grade sem colisão
    for (const tipo of ['moinho', 'padaria', 'laticinio', 'galinheiro', 'curral', 'barraquinha']) {
      assert.equal(e.fazendaLayout[tipo].length, 1, `${tipo} colocado na grade`);
    }
    for (const p of R.retangulosFazenda(e)) {
      assert.ok(R.cabeFazenda(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `${p.tipo} em posição válida`);
    }
  } finally {
    apagarNoFim(dir);
  }
});

test('barraquinha na cena: padrão, móvel, não removível, e migração encaixa num lugar livre sem mexer nas outras peças', () => {
  const { conectar } = montar({ teste: true });
  const a = conectar('Ana');
  const r = a.pedir('ver');
  assert.equal(r.estado.fazendaLayout.barraquinha.length, 1);
  const [bx, by] = r.estado.fazendaLayout.barraquinha[0];
  const terreno = R.terrenoFazenda();
  const campo = { x: 1, y: 4 }; // posição padrão do 1º conjunto de canteiros (móvel desde a 6.0)
  const celeiro = { x: 42, y: 3 }; // posição padrão do celeiro (móvel desde a 5.2)

  // mover barraquinha: aceita lugar livre, recusa fixos, topo, fora do terreno e índice inválido
  assert.equal(a.pedir('mover', { mapa: 'fazenda', tipo: 'barraquinha', i: 0, x: campo.x, y: campo.y }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('mover', { mapa: 'fazenda', tipo: 'barraquinha', i: 0, x: celeiro.x, y: celeiro.y }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('mover', { mapa: 'fazenda', tipo: 'barraquinha', i: 0, x: 20, y: 0 }).erro, 'Não cabe aí.');
  assert.equal(a.pedir('mover', { mapa: 'fazenda', tipo: 'barraquinha', i: 0, x: terreno.w, y: 20 }).erro, 'Não cabe aí.');
  assert.ok(a.pedir('mover', { mapa: 'fazenda', tipo: 'barraquinha', i: 1, x: 10, y: 20 }).erro);
  const mov = a.pedir('mover', { mapa: 'fazenda', tipo: 'barraquinha', i: 0, x: 10, y: 20 });
  assert.ok(!mov.erro);
  assert.deepEqual(mov.estado.fazendaLayout.barraquinha[0], [10, 20]);

  // não pode ser vendida, removida nem construída em duplicata
  assert.ok(a.pedir('venderMaquina', { id: 'barraquinha' }).erro);
  assert.ok(a.pedir('removerDecoracao', { id: 'barraquinha' }).erro);
  assert.ok(a.pedir('construir', { id: 'barraquinha' }).erro);

  // amigo de teste (visita) também tem barraquinha no layout
  const vis = a.pedir('visitar', { chave: 'demo-gg' });
  assert.equal(vis.amigo.estado.fazendaLayout.barraquinha.length, 1);

  // migração: fazenda que já tinha padaria em cima da posição preferida da barraquinha
  // ganha a barraquinha num lugar livre sem mover a padaria do jogador
  const e = R.novoEstado(0);
  e.fabricas.padaria = { fila: [] };
  e.fazendaLayout = { padaria: [[bx, by]] };
  R.garantirFazendaLayout(e);
  assert.deepEqual(e.fazendaLayout.padaria, [[bx, by]], 'mantém a posição escolhida pelo jogador');
  assert.equal(e.fazendaLayout.barraquinha.length, 1, 'ganha a barraquinha');
  assert.notDeepEqual(e.fazendaLayout.barraquinha[0], [bx, by], 'não sobrepõe a padaria');
  for (const p of R.retangulosFazenda(e)) {
    assert.ok(R.cabeFazenda(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `${p.tipo} em lugar válido`);
  }
});

test('cozinha do bar: vende de 1 a 3 de cada prato do cardápio por hora, até zerar', () => {
  const H = 3600e3;
  const e = R.novoEstado(0);
  e.maquinas.caca = 1; e.niveis.bar = 1; e.niveis.cofre = 3; e.estoque = {};
  R.avancar(e, 48 * H);
  e.cofre = 0; e.despensa = { queijo: 10, pao: 4, ovo: 8, leite: 5 };
  e.niveis.cardapio = 1; e.cardapio = ['queijo', 'ovo', 'leite'];
  const antes = { ...e.despensa }, cofre = e.cofre;
  // queijo, ovo e leite estão no cardápio; o pão não, então fica guardado
  assert.deepEqual(R.pratosNoBar(e).sort(), ['leite', 'ovo', 'queijo']);
  const ph = R.porHoraCozinha(e);
  assert.ok(ph >= 1 && ph <= 3);
  const esperado = ['queijo', 'ovo', 'leite'].reduce((t, k) => t + ph * R.precoPrato(e, k), 0);
  assert.ok(Math.abs(R.rendaCozinha(e) - esperado) < 1e-9);
  R.avancar(e, 48 * H + H / 6); // 10 min de cozinha
  assert.ok(Math.abs(e.despensa.queijo - (antes.queijo - ph / 6)) < 0.01);
  assert.equal(e.despensa.pao, 4);
  assert.ok(e.cofre > cofre);
  for (let h = 1; h <= 48; h++) { R.avancar(e, 48 * H + h * H); R.acoes.coletar(e); } // coletando, o bar não fecha
  for (const k of ['queijo', 'ovo', 'leite']) assert.equal(e.despensa[k], 0, k);
  assert.equal(e.despensa.pao, 4);
});

test('bar é só uma loja: não mexe nas máquinas, vende cada produto pelo preço do bar, Barman deixa o bar mais caro', () => {
  const e = R.novoEstado(0);
  e.maquinas.caca = 4; e.niveis.bar = 1; e.niveis.cofre = 3;
  const t = 48 * R.HORA;
  const soMaquinas = R.taxaHora(e, t);
  e.estoque = { milho: 50, laranja: 50 }; e.despensa = { queijo: 10 };
  e.culturas.laranja = true; e.cardapio = ['milho', 'laranja', 'queijo'];
  const n = R.consumoBar(e);
  assert.equal(R.precoBar(e, 'milho'), R.CULTURAS.milho.preco + R.BAR_EXTRA);
  const vendas = n * (R.precoBar(e, 'milho') + R.precoBar(e, 'laranja'));
  assert.ok(Math.abs(R.rendaBar(e) - vendas) < 1e-9);
  assert.ok(Math.abs(R.taxaHora(e, t) - (soMaquinas + vendas + R.rendaCozinha(e))) < 1e-9, 'máquinas rendem o mesmo com ou sem bar');
  const bar = R.rendaBar(e), cozinha = R.rendaCozinha(e);
  e.funcionarios.neves = true;
  assert.ok(Math.abs(R.rendaBar(e) - bar * R.BARMAN) < 1e-9);
  assert.ok(Math.abs(R.rendaCozinha(e) - cozinha * R.BARMAN) < 1e-9, '6.0: Barman encarece os pratos também');
  assert.equal(R.taxaBase(e), 4 * R.MAQUINAS.caca.taxa, 'Barman não mexe nas máquinas');
});

test('celeiro cheio: a colheita tira lugar do produto que tem mais, até igualar (vai pra feira)', () => {
  const e = R.novoEstado(0);
  e.niveis.celeiro = 4; // 300 porções
  e.estoque = { milho: 300 }; e.culturas.abacaxi = true;
  e.canteiros = [{ cultura: 'abacaxi', plantado: 0 }, null, null];
  const fichas = e.fichas;
  const r = R.acoes.colher(e, 0, R.CULTURAS.abacaxi.tempo);
  assert.ok(r.ok);
  assert.equal(e.estoque.abacaxi, R.CULTURAS.abacaxi.porcoes, 'o abacaxi entrou todo');
  assert.equal(e.estoque.milho, 300 - R.CULTURAS.abacaxi.porcoes);
  assert.ok(e.fichas > fichas && r.venda > 0, 'o milho que saiu foi vendido na feira');
  // 5.2.4: o milho também entra, tirando do abacaxi (que tem mais), pra o bar não ficar sem milho
  e.estoque = { abacaxi: 300 };
  e.canteiros[0] = { cultura: 'milho', plantado: 0 };
  R.acoes.colher(e, 0, R.CULTURAS.milho.tempo);
  assert.equal(e.estoque.milho, R.CULTURAS.milho.porcoes);
  assert.equal(e.estoque.abacaxi, 300 - R.CULTURAS.milho.porcoes);
  // nunca passa do igual: a que chegou fica no máximo com o mesmo que a maior
  e.estoque = { abacaxi: 296, laranja: 4 };
  e.canteiros[0] = { cultura: 'laranja', plantado: 0 };
  R.acoes.colher(e, 0, R.CULTURAS.laranja.tempo);
  assert.ok(e.estoque.laranja <= e.estoque.abacaxi + 1e-6, 'a que chegou não passa da que tinha mais');
  assert.ok(Math.abs(R.totalEstoque(e) - 300) < 1e-6, 'o celeiro continua cheio, sem passar');
});

test('tratador dá ração e recolhe sozinho nas horas do fazendeiro; moinho maior aumenta a fila', () => {
  const H = 3600e3;
  const e = R.novoEstado(0);
  e.fichas = 1e6;
  assert.ok(R.acoes.comprarBicho(e, 'galinha').ok);
  assert.equal(R.acoes.melhorar(e, 'moinho').erro, 'Construa o moinho primeiro.');
  assert.ok(R.acoes.construir(e, 'moinho').ok);
  assert.ok(R.acoes.melhorar(e, 'moinho').ok);
  assert.equal(R.filaDe(e, 'moinho'), 6);
  assert.equal(R.filaDe(e, 'padaria'), R.FILA);
  assert.equal(R.fazDe(e, 'racao'), 4, 'nível 2 do moinho: 4 rações por receita');
  assert.equal(R.fazDe(e, 'pao'), 1);
  e.despensa.racao = 10;
  // sem tratador a galinha não come sozinha
  R.avancar(e, H);
  assert.equal(e.despensa.ovo || 0, 0);
  assert.match(R.acoes.melhorar(e, 'tratador').erro, /Marco 3/);
  // cumpre Marco 3 (Estância) pra contratar o tratador
  e.marcoMax = 3;
  e.niveis.fazendeiro = 1; e.fabricas.padaria = { fila: [] }; e.fabricas.cafeteria = { fila: [] };
  e.maestria.moinho = R.MAESTRIA_METAS[0];
  while (e.canteiros.length < 10) e.canteiros.push(null);
  e.niveis.terreno = 1;
  assert.ok(R.acoes.melhorar(e, 'tratador').ok);
  e.visto = H; // você passou agora: o fazendeiro (e o tratador) trabalham 6 h
  R.avancar(e, 3 * H);
  assert.equal(e.despensa.ovo, 7, 'come no 1º minuto e dá um ovo a cada 15 min');
  assert.equal(e.despensa.racao, 2, 'a 8ª refeição já está no papo');
  R.avancar(e, 12 * H); // passou das 6 h: o que sobrou de ração continua lá
  assert.equal(e.despensa.racao, 0);
  assert.equal(e.despensa.ovo, 10);
});

test('segurança: +30% nos caça-níqueis e roletas, sem mexer no cofre', () => {
  const e = R.novoEstado(0);
  e.maquinas.caca = 2; e.maquinas.roleta = 1; e.maquinas.vinte = 1;
  const antes = R.taxaBase(e), cofre = R.cofreHoras(e);
  e.funcionarios.gg = true;
  assert.ok(Math.abs(R.taxaBase(e) - antes - (2 * R.MAQUINAS.caca.taxa + R.MAQUINAS.roleta.taxa) * 0.3) < 1e-9);
  assert.equal(R.cofreHoras(e), cofre);
});

test('cozinha caprichada (bar nível 2): pratos a 3× em vez de 1,4×', () => {
  const e = R.novoEstado(0);
  e.fichas = 1e6; e.despensa = { queijo: 20 }; e.cardapio = ['queijo'];
  assert.ok(R.acoes.melhorar(e, 'bar').ok);
  const antes = R.rendaCozinha(e);
  assert.equal(R.precoCozinha(e), R.COZINHA_PRECO);
  assert.ok(R.acoes.melhorar(e, 'bar').ok);
  assert.equal(e.niveis.bar, 2);
  assert.ok(Math.abs(R.rendaCozinha(e) / antes - R.COZINHA_CAPRICHADA / R.COZINHA_PRECO) < 1e-9);
  assert.equal(R.acoes.melhorar(e, 'bar').erro, 'Já está no máximo.');
});

test('save que já tinha a fazenda ganha as melhorias novas', () => {
  const e = R.novoEstado(0);
  delete e.niveis.moinho; delete e.niveis.tratador;
  e.fichas = 1e6;
  R.avancar(e, 60e3);
  assert.equal(e.niveis.moinho, 0);
  assert.equal(e.niveis.tratador, 0);
  e.marcoMax = 3;
  e.niveis.fazendeiro = 1; e.fabricas.moinho = { fila: [] }; e.bichos.galinha.push({ comeu: null });
  e.fabricas.padaria = { fila: [] }; e.fabricas.cafeteria = { fila: [] }; e.maestria.moinho = R.MAESTRIA_METAS[0];
  while (e.canteiros.length < 10) e.canteiros.push(null); e.niveis.terreno = 1;
  assert.ok(R.acoes.melhorar(e, 'tratador').ok);
  assert.equal(e.niveis.tratador, 1);
  assert.equal(R.filaDe(e, 'moinho'), 3);
  e.estoque.milho = 10;
  assert.ok(R.acoes.produzir(e, 'racao', 60e3).ok);
});

test('celeiro móvel (5.2): vem no lugar de antes, move como as construções e não se constrói', () => {
  const e = R.novoEstado(Date.now());
  R.garantirFazenda(e);
  assert.deepEqual(e.fazendaLayout.celeiro, [[42, 3]], 'onde ficava quando era fixo');
  assert.equal(R.acoes.mover(e, 'celeiro', 0, 42, 2, 'fazenda').erro, 'Não cabe aí.', 'nos pinheiros não');
  assert.equal(R.acoes.mover(e, 'celeiro', 0, 49, 26, 'fazenda').ok, true);
  assert.deepEqual(e.fazendaLayout.celeiro, [[49, 26]]);
  assert.equal(R.acoes.construir(e, 'celeiro').erro, 'Escolha a fábrica.');
  R.garantirFazendaLayout(e);
  assert.deepEqual(e.fazendaLayout.celeiro, [[49, 26]], 'mantém a posição escolhida');
});

test('5.2: temporada de 60 dias que já estava rodando passa a acabar em 30', () => {
  const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-temporada30-'));
  const inicio = Date.UTC(2026, 10, 28, 6, 10); // temporada 1 começou 28/11
  fs.writeFileSync(path.join(diretorio, 'cassino.json'), JSON.stringify({ version: 1, jogadores: {}, temporada: { numero: 1, inicio, fim: Date.UTC(2027, 0, 28, 6) } }));
  const agora = () => Date.UTC(2026, 11, 5, 6);
  const cassino = criarCassino({ io: {}, fichas: new FichasStore(diretorio, agora), diretorio, agora });
  const t = cassino.temporada();
  assert.equal(t.fim, Date.UTC(2027, 0, 1, 6), '01/01 às 03h de Brasília: o dia 1 de dezembro estava perto demais de 28/11');
  assert.equal(JSON.parse(fs.readFileSync(path.join(diretorio, 'cassino.json'), 'utf8')).temporada.fim, t.fim, 'gravou');
});

test('temporada 1 esticada: vai até 10/01 às 03h sem mexer em nada de ninguém, e a 2 acaba no dia 1', () => {
  const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-esticada-'));
  const arquivo = path.join(diretorio, 'cassino.json'), inicio = Date.UTC(2026, 11, 3, 23), fim = Date.UTC(2027, 0, 3, 6), novoFim = Date.UTC(2027, 0, 10, 6);
  let relogio = Date.UTC(2026, 11, 24, 6, 5);
  const agora = () => relogio;
  const estado = R.novoEstado(inicio); estado.maquinas.caca = 4; estado.ultimo = estado.visto = relogio;
  fs.writeFileSync(arquivo, JSON.stringify({ version: 1, relancamento: '5.2.0', temporada: { numero: 1, inicio, fim }, jogadores: { Ana: { nome: 'Ana', estado } } }));
  const fichas = new FichasStore(diretorio, agora);
  fichas.pegar('Ana'); fichas.mover('Ana', 777 - fichas.resumo('Ana').saldo);
  const abrir = () => { const c = criarCassino({ io: {}, fichas, diretorio, agora, relancamento: '5.2.0' }); c.parar(); return c; };
  const ler = () => JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  abrir();
  assert.deepEqual(ler().temporada, { numero: 1, inicio, fim: novoFim }, 'gravou a data nova');
  assert.equal(ler().jogadores.Ana.estado.maquinas.caca, 4);
  assert.equal(fichas.resumo('Ana').saldo, 777);
  relogio = fim + 60e3;
  const cassino = abrir(); // reiniciar não encurta de volta
  cassino.verificarTemporada();
  assert.deepEqual(cassino.temporada(), { numero: 1, inicio, fim: novoFim }, 'dia 03/01 não acaba mais');
  relogio = novoFim + 30e3; cassino.verificarTemporada();
  assert.deepEqual(cassino.temporada(), { numero: 2, inicio: novoFim, fim: Date.UTC(2027, 1, 1, 6) });
  assert.equal(abrir().temporada().fim, Date.UTC(2027, 1, 1, 6), 'a temporada 2 não é esticada');
  // daí em diante, de dia 1 a dia 1
  for (const mes of [1, 2, 3]) {
    relogio = Date.UTC(2027, mes, 1, 6) + 30e3; cassino.verificarTemporada();
    assert.deepEqual(cassino.temporada(), { numero: mes + 2, inicio: Date.UTC(2027, mes, 1, 6), fim: Date.UTC(2027, mes + 1, 1, 6) });
  }
});

test('girar peças: cicla pelos giros, muda tamanho na grade, preserva ao mover e recusa quando não cabe ou não gira', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-girar-'));
  try {
    const { conectar, fichas, cassino } = montar({ diretorio: dir });
    const a = conectar('Ana');
    a.pedir('ver');
    fichas.ajustar('Ana', 500_000);
    a.pedir('melhorar', { id: 'salao' });
    a.pedir('maquina', { id: 'caca' });
    a.pedir('maquina', { id: 'roleta' });
    a.pedir('maquina', { id: 'vinte' });
    a.pedir('maquina', { id: 'poker' });
    a.pedir('decoracao', { categoria: 'peca', id: 'cadeira' });
    a.pedir('decoracao', { categoria: 'peca', id: 'grade' });
    a.pedir('decoracao', { categoria: 'peca', id: 'banquinho' });
    a.pedir('decoracao', { categoria: 'peca', id: 'luz' });

    // Peças sem rotação e índices/tipos inválidos são recusados
    for (const tipo of ['poker', 'dados', 'banquinho', 'luz']) {
      assert.equal(a.pedir('girar', { tipo, i: 0 }).erro, 'Essa peça não gira.', tipo);
    }
    assert.ok(a.pedir('girar', { tipo: 'constructor', i: 0 }).erro);
    assert.ok(a.pedir('girar', { tipo: 'caca', i: 99 }).erro);
    assert.ok(a.pedir('girar', { tipo: 'caca', i: -1 }).erro);

    // Caça-níquel: 4 direções (0 -> 1 -> 2 -> 3 -> 0) e volta pra [x, y] no giro 0
    let r = a.pedir('girar', { tipo: 'caca', i: 0 });
    assert.equal(r.resultado.giro, 1);
    assert.equal(r.estado.layout.caca[0][2], 1);
    assert.equal(a.pedir('girar', { tipo: 'caca', i: 0 }).resultado.giro, 2);
    assert.equal(a.pedir('girar', { tipo: 'caca', i: 0 }).resultado.giro, 3);
    r = a.pedir('girar', { tipo: 'caca', i: 0 });
    assert.equal(r.resultado.giro, 0);
    assert.equal(r.estado.layout.caca[0].length, 2, 'giro 0 volta pro formato curto [x, y]');

    // Mesa de 21: muda de 12×7 (giro 0) pra 6×11 (giros 1 e 2)
    const s = R.sala(r.estado);
    // Encosta a mesa de 21 no fundo (s.h - 7), entre o vaso esquerdo e a porta: cabe em 12×7, não cabe em 6×11
    assert.ok(!a.pedir('mover', { tipo: 'vinte', i: 0, x: 8, y: s.h - 7 }).erro);
    const antes = a.pedir('ver').estado.layout.vinte[0];
    assert.equal(a.pedir('girar', { tipo: 'vinte', i: 0 }).erro, 'Não cabe aí.');
    assert.deepEqual(a.pedir('ver').estado.layout.vinte[0], antes, 'erro não altera o layout');

    // Acha um lugar aberto onde a mesa de 21 caiba nos dois giros (12×7 e 6×11)
    const acharLivre = (est, tipo, i, giros = [0]) => {
      const sa = R.sala(est);
      for (let y = R.PAREDE + 1; y < sa.h - 12; y++) {
        for (let x = 1; x < sa.w - 15; x++) {
          if (giros.every(g => R.cabe(est, tipo, x, y, { tipo, i }, 0, g))) return [x, y];
        }
      }
      return null;
    };
    const [vx, vy] = acharLivre(a.pedir('ver').estado, 'vinte', 0, [0, 1]);
    assert.ok(vx != null, 'há lugar livre pra girar a mesa de 21');
    assert.ok(!a.pedir('mover', { tipo: 'vinte', i: 0, x: vx, y: vy }).erro);
    r = a.pedir('girar', { tipo: 'vinte', i: 0 });
    assert.equal(r.resultado.giro, 1);
    assert.deepEqual(r.estado.layout.vinte[0], [vx, vy, 1]);
    const retVinte = R.retangulos(r.estado).find(o => o.tipo === 'vinte' && o.i === 0);
    assert.deepEqual([retVinte.w, retVinte.h, retVinte.giro], [6, 11, 1]);

    // Peça girada não sobrepõe outra: tentar mover a cadeira pra dentro da parte baixa da mesa 6×11 falha
    assert.equal(a.pedir('mover', { tipo: 'cadeira', i: 0, x: vx + 2, y: vy + 7 }).erro, 'Não cabe aí.');
    // Mas ao lado direito da mesa girada (vx+6, vy+2) cabe (em 12×7 isso estaria ocupado!)
    assert.ok(!a.pedir('mover', { tipo: 'cadeira', i: 0, x: vx + 6, y: vy + 2 }).erro);
    // Com a cadeira em vx+6, girar a mesa de 21 de volta pra 12×7 (giro 1 -> 2 cabe em 6×11; giro 2 -> 0 bate na cadeira!)
    assert.equal(a.pedir('girar', { tipo: 'vinte', i: 0 }).resultado.giro, 2);
    assert.equal(a.pedir('girar', { tipo: 'vinte', i: 0 }).erro, 'Não cabe aí.');

    // Mover uma peça girada preserva o giro
    const [mvx, mvy] = acharLivre(a.pedir('ver').estado, 'vinte', 0, [2]);
    r = a.pedir('mover', { tipo: 'vinte', i: 0, x: mvx, y: mvy });
    assert.ok(!r.erro);
    assert.deepEqual(r.estado.layout.vinte[0], [mvx, mvy, 2]);

    // Grade de naipes não gira (a vertical do pacote é só uma barrinha)
    assert.equal(a.pedir('girar', { tipo: 'grade', i: 0 }).erro, 'Essa peça não gira.');

    // Roleta, cadeira, bar e vaso também giram
    const [rx, ry] = acharLivre(a.pedir('ver').estado, 'roleta', 0, [0, 1]);
    assert.ok(!a.pedir('mover', { tipo: 'roleta', i: 0, x: rx, y: ry }).erro);
    assert.equal(a.pedir('girar', { tipo: 'roleta', i: 0 }).resultado.giro, 1);
    assert.equal(a.pedir('girar', { tipo: 'cadeira', i: 0 }).resultado.giro, 1);
    assert.equal(a.pedir('girar', { tipo: 'bar', i: 0 }).resultado.giro, 1);
    assert.equal(a.pedir('girar', { tipo: 'vaso', i: 1 }).resultado.giro, 1);

    // Save antigo com [x, y] (sem giro) e peças giradas [x, y, giro] sobrevivem a reinício
    cassino.gravar();
    const depois = montar({ diretorio: dir });
    const est = depois.conectar('Ana').pedir('ver').estado;
    assert.deepEqual(est.layout.vinte[0], [mvx, mvy, 2]);
    assert.equal(est.layout.caca[0].length, 2, 'peça no giro 0 segue [x, y]');
    // Nenhuma sobreposição no estado carregado
    const rs = R.retangulos(est);
    const sobrepoe = rs.some((p, i) => rs.some((q, j) => i < j && p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h));
    assert.ok(!sobrepoe, 'nenhuma peça girada sobrepõe outra');
  } finally {
    apagarNoFim(dir);
  }
});

test('save antigo [x, y] sem giro continua valendo igual ao avançar e garantirLayout', () => {
  const e = R.novoEstado(0);
  e.maquinas.caca = 2; e.maquinas.roleta = 1; e.maquinas.vinte = 1;
  e.layout = {
    bar: [[36, 3]],
    dados: [[21, 30], [33, 30]],
    vaso: [[1, 25], [50, 25]],
    caca: [[2, 3], [4, 3]],
    roleta: [[2, 12]],
    vinte: [[20, 12]],
    poker: [],
  };
  R.avancar(e, 60e3);
  assert.deepEqual(e.layout.caca, [[2, 3], [4, 3]]);
  assert.deepEqual(e.layout.roleta, [[2, 12]]);
  assert.deepEqual(e.layout.vinte, [[20, 12]]);
  assert.equal(R.retangulos(e).every(r => r.giro === 0), true);
});

test('servidor de teste: pular o tempo rende normal (o cofre bate com a taxa da tela)', () => {
  const e = R.novoEstado(0);
  e.maquinas.caca = 1; e.maquinas.roleta = 1;
  const h = R.MAQUINAS.caca.taxa + R.MAQUINAS.roleta.taxa;
  assert.equal(R.taxaHora(e, 0), h);
  R.recuarTempo(e, R.HORA); R.avancar(e, 0);
  assert.equal(Math.round(e.cofre), h, '+1 hora');
  R.recuarTempo(e, R.DIA); R.avancar(e, 0);
  assert.equal(Math.round(e.cofre), 6 * h, '+1 dia enche o cofre de 6 h');
});

test('5.2.0: relançamento zera cassinos e carteiras, sem estrela, e só roda uma vez', () => {
  const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-relanca-'));
  const velho = R.novoEstado(0); velho.maquinas.caca = 11; velho.estrelas = 0; velho.ganhoTemporada = 99_000;
  fs.writeFileSync(path.join(diretorio, 'cassino.json'), JSON.stringify({ version: 1, jogadores: { Ana: { nome: 'Ana', estado: velho } },
    temporada: { numero: 1, inicio: Date.UTC(2026, 10, 28, 6, 10), fim: Date.UTC(2026, 11, 29, 6) } }));
  let relogio = Date.UTC(2026, 11, 3, 22);
  const agora = () => relogio;
  const abrir = () => {
    const fichas = new FichasStore(diretorio, agora, () => new Set(['Ana', 'Bia']), { inicial: 5000 });
    return { fichas, cassino: criarCassino({ io: {}, fichas, diretorio, agora, relancamento: '5.2.0' }) };
  };
  const antes = new FichasStore(diretorio, agora, () => new Set(['Ana', 'Bia']), { inicial: 5000 });
  antes.pegar('Ana', 'Ana'); antes.ajustar('Ana', 3e9); antes.pegar('Bia', 'Bia'); antes.ajustar('Bia', -4000);
  let { fichas, cassino } = abrir();
  assert.equal(fichas.pegar('Ana').saldo, 5000);
  assert.equal(fichas.pegar('Bia').saldo, 5000);
  const t = cassino.temporada();
  assert.equal(t.numero, 1, 'continua sendo a temporada 1');
  assert.equal(t.inicio, relogio);
  assert.equal(t.fim, Date.UTC(2027, 0, 10, 6), '10/01 às 03h de Brasília: a temporada 1 foi esticada');
  const salvo = JSON.parse(fs.readFileSync(path.join(diretorio, 'cassino.json'), 'utf8'));
  assert.equal(salvo.relancamento, '5.2.0');
  assert.deepEqual(salvo.jogadores, {}, 'cassinos zerados: cada um recomeça ao abrir');
  // reiniciar o servidor depois não zera de novo
  fichas.ajustar('Ana', 1234); cassino.parar();
  relogio += R.HORA;
  ({ fichas, cassino } = abrir());
  assert.equal(fichas.pegar('Ana').saldo, 6234);
  assert.equal(cassino.temporada().inicio, t.inicio);
  cassino.parar();
});

test('5.2.4: vender parte do celeiro (n porções) e o resto fica', () => {
  const e = R.novoEstado(0);
  e.estoque.milho = 10;
  const antes = e.fichas;
  const r = R.acoes.vender(e, 'milho', 4);
  assert.ok(r.ok);
  assert.equal(e.estoque.milho, 6);
  assert.equal(e.fichas - antes, r.valor);
  assert.ok(R.acoes.vender(e, 'milho', 99).ok, 'pedir mais do que tem vende o que tem');
  assert.equal(e.estoque.milho, 0);
  assert.match(R.acoes.vender(e, 'milho', 1).erro, /Nada/);
  e.estoque.milho = 3;
  assert.ok(R.acoes.vender(e, 'milho').ok, 'sem n vende tudo, como antes');
  assert.equal(e.estoque.milho, 0);
});

test('amigos() inclui cor e dados do avatar quando perfilDe devolve, sem incluir a própria conta', () => {
  const perfis = {
    Bia: { cor: '#e91e63', avatarV: 12345, avatarCrop: { x: 50, y: 50, zoom: 1.2 } },
    Caio: { cor: '#23a55a', avatarV: 0, avatarCrop: null },
  };
  const { conectar } = montar({ perfilDe: chave => perfis[chave] || null });
  const a = conectar('Ana'), b = conectar('Bia'), c = conectar('Caio'), d = conectar('Duda');
  a.pedir('ver'); b.pedir('ver'); c.pedir('ver'); d.pedir('ver');
  for (const p of [b, c, d]) assert.equal(p.pedir('plantar', { i: 0, cultura: 'milho' }).erro, undefined);
  const lista = a.pedir('amigos').amigos;
  assert.equal(lista.some(x => x.chave === 'Ana'), false, 'não devolve a própria conta');
  const bia = lista.find(x => x.chave === 'Bia');
  assert.equal(bia.cor, '#e91e63');
  assert.equal(bia.avatarV, 12345);
  assert.deepEqual(bia.avatarCrop, { x: 50, y: 50, zoom: 1.2 });
  const caio = lista.find(x => x.chave === 'Caio');
  assert.equal(caio.cor, '#23a55a');
  assert.equal(caio.avatarV, undefined, 'sem foto não manda avatarV');
  const duda = lista.find(x => x.chave === 'Duda');
  assert.equal(duda.cor, undefined);
  assert.equal(duda.avatarV, undefined);
});

// ---- Fazenda 6.0: Cadeias, Drops Assimétricos, Cargas (!), Vales, Pomar, Trocas 1:1, Jornal e Mutirão ----

test('6.0: novas culturas, animais (abelha/porco), fábricas (cafeteria/confeitaria/cozinha) e maestria', () => {
  const t = Date.UTC(2026, 11, 5, 12);
  const e = R.novoEstado(t);
  e.fichas = 100000;
  e.materiais = { tabua: 20, prego: 20, corda: 20 };
  e.stats = { colheitas: 20, bichos: 0, fabricas: 35, cargas: 10, ajudas: 0, baus: 0, trocas: 0 };
  assert.equal(e.culturas.trigo, true, 'trigo já começa liberado');
  assert.equal(R.acoes.liberar(e, 'cana').ok, true);
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'galinha').ok, true);
  // Marco 2 (Sítio): Fazendeiro, Abelha, Padaria
  e.marcoMax = 5;
  assert.equal(R.acoes.melhorar(e, 'fazendeiro').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'abelha').ok, true);
  assert.equal(R.acoes.construir(e, 'padaria').ok, true);
  for (let k = 0; k < 9; k++) assert.equal(R.acoes.melhorar(e, 'canteiros').ok, true);
  // Marco 3 (Estância): Laranja, Cafeteria
  assert.equal(R.acoes.liberar(e, 'laranja').ok, true);
  assert.equal(R.acoes.construir(e, 'cafeteria').ok, true);
  assert.equal(R.acoes.melhorar(e, 'terreno').ok, true);
  e.maestria.moinho = R.MAESTRIA_METAS[0];
  e.maestria.padaria = R.MAESTRIA_METAS[0];
  // Marco 4 (Fazenda): 3 Vacas, Laticínio -> Marco 5 (Artesanal): Porco
  for (let k = 0; k < 3; k++) assert.equal(R.acoes.comprarBicho(e, 'vaca').ok, true);
  assert.equal(R.acoes.construir(e, 'laticinio').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'porco').ok, true);
  assert.equal(e.fazendaLayout.apiario.length, 1);
  assert.equal(e.fazendaLayout.chiqueiro.length, 1);
  // Produzir açúcar (cana -> moinho) e suco de laranja (laranja + açúcar -> cafeteria)
  e.estoque.cana = 10; e.estoque.laranja = 20;
  assert.equal(R.acoes.produzir(e, 'acucar', t).ok, true);
  assert.equal(R.acoes.recolherFabrica(e, 'moinho', t + 5 * R.MIN).ok, true);
  assert.equal(e.despensa.acucar, 2);
  assert.equal(R.acoes.produzir(e, 'suco_laranja', t + 5 * R.MIN).ok, true);
  assert.equal(R.acoes.recolherFabrica(e, 'cafeteria', t + 20 * R.MIN).ok, true);
  assert.equal(e.despensa.suco_laranja, 1);
  assert.ok(e.maestria.cafeteria > 0, 'acumula maestria ao recolher');
  // Maestria nível 2 reduz tempo em 15%
  e.maestria.cafeteria = R.MAESTRIA_METAS[1];
  assert.equal(R.nivelMaestria(e, 'cafeteria'), 2);
  assert.equal(R.tempoReceita(e, 'suco_laranja'), Math.round(R.RECEITAS.suco_laranja.tempo * 0.85));
});

test('6.0: drops assimétricos, perfil balanceado no servidor e upgrades com materiais', () => {
  const { conectar } = montar();
  const a = conectar('Ana'), b = conectar('Beto'), c = conectar('Caio');
  const pA = a.pedir('ver').estado.perfilDrop[0];
  const pB = b.pedir('ver').estado.perfilDrop[0];
  const pC = c.pedir('ver').estado.perfilDrop[0];
  assert.equal(new Set([pA, pB, pC]).size, 3, '3 jogadores recebem os 3 materiais comuns distintos');
  // Sem materiais, ampliar terreno e vagas da barraquinha são recusados
  const t = Date.UTC(2026, 11, 5, 12);
  const e = R.novoEstado(t);
  e.fichas = 50000;
  e.niveis.fazendeiro = 1;
  assert.ok(R.acoes.melhorar(e, 'terreno').erro.includes('materiais'));
  assert.ok(R.acoes.melhorar(e, 'barraca').erro.includes('materiais'));
  e.materiais = { tabua: 10, prego: 10, corda: 10 };
  assert.equal(R.acoes.melhorar(e, 'terreno').ok, true);
  assert.equal(R.terrenoFazenda(e).w, 72);
  assert.equal(R.acoes.melhorar(e, 'barraca').ok, true);
  assert.equal(e.barraca.length, 5);
  e.marcoMax = 2;
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'galinha').ok, true);
  assert.equal(R.acoes.construir(e, 'padaria').ok, true);
  assert.equal(R.acoes.expandirFila(e, 'padaria').ok, true);
  assert.equal(R.filaDe(e, 'padaria'), 4);
});

test('6.0: cargas cooperativas (!), ajuda de amigo, vales-agradecimento e correio (turbo 2x)', () => {
  const { conectar } = montar();
  const a = conectar('Ana'), b = conectar('Beto');
  let stA = a.pedir('ver').estado;
  assert.ok(stA.carga.caixas.length >= 3);
  // Ana pede ajuda na caixa 0
  assert.equal(a.pedir('pedirAjudaCaixa', { i: 0 }).erro, undefined);
  // Aparece no Jornal do Beto
  const jB = b.pedir('jornal').jornal;
  const ajuda0 = jB.ajudas.find(x => x.tipo === 'caixa' && x.nome === 'Ana' && x.i === 0);
  assert.ok(ajuda0, 'caixa ! aparece no Jornal');
  // Beto tenta ajudar sem estoque -> falha
  assert.ok(b.pedir('ajudarCaixa', { chave: 'id-Ana', i: 0 }).erro);
  // Dá estoque pro Beto colhendo/plantando (ou direto via regras)
  const t = Date.UTC(2026, 11, 5, 12);
  const ea = R.novoEstado(t), eb = R.novoEstado(t);
  ea.carga.caixas[0].ajuda = true;
  const cx0 = ea.carga.caixas[0];
  eb.estoque[cx0.item] = cx0.qtd;
  const rAj = R.acoes.ajudarCaixa(eb, cx0, t);
  assert.equal(rAj.ok, true);
  assert.equal(rAj.vales, 2, 'ajudar caixa dá 2 vales');
  assert.equal(eb.vales, 2);
  R.concluirAjudaCaixaDono(ea, 0, 'Beto');
  assert.equal(ea.carga.caixas[0].cheia, true);
  assert.equal(ea.carga.caixas[0].ajudouPor, 'Beto');
  // Encher resto das caixas e despachar
  for (let i = 1; i < ea.carga.caixas.length; i++) {
    const cx = ea.carga.caixas[i];
    ea.estoque[cx.item] = (ea.estoque[cx.item] || 0) + cx.qtd;
    assert.equal(R.acoes.encherCaixa(ea, i, t).ok, true);
  }
  const desp = R.acoes.despacharCarga(ea, t);
  assert.equal(desp.ok, true);
  assert.ok(desp.materiais.length >= 1, 'despachar carga garante material');
  // Correio: abrir pacote médio dá Adubo Turbo 2x
  eb.vales = 12;
  const pac = R.acoes.abrirPacote(eb, 'medio', t);
  assert.equal(pac.ok, true);
  assert.equal(pac.materiais.length, 2);
  assert.equal(pac.turboMin, 30);
  const fatorDia = R.bonusDoDia(t + 5 * R.MIN)?.id === 'colheita' ? 0.85 : 1;
  assert.equal(R.tempoCultura(eb, 'milho', t + 5 * R.MIN), R.CULTURAS.milho.tempo * fatorDia * 0.5);
});

test('6.0: pomar com árvore murcha (!), reviver por amigo e trocas diretas 1:1 pelo servidor', () => {
  const { conectar, passar } = montar({ teste: true });
  const a = conectar('Ana'), b = conectar('Beto');
  a.pedir('maximizarTeste');
  // testa o ciclo do pomar limpando as árvores do maximizarTeste
  for (let k = 0; k < R.POMAR_MAX; k++) a.pedir('cortarArvore', { i: 0 });
  a.pedir('liberar', { cultura: 'laranja' });
  assert.equal(a.pedir('plantarArvore', { tipo: 'laranjeira' }).erro, undefined);
  // 3 colheitas -> árvore murcha
  for (let k = 0; k < 3; k++) {
    passar(50 * R.MIN);
    assert.equal(a.pedir('colherArvore', { i: 0 }).erro, undefined);
  }
  assert.equal(a.pedir('ver').estado.arvores[0].murcha, true);
  assert.equal(a.pedir('pedirAjudaArvore', { i: 0 }).erro, undefined);
  const jB = b.pedir('jornal').jornal;
  const ajudaArv = jB.ajudas.find(x => x.tipo === 'arvore' && x.nome === 'Ana');
  assert.ok(ajudaArv);
  const rev = b.pedir('reviverArvore', { chave: ajudaArv.chave, i: 0 });
  assert.equal(rev.erro, undefined);
  assert.equal(rev.resultado.vales, 1);
  assert.equal(a.pedir('ver').estado.arvores[0].murcha, false);
  // Troca 1:1 de culturas entre Ana e Beto
  a.pedir('plantarVazios', { cultura: 'milho' });
  b.pedir('plantarVazios', { cultura: 'trigo' });
  passar(15 * R.MIN); a.pedir('colherTudo'); b.pedir('colherTudo');
  const prop = a.pedir('proporTroca', { daItem: 'milho', daQtd: 2, querItem: 'trigo', querQtd: 2 });
  assert.equal(prop.erro, undefined);
  const jTroca = b.pedir('jornal').jornal.trocas.find(x => x.nome === 'Ana');
  assert.ok(jTroca, 'troca aparece no Jornal');
  const aceita = b.pedir('aceitarTroca', { chave: jTroca.chave, id: jTroca.id });
  assert.equal(aceita.erro, undefined);
  assert.equal(a.pedir('ver').estado.trocas.length, 0);
  assert.ok(a.avisos.some(([ev]) => ev === 'cassino-troca'), 'Ana foi avisada da troca');
});

test('6.0 pós-playtest: todas as 13 construções cabem em 64×44 em qualquer ordem, legado oficina imediato e espera do automático à parte', () => {
  const t = Date.UTC(2026, 11, 5, 12);
  const e = R.novoEstado(t, 2);
  e.fichas = 200000;
  e.niveis.fazendeiro = 1; e.niveis.terreno = 0; e.marcoMax = 3;
  for (const c of Object.keys(R.CULTURAS)) e.culturas[c] = true;
  // Ordem que antes fragmentava o terreno (apiario -> padaria -> pomar -> laticinio -> demais)
  // Libera os marcos via estado pra testar o encaixe em 64×44 em qualquer ordem
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'galinha').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'abelha').ok, true);
  assert.equal(R.acoes.construir(e, 'padaria').ok, true);
  assert.equal(R.acoes.plantarArvore(e, 'laranjeira', t).ok, true);
  // Testa todas as demais construções ainda em 64×44 (forçando marco 4 via layout sem ampliar terreno)
  e.fabricas.laticinio = { fila: [] }; R.garantirFazendaLayout(e);
  e.bichos.vaca = [{ comeu: null }]; R.garantirFazendaLayout(e);
  e.bichos.porco = [{ comeu: null }]; R.garantirFazendaLayout(e);
  e.fabricas.cafeteria = { fila: [] }; R.garantirFazendaLayout(e);
  e.fabricas.confeitaria = { fila: [] }; R.garantirFazendaLayout(e);
  e.fabricas.cozinha = { fila: [] }; R.garantirFazendaLayout(e);
  assert.equal(R.retangulosFazenda(e).length, 15, 'todas as 13 construções + correio + conjunto de canteiros cabem em 64x44');
  // Feirante (árvore) expande barraca na hora sem precisar de avancar()
  assert.equal(e.barraca.length, 4);
  e.legado = { conversa: 1 };
  assert.equal(R.acoes.legado(e, 'feirante').ok, true);
  assert.equal(e.barraca.length, 5);
  // O que o fazendeiro acha sozinho tem espera própria e não trava o que a pessoa colhe
  e.dropAteCat = { auto: t + R.DROP_COOLDOWN_AUTO };
  assert.ok(R.tentarDropMaterial(e, t, 1), 'espera do automático não bloqueia a mão');
});

test('6.2: material tem um ritmo só pra fazenda toda, com folga pra quem passa de vez em quando', () => {
  const t = Date.UTC(2027, 0, 5, 15);
  const e = { inicio: 1.7e12, perfilDrop: ['prego', 'corda', 'tabua'], legado: {} };
  const tentar = quando => { let n = 0; for (let k = 0; k < 40; k++) if (R.tentarDropMaterial(e, quando + k * 1000, 1)) n++; return n; };
  assert.equal(tentar(t), R.DROP_FOLGA, 'chegando depois de um tempo acha até a folga');
  assert.equal(tentar(t + 60e3), 0, 'e aí espera, seja colheita, bicho, fábrica ou balcão');
  assert.equal(tentar(t + R.DROP_COOLDOWN + 60e3), 1, 'um a cada espera');
  assert.equal(tentar(t + 24 * R.HORA), R.DROP_FOLGA, 'a folga não passa do teto');
  assert.ok(R.tentarDropMaterial(e, t + 24 * R.HORA, 1, true), 'ajudar amigo não entra na espera');
  // o raro é raro, e o pacote do Correio não entrega justo o que falta
  const conta = { tabua: 0, prego: 0, corda: 0 };
  for (let k = 0; k < 4000; k++) conta[R.sortearMaterial(e, Math.imul(k + 1, 2654435761))]++;
  assert.ok(conta.tabua / 4000 > 0.05 && conta.tabua / 4000 < 0.11, `raro em ${conta.tabua / 40}%`);
  const x = R.novoEstado(t, 2);
  x.perfilDrop = ['prego', 'corda', 'tabua']; x.vales = 5 * 200; x.materiais = { tabua: 0, prego: 500, corda: 500 };
  for (let k = 0; k < 200; k++) assert.ok(R.acoes.abrirPacote(x, 'pequeno', t + k * 1000).ok);
  assert.ok(x.materiais.tabua < 40, `pacote deu ${x.materiais.tabua} do raro em 200`);
});

test('6.2: conquista dá pouco vale (menos as de ajudar e trocar) e troca paga 1 vale por dupla por dia', () => {
  const soma = f => R.CONQUISTAS.filter(f).reduce((s, c) => s + c.vales, 0);
  assert.ok(soma(() => true) <= 120, 'conquistas somam ' + soma(() => true));
  assert.equal(soma(c => c.cat === 'social'), 32, 'as sociais ficam como eram');
  const { conectar, passar } = montar();
  const a = conectar('Ana'), b = conectar('Beto');
  a.pedir('plantarVazios', { cultura: 'milho' }); b.pedir('plantarVazios', { cultura: 'trigo' });
  passar(15 * R.MIN); a.pedir('colherTudo'); b.pedir('colherTudo');
  const vales = x => x.pedir('ver').estado.vales;
  const trocar = () => {
    assert.equal(a.pedir('proporTroca', { daItem: 'milho', daQtd: 1, querItem: 'trigo', querQtd: 1 }).erro, undefined);
    const tr = b.pedir('jornal').jornal.trocas.find(x => x.nome === 'Ana' && !x.esgotado);
    return b.pedir('aceitarTroca', { chave: tr.chave, id: tr.id });
  };
  const a0 = vales(a), b0 = vales(b);
  assert.equal(trocar().resultado.vales, 1);
  assert.equal(a.avisos.filter(([ev]) => ev === 'cassino-troca').at(-1)[1].vales, 1);
  assert.deepEqual([vales(a) - a0, vales(b) - b0], [1, 1], 'os dois ganham');
  assert.equal(trocar().resultado.vales, 0, 'a segunda do dia com a mesma pessoa não');
  assert.deepEqual([vales(a) - a0, vales(b) - b0], [1, 1]);
  passar(R.DIA);
  assert.equal(trocar().resultado.vales, 1, 'no outro dia vale de novo');
});

test('6.0 pós-playtest: virada de temporada mantém perfis assimétricos distintos entre jogadores', () => {
  const { conectar, cassino, passar } = montar();
  const a = conectar('Ana'), b = conectar('Beto'), c = conectar('Caio');
  a.pedir('ver'); b.pedir('ver'); c.pedir('ver');
  passar((R.DIAS_TEMPORADA + 1) * R.DIA);
  cassino.verificarTemporada();
  const pA = a.pedir('ver').estado.perfilDrop[0];
  const pB = b.pedir('ver').estado.perfilDrop[0];
  const pC = c.pedir('ver').estado.perfilDrop[0];
  assert.equal(new Set([pA, pB, pC]).size, 3, 'perfis continuam heterogêneos na Temporada 2');
});

test('cardápio do bar: só vende o que está nele, sem reserva escondida, até as vagas', () => {
  const t = Date.UTC(2026, 11, 5, 12);
  const e = R.novoEstado(t);
  e.fichas = 1e6;
  assert.equal(R.acoes.cardapio(e, ['milho']).erro, 'Abra o bar primeiro.');
  e.niveis.bar = 1;
  e.culturas.laranja = true;
  e.estoque = { laranja: 20, milho: 20, trigo: 20 };
  e.fabricas.cafeteria = { fila: [] }; // antes guardava 10 no celeiro pras fábricas; agora não
  e.despensa.suco_laranja = 5;
  assert.deepEqual(e.cardapio, ['trigo', 'milho'], 'começa com trigo e milho');
  assert.deepEqual(R.produtosNoBar(e), ['trigo', 'milho']);
  assert.ok(R.acoes.cardapio(e, ['laranja', 'suco_laranja']).ok);
  assert.deepEqual(R.produtosNoBar(e), ['laranja'], 'a laranja crua continua vendendo com o suco junto');
  assert.deepEqual(R.pratosNoBar(e), ['suco_laranja']);
  assert.equal(R.precoBar(e, 'laranja'), R.CULTURAS.laranja.preco + R.BAR_EXTRA);
  // vagas: 3 no começo, mais com o Cardápio maior
  assert.equal(R.vagasCardapio(e), 3);
  assert.equal(R.acoes.cardapio(e, ['laranja', 'milho', 'trigo', 'pao']).erro, 'O cardápio tem 3 vagas.');
  assert.ok(R.acoes.melhorar(e, 'cardapio').ok);
  assert.ok(R.acoes.cardapio(e, ['laranja', 'milho', 'trigo', 'pao']).ok);
  assert.equal(R.acoes.cardapio(e, ['uva']).erro, 'Você ainda não planta isso.');
  assert.equal(R.acoes.cardapio(e, ['pedra']).erro, 'Item desconhecido.');
  // a linha de cada item explica tudo: estoque, por hora, preço, rende e acaba em
  const l = R.linhasCardapio(e).find(x => x.id === 'laranja');
  assert.equal(l.estoque, 20);
  assert.ok(Math.abs(l.porHora - R.consumoBar(e)) < 1e-9);
  assert.ok(Math.abs(l.rendeHora - l.porHora * l.preco) < 1e-9);
  assert.ok(Math.abs(l.acabaEm - 20 / l.porHora) < 1e-9);
  assert.equal(R.linhasCardapio(e).find(x => x.id === 'pao').vendendo, false, 'pão sem estoque fica parado');
  // vende até zerar (nada guardado de reserva)
  R.avancar(e, t + 10 * R.HORA);
  assert.equal(e.estoque.laranja, 0);
  assert.equal(e.estoque.uva ?? 0, 0);
});

test('5.2.6: a vaca dá 3 leites por refeição, até 5 vacas; recolhe só se couber a leva inteira', () => {
  assert.equal(R.BICHOS.vaca.max, 5);
  assert.equal(R.BICHOS.vaca.custo.length, R.BICHOS.vaca.max, 'um preço por vaca');
  assert.equal(R.MAQUINAS.caca.max, 12);
  const t = Date.UTC(2026, 11, 5, 15);
  const e = R.novoEstado(t);
  e.bichos.vaca = [{ comeu: t - R.BICHOS.vaca.tempo }, { comeu: t - R.BICHOS.vaca.tempo }];
  let r = R.acoes.recolher(e, 'vaca', null, t);
  assert.equal(r.recolhidos, 6);
  assert.equal(e.despensa.leite, 6);
  assert.ok(e.bichos.vaca.every(b => b.comeu === null));
  // despensa com só 2 de espaço: não recolhe (não perde leite) e a vaca continua pronta
  e.despensa.racao = R.capacidadeDespensa(e) - totalDesp(e) - 2;
  e.bichos.vaca = [{ comeu: t - R.BICHOS.vaca.tempo }];
  r = R.acoes.recolher(e, 'vaca', null, t);
  assert.match(r.erro, /cheia/);
  assert.equal(e.despensa.leite, 6);
  assert.notEqual(e.bichos.vaca[0].comeu, null);
  function totalDesp(x) { return Object.values(x.despensa).reduce((a, b) => a + b, 0); }
});

test('6.0: cada pessoa enche no máximo CARGA.ajudasDia caixas de amigos por dia', () => {
  const t = Date.UTC(2026, 11, 5, 15);
  const eb = R.novoEstado(t);
  const caixa = () => ({ item: 'milho', qtd: 1, ajuda: true, cheia: false });
  eb.estoque.milho = 50;
  for (let i = 0; i < R.CARGA.ajudasDia; i++) assert.equal(R.acoes.ajudarCaixa(eb, caixa(), t).ok, true, `ajuda ${i + 1}`);
  const recusa = R.acoes.ajudarCaixa(eb, caixa(), t);
  assert.match(recusa.erro, /caixas de amigos hoje/);
  assert.equal(eb.estoque.milho, 50 - R.CARGA.ajudasDia, 'a recusada não tira estoque');
  // no dia seguinte (Brasília) zera
  assert.equal(R.acoes.ajudarCaixa(eb, caixa(), t + R.DIA).ok, true);
});

test('6.0: a meta do mutirão conta só quem mexeu no cassino nos últimos 7 dias', () => {
  const { conectar, passar } = montar();
  const minimos = [25, 35, 10, 50]; // MUTIROES[*].min: meta de 1 pessoa ativa
  const a = conectar('Ana'), b = conectar('Beto'), c = conectar('Caio');
  b.pedir('ver'); c.pedir('ver');
  passar(7 * R.DIA); // semana nova com os 3 ativos (vistos há exatamente 7 dias)
  a.pedir('ver'); b.pedir('ver'); c.pedir('ver');
  const com3 = a.pedir('jornal').jornal.mutirao.meta;
  assert.ok(!minimos.includes(com3), `com 3 ativos a meta cresce (${com3})`);
  passar(8 * R.DIA); // só a Ana volta: Beto e Caio estão parados há 8 dias
  const com1 = a.pedir('jornal').jornal.mutirao.meta;
  assert.ok(minimos.includes(com1), `só a Ana ativa: meta mínima (${com1})`);
});

test('6.0: save da 5.2 com encomendas perde elas na migração (a Carga ocupa o lugar)', () => {
  const t = Date.UTC(2026, 11, 5, 15);
  const e = R.novoEstado(t);
  delete e.fazenda5;
  e.encomendas = [{ itens: { milho: 5 }, paga: 20, vence: t + R.HORA }]; e.encomendasN = 7;
  R.garantirFazenda(e, t);
  assert.equal(e.encomendas, undefined);
  assert.equal(e.encomendasN, undefined);
  assert.ok(e.fazenda5);
  assert.ok(e.carga, 'tem Carga');
});

test('6.0: baú misterioso em visitas, conquistas e reviver árvore contando ajuda', () => {
  const t = Date.UTC(2026, 11, 5, 15);
  const e = R.novoEstado(t);
  // bauVisitaEm é determinístico e não lança erro
  const pos1 = R.bauVisitaEm('chave-amigo-1', t);
  const pos2 = R.bauVisitaEm('chave-amigo-1', t);
  assert.deepEqual(pos1, pos2);
  assert.equal(typeof pos1.x, 'number');
  assert.equal(typeof pos1.y, 'number');
  // Abre até 2 baús por dia, 1 por amigo
  const b1 = R.acoes.abrirBau(e, 'amigo-1', t);
  assert.equal(b1.ok, true);
  assert.equal(e.stats.baus, 1);
  assert.equal(R.acoes.abrirBau(e, 'amigo-1', t).ok, false, 'não abre 2x no mesmo amigo');
  assert.equal(R.acoes.abrirBau(e, 'amigo-2', t).ok, true);
  assert.equal(R.acoes.abrirBau(e, 'amigo-3', t).ok, false, 'limite de 2 baús por dia');
  // Dia seguinte zera
  assert.equal(R.acoes.abrirBau(e, 'amigo-1', t + R.DIA).ok, true);
  // Conquista pronta e resgate
  e.stats.baus = 15;
  assert.ok(R.conquistasProntas(e) >= 1);
  const cRes = R.acoes.resgatarConquista(e, 'baus', t);
  assert.equal(cRes.ok, true);
  assert.ok(e.conquistas.baus);
  assert.equal(R.acoes.resgatarConquista(e, 'baus', t).ok, false, 'não resgata 2x');
  // Reviver árvore conta na estatística de ajudas
  const ajudasAntes = e.stats.ajudas || 0;
  R.recompensarReviverArvore(e, t);
  assert.equal(e.stats.ajudas, ajudasAntes + 1);
});

test('6.0: conjuntos móveis de canteiros (2×5 cada) e seleção/ação em lote de canteiros', () => {
  const t = Date.UTC(2026, 11, 5, 16);
  const e = R.novoEstado(t);
  e.fichas = 50000;
  e.niveis.fazendeiro = 1;
  e.materiais = { tabua: 10, prego: 10, corda: 10 };
  e.culturas.cafe = true;
  // Começa com 1 conjunto móvel (campo) e dá pra arrastar ele pela fazenda
  assert.equal(e.fazendaLayout.campo.length, 1);
  assert.equal(R.acoes.mover(e, 'campo', 0, 5, 16, 'fazenda').ok, true);
  assert.deepEqual(e.fazendaLayout.campo[0], [5, 16]);
  // Compra Conjunto extra (+10 canteiros móveis) — exige Marco 5 (Fazenda Fartus)
  assert.match(R.acoes.melhorar(e, 'horta').erro, /Marco 5/);
  e.marcoMax = 5;
  e.fabricas.moinho = { fila: [] }; e.bichos.galinha = [{ comeu: null }, { comeu: null }];
  e.fabricas.padaria = { fila: [] }; e.fabricas.cafeteria = { fila: [] }; e.niveis.terreno = 1;
  e.fabricas.laticinio = { fila: [] }; e.bichos.vaca = [{ comeu: null }, { comeu: null }, { comeu: null }];
  for (let k = 0; k < 9; k++) assert.equal(R.acoes.melhorar(e, 'canteiros').ok, true);
  assert.equal(R.acoes.melhorar(e, 'horta').ok, true);
  assert.equal(e.canteiros.length, 14 + 10);
  assert.equal(e.fazendaLayout.campo.length, 3);
  let conj = R.conjuntosCanteiros(e);
  assert.equal(conj.blocos[0].length, 10);
  assert.equal(conj.blocos[1].length, 4);
  assert.equal(conj.blocos[2].length, 10);
  // Planta café nos 10 canteiros do Conjunto extra via lote
  const r1 = R.acoes.loteCanteiros(e, conj.blocos[2], 'semente', 'cafe', t);
  assert.equal(r1.ok, true);
  assert.equal(r1.plantados, 10);
  assert.equal(r1.trocados, 0);
  // Compra +1 canteiro no Conjunto principal: entra no índice 14 sem deslocar o café do Conjunto extra!
  assert.equal(R.acoes.melhorar(e, 'canteiros').ok, true);
  conj = R.conjuntosCanteiros(e);
  assert.equal(conj.blocos.length, 3);
  assert.equal(conj.blocos[2][0], 15);
  assert.equal(e.canteiros[14], null, 'novo canteiro entra vazio no índice 14');
  assert.equal(e.canteiros[15].cultura, 'cafe', 'café do conjunto extra continua intacto');
  // Lote misto (vazio + ocupado): planta nos vazios e define próxima nos ocupados
  const r2 = R.acoes.loteCanteiros(e, [0, 15, 16], 'semente', 'trigo', t);
  assert.equal(r2.ok, true);
  assert.equal(r2.plantados, 1);
  assert.equal(r2.trocados, 2);
  assert.equal(e.canteiros[0].cultura, 'trigo');
  assert.equal(e.canteiros[15].proxima, 'trigo');
  assert.equal(e.canteiros[16].proxima, 'trigo');
  // Arrancar em lote
  const r3 = R.acoes.loteCanteiros(e, [0, 15, 16], 'arrancar', null, t);
  assert.equal(r3.ok, true);
  assert.equal(r3.arrancados, 3);
  assert.equal(e.canteiros[0], null);
  assert.equal(e.canteiros[4], null);
  // Servidor aceita loteCanteiros
  const { conectar } = montar();
  const a = conectar('Ana');
  a.pedir('ver');
  const srvRes = a.pedir('loteCanteiros', { indices: [0, 1], modo: 'semente', cultura: 'trigo' });
  assert.equal(srvRes.erro, undefined);
  assert.equal(srvRes.resultado.plantados, 2);
});

test('6.0: Mestres de Fábrica (Maestria ★/★★/★★★ + Supervisor + meta de estoque) e trava Guardar do Bar', () => {
  const t = Date.UTC(2026, 11, 6, 12);
  const e = R.novoEstado(t);
  e.fichas = 50000;
  e.niveis.fazendeiro = 1;
  e.estoque.trigo = 100;
  e.estoque.milho = 100;
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  // Sem Maestria ★ recusa contratar Moleiro
  assert.match(R.acoes.contratarEspecialista(e, 'moinho', t).erro, /Maestria/);
  // Com Maestria ★ mas sem Vales recusa
  e.maestria.moinho = R.MAESTRIA_METAS[0];
  assert.match(R.acoes.contratarEspecialista(e, 'moinho', t).erro, /Vales/);
  // Com Vales contrata e já começa operando 1 vaga automática
  e.vales = 10;
  assert.equal(R.acoes.contratarEspecialista(e, 'moinho', t).ok, true);
  assert.equal(e.vales, 10 - R.ESPECIALISTAS.moinho.vales);
  assert.equal(R.vagasAutoEspecialista(e, 'moinho'), 1);
  assert.equal(e.fabricas.moinho.fila.length, 1, 'já inicia 1 receita automática ao contratar');
  // Maestria ★★ -> 2 vagas auto; + Supervisor (coletor) -> 3 vagas auto
  e.maestria.moinho = R.MAESTRIA_METAS[1];
  assert.equal(R.vagasAutoEspecialista(e, 'moinho'), 2);
  e.niveis.coletor = 1;
  assert.equal(R.vagasAutoEspecialista(e, 'moinho'), 3);
  // Configura meta de 5 farinhas e avança 1h: respeita a meta e não queima todo o trigo!
  e.fabricas.moinho.fila = [];
  assert.equal(R.acoes.configurarEspecialista(e, 'moinho', { receitas: ['farinha'], meta: 5, pausado: false }, t).ok, true);
  R.avancar(e, t + R.HORA);
  assert.ok(e.despensa.farinha >= 5 && e.despensa.farinha <= 10, `respeita a meta de estoque (${e.despensa.farinha})`);
  assert.ok(e.estoque.trigo > 50, 'não queima todo o trigo');
  // Trava "Guardar": o Bar só vende o que está no cardápio; a trava continua valendo pro Ministro
  e.niveis.bar = 1;
  e.despensa.pao = 6;
  assert.equal(R.pratosNoBar(e).includes('pao'), false);
  e.cardapio = ['pao'];
  assert.ok(R.pratosNoBar(e).includes('pao'));
  assert.equal(R.acoes.travarBar(e, 'pao').travado, true);
  assert.equal(R.acoes.travarBar(e, 'pao').travado, false);
});

test('Mestre sem limite de estoque reveza as receitas, mesmo com o bar comendo uma delas', () => {
  const t0 = Date.UTC(2026, 11, 6, 12), e = R.novoEstado(t0);
  e.fichas = 1e6; e.vales = 50; e.visto = t0;
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  e.maestria.moinho = R.MAESTRIA_METAS[0]; e.niveis.fazendeiro = 1; e.niveis.coletor = 1;
  const receitas = ['racao', 'farinha'], feito = { racao: 0, farinha: 0 };
  const abastecer = () => { for (const r of receitas) for (const k of Object.keys(R.RECEITAS[r].pede)) e.estoque[k] = 60; };
  abastecer();
  assert.equal(R.acoes.contratarEspecialista(e, 'moinho', t0).ok, true);
  assert.equal(R.acoes.configurarEspecialista(e, 'moinho', { receitas, meta: 0, pausado: false }, t0).ok, true);
  for (let i = 1; i <= 60; i++) {
    abastecer(); R.avancar(e, t0 + i * 6 * R.MIN);
    for (const r of receitas) { feito[r] += e.despensa[r] || 0; e.despensa[r] = r === 'racao' ? 0 : e.despensa[r]; }
    feito.farinha = e.despensa.farinha || 0;
  }
  const lotes = receitas.map(r => feito[r] / R.fazDe(e, r));
  assert.ok(lotes[0] > 0 && lotes[1] > 0 && Math.abs(lotes[0] - lotes[1]) <= Math.max(2, lotes[0] * .5), JSON.stringify(feito));
});

test('6.0: Correio móvel, estações do ano e capacidade total da grade (todos os 25 objetos)', () => {
  const t = Date.UTC(2026, 11, 6, 12);
  const e = R.novoEstado(t);
  e.fichas = 999999;
  e.materiais = { tabua: 99, prego: 99, corda: 99 };
  for (const c of Object.keys(R.CULTURAS)) e.culturas[c] = true;
  // Estações da fazenda: compra e troca de graça depois
  assert.equal(e.fazendaTema, 'primavera');
  assert.equal(R.acoes.temaFazenda(e, 'outono').ok, true);
  assert.equal(e.fazendaTema, 'outono');
  const fichasDepois = e.fichas;
  assert.equal(R.acoes.temaFazenda(e, 'primavera').ok, true);
  assert.equal(R.acoes.temaFazenda(e, 'outono').ok, true);
  assert.equal(e.fichas, fichasDepois, 'trocar pra estação já comprada é grátis');
  // Correio nasce na grade e pode ser movido livremente
  assert.equal(e.fazendaLayout.correio.length, 1);
  assert.equal(R.acoes.mover(e, 'correio', 0, 20, 20, 'fazenda').ok, true);
  assert.deepEqual(e.fazendaLayout.correio[0], [20, 20]);
  // No terreno nível 1 (72×48) cabem TODOS os 25 objetos: 13 construções + correio + 3 conjuntos (30 canteiros) + 8 decorações
  e.marcoMax = 5;
  assert.equal(R.acoes.melhorar(e, 'terreno').ok, true);
  for (let k = 0; k < 15; k++) assert.equal(R.acoes.melhorar(e, 'canteiros').ok, true);
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'galinha').ok, true);
  assert.equal(R.acoes.melhorar(e, 'fazendeiro').ok, true);
  assert.equal(R.acoes.construir(e, 'padaria').ok, true);
  assert.equal(R.acoes.construir(e, 'cafeteria').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'abelha').ok, true);
  e.maestria.moinho = R.MAESTRIA_METAS[0]; e.maestria.padaria = R.MAESTRIA_METAS[0];
  assert.equal(R.acoes.construir(e, 'laticinio').ok, true);
  for (let k = 0; k < 3; k++) assert.equal(R.acoes.comprarBicho(e, 'vaca').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'porco').ok, true);
  assert.equal(R.acoes.construir(e, 'confeitaria').ok, true);
  assert.equal(R.acoes.construir(e, 'cozinha').ok, true);
  assert.equal(R.acoes.plantarArvore(e, 'laranjeira', t).ok, true);
  assert.equal(R.acoes.melhorar(e, 'horta').ok, true);
  for (const d of Object.keys(R.DECOR_FAZENDA)) assert.equal(R.acoes.decoracaoFazenda(e, d).ok, true);
  const rs = R.retangulosFazenda(e);
  assert.equal(rs.length, 25, 'todos os 25 objetos cabem juntos sem colisão');
  for (const p of rs) assert.ok(R.cabeFazenda(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `${p.tipo} em lugar válido`);
});

test('6.0: Bônus Diário do Jornal e statusEspecialista (ingrediente / despensa / ok)', () => {
  const t = Date.UTC(2026, 11, 6, 15);
  const b1 = R.bonusDoDia(t);
  const b2 = R.bonusDoDia(t + 10 * R.MIN);
  assert.ok(b1 && b1.id && b1.titulo);
  assert.deepEqual(b1, b2, 'mesmo dia devolve o mesmo bônus');
  // statusEspecialista detecta falta de ingredientes e despensa cheia
  const e = R.novoEstado(t);
  e.fichas = 20000; e.vales = 10;
  R.acoes.construir(e, 'moinho');
  e.maestria.moinho = R.MAESTRIA_METAS[0];
  R.acoes.contratarEspecialista(e, 'moinho', t);
  assert.equal(R.statusEspecialista(e, 'moinho', t), 'ingrediente', 'sem milho -> falta ingrediente');
  e.estoque.milho = 10;
  R.acoes.configurarEspecialista(e, 'moinho', { receitas: ['racao'], meta: 10, pausado: false }, t);
  assert.equal(R.statusEspecialista(e, 'moinho', t), 'ok', 'produzindo normalmente');
  e.despensa.racao = R.capacidadeDespensa(e);
  e.fabricas.moinho.fila = [{ receita: 'racao', fim: t - 1000 }];
  assert.equal(R.statusEspecialista(e, 'moinho', t), 'despensa', 'pronto sem espaço -> despensa cheia');
});

test('6.0: maximizarTeste só funciona no servidor de teste e coloca fazenda + cassino no máximo sem colisão', () => {
  const dirProd = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-max-prod-'));
  const dirTeste = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-max-teste-'));
  try {
    const prod = montar({ diretorio: dirProd, teste: false });
    const p1 = prod.conectar('Ana');
    p1.pedir('ver');
    assert.equal(p1.pedir('maximizarTeste').erro, 'Só no servidor de teste.');

    const srv = montar({ diretorio: dirTeste, teste: true });
    const j1 = srv.conectar('Bia');
    j1.pedir('ver');
    const r = j1.pedir('maximizarTeste');
    assert.ok(!r.erro, r.erro);
    const e = r.estado;
    assert.equal(e.canteiros.length, 30);
    assert.equal(Object.keys(e.fabricas).length, Object.keys(R.FABRICAS).length);
    assert.equal(Object.keys(e.especialistas).length, Object.keys(R.ESPECIALISTAS).length);
    assert.equal(e.arvores.length, R.POMAR_MAX);
    assert.equal(Object.keys(e.fazendaDecor).length, Object.keys(R.DECOR_FAZENDA).length);
    assert.equal(Object.keys(e.fazendaTemas).length, Object.keys(R.TEMAS_FAZENDA).length);
    for (const [tipo, b] of Object.entries(R.BICHOS)) assert.equal(e.bichos[tipo].length, b.max);
    for (const [id, m] of Object.entries(R.MAQUINAS)) assert.equal(e.maquinas[id], m.max);
    assert.equal(R.retangulosFazenda(e).length, 25);
    for (const p of R.retangulosFazenda(e)) {
      assert.ok(R.cabeFazenda(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `fazenda ${p.tipo} sem colisão`);
    }
    for (const p of R.retangulos(e)) {
      assert.ok(R.cabe(e, p.tipo, p.x, p.y, { tipo: p.tipo, i: p.i }), `salão ${p.tipo} sem colisão`);
    }
  } finally {
    apagarNoFim(dirProd);
    apagarNoFim(dirTeste);
  }
});

test('6.0: Marcos da fazenda (1 -> 2 -> 3 -> 4 -> 5) guiam a progressão com 5 canteiros iniciais', () => {
  const t = Date.UTC(2026, 11, 6, 16);
  const e = R.novoEstado(t);
  e.clicker ??= R.CK.novoClicker(t); // é ele que conta os dias de presença
  e.fichas = 200000;
  e.materiais = { tabua: 30, prego: 30, corda: 30 };
  // Começa com 5 canteiros no Marco 1 (Roça Inicial)
  assert.equal(e.canteiros.length, 5);
  assert.equal(R.marcoFazenda(e), 1);
  assert.match(R.acoes.melhorar(e, 'fazendeiro').erro, /Marco 2/);
  assert.match(R.acoes.liberar(e, 'morango').erro, /Marco 2/);
  assert.match(R.acoes.construir(e, 'padaria').erro, /Marco 2/);
  // Cumpre Marco 2 (Sítio): 35 colheitas + Moinho + 2 Galinhas + 10 produções
  e.stats.colheitas = 35;
  e.stats.fabricas = 10;
  assert.equal(R.acoes.construir(e, 'moinho').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'galinha').ok, true);
  assert.equal(R.acoes.comprarBicho(e, 'galinha').ok, true);
  assert.equal(R.marcoFazenda(e), 2);
  assert.equal(R.acoes.melhorar(e, 'fazendeiro').ok, true);
  assert.equal(R.acoes.liberar(e, 'morango').ok, true);
  assert.equal(R.acoes.construir(e, 'padaria').ok, true);
  assert.match(R.acoes.construir(e, 'cafeteria').erro, /Marco 3/);
  // Cumpre Marco 3 (Estância): 3 dias + Padaria + 60 produções + 10 canteiros + 3 Cargas + Maestria ★ (1 fábrica)
  e.stats.fabricas = 60;
  e.stats.cargas = 3;
  e.maestria.moinho = R.MAESTRIA_METAS[0];
  for (let k = 0; k < 5; k++) assert.equal(R.acoes.melhorar(e, 'canteiros').ok, true);
  assert.equal(R.marcoFazenda(e), 2, 'com tudo feito no 1º dia ainda faltam os dias de presença');
  e.clicker.stats.dias = 3;
  assert.equal(R.marcoFazenda(e), 3);
  assert.equal(R.acoes.liberar(e, 'laranja').ok, true);
  assert.equal(R.acoes.construir(e, 'cafeteria').ok, true);
  assert.match(R.acoes.comprarBicho(e, 'vaca').erro, /Marco 4/);
  // Cumpre Marco 4 (Fazenda): 6 dias + Cafeteria + 2 árvores + Terreno Nv.1 + 6 Cargas + 200 produções + Maestria ★★ (1 fábrica)
  assert.equal(R.acoes.plantarArvore(e, 'laranjeira', t).ok, true);
  assert.equal(R.acoes.plantarArvore(e, 'laranjeira', t).ok, true);
  assert.equal(R.acoes.melhorar(e, 'terreno').ok, true);
  e.stats.cargas = 6;
  e.stats.fabricas = 200;
  e.maestria.moinho = R.MAESTRIA_METAS[1];
  // Selos: 12 no Marco 4. O dia vale 2 e a missão do dia mais 1, então 4 dias com missão valem 6 dias só aparecendo.
  e.clicker.stats.dias = 4; e.stats.missoes = 3;
  assert.equal(R.marcoFazenda(e), 3, '11 selos ainda não bastam');
  e.stats.missoes = 4;
  assert.equal(R.marcoFazenda(e), 3, 'falta a 1ª obra da Vila');
  e.vilaNivel = 1;
  assert.equal(R.marcoFazenda(e), 4);
  e.clicker.stats.dias = 6; e.stats.missoes = 0;
  assert.equal(R.acoes.construir(e, 'laticinio').ok, true);
  assert.equal(R.acoes.construir(e, 'confeitaria').ok, true);
  for (let k = 0; k < 4; k++) assert.equal(R.acoes.comprarBicho(e, 'vaca').ok, true);
  assert.equal(R.acoes.melhorar(e, 'tratador').ok, true);
  assert.match(R.acoes.comprarBicho(e, 'porco').erro, /Marco 5/);
  // Cumpre Marco 5 (Fazenda Fartus): 12 dias + Laticínio + Confeitaria + 4 Vacas + 16 canteiros + Terreno Nv.2 + 10 Cargas + Maestria ★★ (2 fábricas)
  for (let k = 0; k < 6; k++) assert.equal(R.acoes.melhorar(e, 'canteiros').ok, true);
  assert.equal(R.acoes.melhorar(e, 'terreno').ok, true);
  e.stats.cargas = 10;
  e.maestria.padaria = R.MAESTRIA_METAS[1];
  e.clicker.stats.dias = 12; e.vilaNivel = 2;
  assert.equal(R.marcoFazenda(e), 4, 'falta a 3ª obra da Vila');
  e.vilaNivel = 3;
  assert.equal(R.marcoFazenda(e), 5);
  assert.equal(R.acoes.comprarBicho(e, 'porco').ok, true);
  assert.equal(R.acoes.construir(e, 'cozinha').ok, true);
  assert.equal(R.acoes.melhorar(e, 'coletor').ok, true);
  assert.equal(R.acoes.melhorar(e, 'horta').ok, true);
});

test('missão do dia dá um selo pros Marcos, uma vez por dia', () => {
  const t = Date.UTC(2027, 0, 2, 16), e = R.novoEstado(t);
  e.clicker ??= R.CK.novoClicker(t);
  R.CK.chegar(e.clicker, 0, t);
  assert.equal(R.selosDe(e), 2);
  const m = R.missaoDoDia(R.diaDe(t));
  for (let i = 0; i < m.meta - 1; i++) R.registrarMissao(e, m.tipo, t);
  assert.equal(R.selosDe(e), 2, 'missão pela metade não conta');
  for (let i = 0; i < 5; i++) R.registrarMissao(e, m.tipo, t);
  assert.equal(R.selosDe(e), 3);
});

test('doação pra obra vale pelo item: ração dá quase nada e o limite do dia continua 35', () => {
  assert.equal(R.pontosDoacao('racao'), 1);
  assert.equal(R.pontosDoacao('suco_morango'), 8);
  assert.equal(R.pontosDoacao('torta_tropical'), 30);
  assert.equal(R.pontosDoacao('tabua'), 12);
  // dentro de cada tipo, item mais caro nunca dá menos pontos
  for (const lista of [Object.keys(R.ITENS), Object.keys(R.CULTURAS)]) {
    const l = [...lista].sort((a, b) => R.valorDe(a) - R.valorDe(b)).map(R.pontosDoacao);
    assert.deepEqual(l, [...l].sort((a, b) => a - b));
  }
  const t = Date.UTC(2027, 0, 2, 16), e = R.novoEstado(t);
  e.marcoMax = 3; e.despensa = { racao: 10, torta_tropical: 10 };
  assert.equal(R.doarParaVila(e, 'racao', t).pts, 1);
  assert.equal(R.doarParaVila(e, 'torta_tropical', t).pts, 30);
  const ultima = R.doarParaVila(e, 'torta_tropical', t);
  assert.equal(ultima.pts, 30, 'última doação do dia não joga pontos excedentes fora');
  assert.equal(ultima.restanteHoje, 0);
  assert.match(R.doarParaVila(e, 'racao', t).erro, /máximo de hoje/);
});

test('6.0: receitas por Marco (toda fábrica nasce com 2-4 receitas ativas, bloqueio só na produção e livre no Bar)', () => {
  const t = Date.UTC(2026, 11, 6, 17);
  // Zero ícones duplicados entre todas as culturas e itens (incluindo Broa, Suco de morango e Chá de mel)
  const icones = [...Object.values(R.CULTURAS).map(c => c.icone), ...Object.values(R.ITENS).map(i => i.icone)];
  assert.equal(new Set(icones).size, icones.length, 'todos os ícones de culturas e itens são únicos');
  // No Marco 1, jogador com Bar pode servir Torta tropical comprada de um amigo normalmente!
  const e1 = R.novoEstado(t);
  e1.niveis.bar = 1;
  e1.despensa.torta_tropical = 5;
  e1.cardapio = ['torta_tropical'];
  assert.equal(R.marcoFazenda(e1), 1);
  assert.ok(R.pratosNoBar(e1).includes('torta_tropical'), 'Cozinha do Bar não bloqueia pratos comprados de amigos');
  assert.ok(R.rendaCozinha(e1) > 0);
  // No Marco 2 (Sítio), Padaria faz Pão, Broa de milho e Pão de mel, mas bloqueia Croissant (M4)
  e1.fichas = 200000;
  e1.marcoMax = 2;
  assert.equal(R.acoes.construir(e1, 'moinho').ok, true);
  assert.equal(R.acoes.comprarBicho(e1, 'galinha').ok, true);
  assert.equal(R.acoes.construir(e1, 'padaria').ok, true);
  e1.despensa.farinha = 10; e1.despensa.ovo = 10; e1.despensa.leite = 10; e1.estoque.milho = 10;
  assert.equal(R.acoes.produzir(e1, 'broa_milho', t).ok, true);
  assert.match(R.acoes.produzir(e1, 'croissant', t).erro, /Marco 4/);
  // No Marco 3 (Estância), Cafeteria faz Suco de morango, Suco de laranja e Chá de mel, mas bloqueia Cappuccino (M4)
  e1.marcoMax = 3;
  assert.equal(R.acoes.construir(e1, 'cafeteria').ok, true);
  e1.estoque.morango = 10; e1.estoque.laranja = 10; e1.estoque.cafe = 10;
  e1.despensa.acucar = 10; e1.despensa.mel = 10;
  assert.equal(R.acoes.produzir(e1, 'suco_morango', t).ok, true);
  assert.equal(R.acoes.produzir(e1, 'cha_mel', t).ok, true);
  assert.match(R.acoes.produzir(e1, 'cappuccino', t).erro, /Marco 4/);
});

test('conquistas da fazenda: todas dão pra fazer e a Semana Completa não some no dia 8', () => {
  const culturas = R.CONQUISTAS.find(c => c.id === 'sementes_todas'), semana = R.CONQUISTAS.find(c => c.id === 'checkin_7');
  assert.equal(culturas.meta, Object.keys(R.CULTURAS).length);
  let t = Date.UTC(2027, 0, 2, 15);
  const e = R.novoEstado(t);
  for (let d = 0; d < 8; d++, t += 24 * R.HORA) assert.equal(R.acoes.resgatarCheckin(e, t).ok, true);
  assert.equal(e.checkin.seq, 1);
  assert.ok(semana.prog(e) >= semana.meta);
});

test('6.0: Banquete Gourmet da Vila (Marco 5) e 60 conquistas', () => {
  assert.equal(R.CONQUISTAS.length, 60);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-banquete-'));
  try {
    const srv = montar({ diretorio: dir, teste: true });
    const a = srv.conectar('Ana');
    a.pedir('ver');
    // Antes do Marco 5, Banquete Gourmet é recusado
    assert.match(a.pedir('entregarPratoBanquete', { i: 0 }).erro, /Marco 5/);
    // No Marco 5 (maximizarTeste), o Banquete Gourmet já está ativo
    const st = a.pedir('maximizarTeste').estado;
    assert.equal(R.marcoFazenda(st), 5);
    assert.ok(st.banquete && st.banquete.pratos.length === 3, 'banquete gerado no Marco 5');
    // Entrega os 3 pratos (maximizarTeste já abastece despensa com 3 de cada prato!)
    let ultimo;
    for (let i = 0; i < 3; i++) {
      ultimo = a.pedir('entregarPratoBanquete', { i });
      assert.ok(!ultimo.erro, ultimo.erro);
    }
    assert.equal(ultimo.resultado.completo, true);
    assert.ok(ultimo.resultado.valor >= 1500);
    assert.equal(ultimo.resultado.vales, R.BANQUETE.vales);
    assert.equal(ultimo.resultado.materiais.length, R.BANQUETE.materiais);
    assert.ok(R.ehMaterial(ultimo.resultado.material));
    assert.equal(ultimo.resultado.turboMin, R.BANQUETE.turboMin);
    assert.equal(ultimo.estado.stats.banquetes, 1);
    assert.ok(ultimo.estado.banquete.volta > 0, 'próximo banquete agendado');
    // Resgata conquistas novas (inclusive as 4 novas de decoração, bichos, bar e 30 canteiros)
    for (const id of ['fartus', 'mestres', 'lenda', 'mestre_tudo', 'pomar_farto', 'estacoes', 'decorador', 'bicharada', 'bar_caprichado', 'imperio_roca']) {
      const res = a.pedir('resgatarConquista', { id });
      assert.ok(!res.erro, `conquista ${id}: ${res.erro}`);
    }
  } finally {
    apagarNoFim(dir);
  }
});

test('6.0: check-in diário 7 dias, Festa na Roça, estrelas intermediárias e Banquete 24h só com pratos produzíveis', () => {
  const t0 = Date.UTC(2026, 11, 1, 15); // 12h Brasília
  const e = R.novoEstado(t0);
  // 1) Check-in diário: 7 dias seguidos personalizados (roça/bicho no Dia 2, prato ou turbo no Dia 5, Caixa Fartus no Dia 7)
  e.estoque.trigo = 50; e.estoque.milho = 0; // milho está em falta -> Dia 2 deve entregar milho!
  for (let d = 0; d < 7; d++) {
    const td = t0 + d * R.DIA;
    const st = R.statusCheckin(e, td);
    assert.equal(st.disponivel, true, `dia ${d + 1} disponível`);
    assert.equal(st.premio.dia, d + 1);
    const res = R.acoes.resgatarCheckin(e, td);
    assert.equal(res.ok, true, `dia ${d + 1} resgatado`);
    assert.equal(res.dia, d + 1);
    if (d === 1) {
      assert.equal(res.item, 'milho', 'Dia 2 escolhe o produto da roça com menor estoque');
      assert.equal(res.itemQtd, 8);
    }
    if (d === 4) {
      assert.equal(res.turboMin, 30, 'Dia 5 sem fábrica de pratos faz fallback pra Turbo 2×');
    }
    if (d === 6) {
      assert.equal(res.materiais.length, 2, 'Dia 7 dá 2 materiais');
      assert.equal(res.turboMin, 60, 'Dia 7 dá 60m de Turbo');
    }
    // Não permite resgatar duas vezes no mesmo dia
    assert.match(R.acoes.resgatarCheckin(e, td + R.HORA).erro, /já/);
  }
  // Com Padaria construída, Dia 5 entrega um prato artesanal em falta
  const eChef = R.novoEstado(t0);
  eChef.fabricas.moinho = { fila: [] };
  eChef.fabricas.padaria = { fila: [] };
  eChef.bichos.galinha = [{ comeu: null }];
  const pChef = R.premioCheckinDia(eChef, 5, t0);
  assert.ok(pChef.item && R.ITENS[pChef.item], 'Dia 5 com Padaria entrega prato artesanal');
  assert.equal(pChef.itemQtd, 2);
  // Dia 2 entrega o que mais falta, contando o produto dos bichos (antes só saía colheita)
  const eOvo = R.novoEstado(t0);
  eOvo.bichos.galinha = [{ comeu: null }];
  for (const k of Object.keys(eOvo.culturas)) eOvo.estoque[k] = 50;
  assert.equal(R.premioCheckinDia(eOvo, 2, t0).item, 'ovo', 'sem ovo na despensa, o Dia 2 dá ovo');
  // Pular 1 dia reseta a sequência pro Dia 1
  const stSkip = R.statusCheckin(e, t0 + 9 * R.DIA);
  assert.equal(stSkip.premio.dia, 1, 'pular dia volta pro Dia 1');

  // 2) Pacote Festa na Roça (40 Vales)
  e.vales = 40;
  const festa = R.acoes.abrirPacote(e, 'festa', t0 + 7 * R.DIA);
  assert.equal(festa.ok, true);
  assert.equal(e.vales, 0);
  assert.equal(festa.materiais.length, 3);
  assert.equal(festa.turboMin, 120);
  assert.ok(festa.valor >= 2500);

  // 3) Estrelas intermediárias (base 1 + Marco 5 + 15 conquistas)
  const eEst = R.novoEstado(t0);
  assert.equal(R.estrelasGanhas(eEst), 1);
  // Cumpre Marco 5 sem maximizar tudo
  eEst.fichas = 500000;
  eEst.materiais = { tabua: 50, prego: 50, corda: 50 };
  eEst.marcoMax = 5;
  for (const f of ['moinho', 'padaria', 'cafeteria', 'laticinio']) eEst.fabricas[f] = { fila: [] };
  eEst.bichos.galinha = [{ comeu: null }, { comeu: null }];
  eEst.bichos.vaca = [{ comeu: null }, { comeu: null }, { comeu: null }];
  eEst.niveis.terreno = 1;
  eEst.canteiros = Array(14).fill(null);
  eEst.culturas.cana = eEst.culturas.morango = eEst.culturas.laranja = eEst.culturas.cafe = true;
  assert.equal(R.marcoFazenda(eEst), 5);
  assert.equal(R.estrelasGanhas(eEst), 2, 'Marco 5 dá +1 estrela');
  for (let i = 0; i < R.CONQUISTAS_META_ESTRELA; i++) eEst.conquistas[R.CONQUISTAS[i].id] = true;
  assert.equal(R.estrelasGanhas(eEst), 3, `${R.CONQUISTAS_META_ESTRELA} conquistas dão +1 estrela`);

  // 4) Banquete 24h e sem exigir pratos de fábrica ainda não construída (ex: sem Cozinha/Confeitaria)
  assert.equal(R.BANQUETE.prazo, 24 * R.HORA);
  R.avancar(eEst, t0 + R.MIN);
  assert.ok(eEst.banquete && eEst.banquete.pratos.length === 3, 'banquete criado ao avançar no Marco 5');
  for (const pr of eEst.banquete.pratos) {
    const rec = R.RECEITAS[pr.item];
    assert.ok(rec && eEst.fabricas[rec.fabrica], `prato ${pr.item} deve ser de fábrica já construída (${rec?.fabrica})`);
  }
});

test('6.0 social cooperativo: Pedidos (M2), Cooperativa da Vila (M2), Regar (M1+), Mural Vivo e NPCs do Balcão', () => {
  // NPCs do Balcão incluem todos os nomes pedidos
  for (const n of ['Sr. Carlos', 'Dona Márcia', 'Atanael', 'Ângela', 'Tadeu', 'Milena', 'Luffy', 'Sr. Gato', 'Branquinha']) {
    assert.ok(R.NPCS_BALCAO.some(x => x.nome === n), `NPC ${n} presente no Balcão`);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-social-'));
  try {
    const srv = montar({ diretorio: dir, teste: true });
    const a = srv.conectar('Ana');
    const b = srv.conectar('Beto');
    a.pedir('ver'); b.pedir('ver');

    // 1) Marco 1: Pedidos e Doação na Vila são bloqueados, mas Regar/Dar uma mão já funciona!
    assert.match(a.pedir('criarPedido', { item: 'trigo', qtd: 4 }).erro, /Marco 2/);
    assert.match(a.pedir('doarVila', { item: 'trigo' }).erro, /Marco 2 \(Sítio\)/);
    const reg = a.pedir('regarAmigo', { chave: 'Beto' });
    assert.ok(!reg.erro, reg.erro);
    assert.equal(reg.resultado.turboMin, 15);
    // Não pode regar o mesmo amigo 2x no mesmo dia
    assert.match(a.pedir('regarAmigo', { chave: 'Beto' }).erro, /já deu uma mão/);

    // 2) Maximizar Ana e Beto (Marco 5 -> libera Pedidos M2 e Cooperativa M3)
    a.pedir('maximizarTeste');
    b.pedir('maximizarTeste');
    // Pedido de item válido: Beto pede 2 Pães (limite prato = 2)
    const cp = b.pedir('criarPedido', { item: 'pao', qtd: 10 });
    assert.ok(!cp.erro, cp.erro);
    assert.equal(cp.resultado.pedido.qtd, 2, 'teto de prato artesanal é 2');
    // Ana doa 1 unidade de cada vez (30% coins + 1 Vale + 6 pts Vila)
    const d1 = a.pedir('doarPedido', { id: cp.resultado.pedido.id, qtd: 1 });
    assert.ok(!d1.erro, d1.erro);
    assert.equal(d1.resultado.valor, R.coinsDoacaoPedido('pao', 1));
    assert.equal(d1.resultado.completou, false);
    const d2 = a.pedir('doarPedido', { id: cp.resultado.pedido.id, qtd: 1 });
    assert.ok(!d2.erro, d2.erro);
    assert.equal(d2.resultado.completou, true);

    // 3) Doação direta pra Cooperativa da Vila não joga excedente fora e fecha após atingir o teto diário
    let totalPts = 0, bloqueou = false;
    for (let k = 0; k < 5; k++) {
      const dv = a.pedir('doarVila', { item: 'tabua' });
      if (dv.erro) { assert.match(dv.erro, /máximo de hoje/); bloqueou = true; break; }
      totalPts += dv.resultado.pts;
    }
    assert.equal(bloqueou, true, 'bloqueia novas doações após bater o teto diário');
    assert.equal(totalPts, 36, '3 tábuas (3×12 = 36 pts) sem jogar 1 pt excedente fora');

    // 4) Mural Vivo tem eventos e permite aplaudir 1x
    const jB = b.pedir('jornal').jornal;
    assert.ok(jB.vila && jB.vila.pontos > 0, 'Vila acumulou pontos');
    assert.ok(jB.mural.length >= 1, 'Mural registrou eventos');
    const evAna = jB.mural.find(x => x.chave === 'Ana');
    assert.ok(evAna, 'evento da Ana no Mural');
    assert.ok(!b.pedir('aplaudirMural', { id: evAna.id }).erro);
    assert.match(b.pedir('aplaudirMural', { id: evAna.id }).erro, /já aplaudiu/);

    // 5) Buffs da Cooperativa da Vila (Nv. 1..5)
    const eV = R.novoEstado(0);
    const t0 = R.tempoCultura(eV, 'milho');
    eV.vilaNivel = 1;
    assert.equal(R.tempoCultura(eV, 'milho'), t0 * 0.95, 'Nv.1: +5% velocidade na roça');
    eV.vilaNivel = 3;
    assert.equal(R.vagasBarraca(eV), R.nivel(eV, 'barraca') + 1, 'Nv.3: +1 vaga na barraquinha');
    eV.vilaNivel = 5; eV.vilaPontos = R.VILA_MIN_ESTRELA;
    assert.equal(R.estrelasGanhas(eV), 2, 'Nv.5 com >= 40 pts dá +1 estrela');
  } finally {
    apagarNoFim(dir);
  }
});

test('6.0: Ministro da Colheita (Automação Progressiva M3->M4->M5, contrato 24h em coins + Vales, diretrizes por Marco, Raio-X e Supervisor no Marco 4)', () => {
  const t0 = Date.UTC(2026, 11, 6, 12);
  assert.equal(R.MARCO_REQUERIDO.melhoria.coletor, 4, 'Supervisor desbloqueia no Marco 4');
  assert.equal(R.MINISTRO.marco, 3, 'Ministro da Colheita desbloqueia no Marco 3');
  assert.equal(R.VALES_DIA, 10, 'teto diário de Vales subiu para 10');

  const e = R.novoEstado(t0);
  e.fichas = 500000;
  e.vales = 10;
  e.materiais = { tabua: 20, prego: 20, corda: 20 };
  // Antes do Marco 3, bloqueia
  assert.match(R.acoes.contratarMinistro(e, 'lucro', t0).erro, /Marco 3/);

  // Marco 3 — Nv. 1 (Feitor da Roça): reativo local, 3.500 coins, 1 receita/fábrica sem fallback, só Lucro/Equilíbrio
  e.marcoMax = 3;
  R.acoes.construir(e, 'moinho');
  R.acoes.comprarBicho(e, 'galinha');
  R.acoes.construir(e, 'padaria');
  e.maestria.padaria = R.MAESTRIA_METAS[0];
  e.especialistas = { padaria: { pausado: false, receitas: ['pao'], meta: 10 } };
  assert.equal(R.marcoFazenda(e), 3);
  assert.equal(R.nivelMinistro(e).nivel, 1);
  assert.equal(R.nivelMinistro(e).custoCoins, 3500);
  assert.match(R.acoes.diretrizMinistro(e, 'entregas', t0).erro, /Marco 4/);
  assert.match(R.acoes.diretrizMinistro(e, 'cassino', t0).erro, /Marco 5/);
  // Sem Vales suficientes, recusa
  e.vales = 1;
  assert.match(R.acoes.contratarMinistro(e, 'lucro', t0).erro, /Vales/);
  e.vales = 10;
  const fAntesM3 = e.fichas;
  const rM3 = R.acoes.contratarMinistro(e, 'lucro', t0);
  assert.equal(rM3.ok, true);
  assert.equal(rM3.primeiraVez, true);
  assert.equal(rM3.nivel, 1);
  assert.equal(e.fichas, fAntesM3 - 3500);
  assert.equal(e.vales, 10 - R.MINISTRO.custoVales);
  assert.equal(R.ministroAtivo(e, t0), true);
  assert.equal(e.especialistas.padaria.receitas.length, 1, 'no Marco 3 escolhe apenas 1 receita por fábrica (sem fila de fallback)');
  assert.equal(e.ministro.diag, null, 'Raio-X só libera a partir do Marco 4');
  // Não deixa empilhar renovação quando faltam mais de 4h
  assert.match(R.acoes.contratarMinistro(e, 'lucro', t0 + 60e3).erro, /menos de 4h/);

  // Marco 4 — Nv. 2 (Gestor de Logística): libera Entregas, 2 receitas/fábrica com fallback, cadeia 1 nível, Raio-X foco
  e.marcoMax = 4;
  for (let k = 0; k < 3; k++) R.acoes.melhorar(e, 'canteiros');
  R.acoes.construir(e, 'cafeteria');
  R.acoes.melhorar(e, 'terreno');
  assert.equal(R.marcoFazenda(e), 4);
  assert.equal(R.nivelMinistro(e).nivel, 2);
  assert.equal(R.nivelMinistro(e).custoCoins, 5000);
  assert.equal(R.acoes.diretrizMinistro(e, 'entregas', t0 + 10 * 60e3).ok, true);
  assert.equal(e.especialistas.padaria.receitas.length, 2, 'no Marco 4 mantém fila de 2 receitas com fallback');
  assert.match(R.acoes.diretrizMinistro(e, 'cassino', t0 + 10 * 60e3).erro, /Marco 5/);
  // Supervisor já pode ser contratado no Marco 4 (após Fazendeiro e Tratador)
  assert.equal(R.acoes.melhorar(e, 'fazendeiro').ok, true);
  assert.equal(R.acoes.melhorar(e, 'tratador').ok, true);
  assert.equal(R.acoes.melhorar(e, 'coletor').ok, true);

  // Marco 5 — Nv. 3 (Ministro Pleno): cadeia profunda, 4 receitas, libera Cassino, contabilidade proativa 70%->60%, Raio-X completo
  e.marcoMax = 5;
  R.acoes.construir(e, 'laticinio');
  for (let k = 0; k < 3; k++) R.acoes.comprarBicho(e, 'vaca');
  for (let k = 0; k < 6; k++) R.acoes.melhorar(e, 'canteiros');
  assert.equal(R.marcoFazenda(e), 5);
  assert.equal(R.nivelMinistro(e).nivel, 3);
  assert.equal(R.nivelMinistro(e).custoCoins, 7000);
  assert.equal(R.acoes.diretrizMinistro(e, 'cassino', t0 + 15 * 60e3).ok, true);

  // Protege itens do Comboio ao escoar excedente da despensa
  R.garantirCarga(e, t0);
  const itemProtegido = e.carga.caixas.find(c => R.ITENS[c.item])?.item || 'pao';
  e.carga.caixas[0].item = itemProtegido;
  e.carga.caixas[0].cheia = false;
  e.despensa[itemProtegido] = 20;
  const queijoAntes = R.capacidadeDespensa(e);
  e.despensa.queijo = queijoAntes; // enche além de 70% da despensa
  const cofreAntes = e.cofre;
  R.avancar(e, t0 + 35 * 60e3);
  assert.equal(e.despensa[itemProtegido], 20, 'Ministro nunca vende item faltante no Comboio');
  assert.ok(e.despensa.queijo < queijoAntes, 'Ministro escoa excedente não protegido da despensa');
  assert.ok(e.cofre > cofreAntes, 'renda do escoamento cai no cofre');
  assert.ok(e.ministro.log.vendas > 0, 'relatório registra vendas do expediente');
  assert.equal(e.ministro.log.coins, Math.round((queijoAntes - e.despensa.queijo) * R.ITENS.queijo.valor * R.VENDA_DIRETA), 'vende a despensa pelo preço da feira');

  // IA de cadeia de suprimentos profunda + fallback anti-ociosidade + Raio-X no Marco 5:
  R.acoes.construir(e, 'cozinha');
  e.maestria.cozinha = R.MAESTRIA_METAS[0];
  e.maestria.laticinio = R.MAESTRIA_METAS[0];
  e.especialistas = {
    cozinha: { pausado: false, receitas: ['sopa_trufa'], meta: 10 },
    laticinio: { pausado: false, receitas: ['iogurte'], meta: 10 },
  };
  e.despensa = { ovo: 6, leite: 10 };
  R.acoes.diretrizMinistro(e, 'lucro', t0 + 55 * 60e3);
  assert.equal(e.especialistas.cozinha.receitas[0], 'omelete', 'Cozinha escolhe receita produzível agora em vez de ficar ociosa');
  assert.ok(['manteiga', 'queijo'].includes(e.especialistas.laticinio.receitas[0]), 'Laticínio prioriza insumo faltante da cadeia de suprimentos');
  assert.equal(e.especialistas.laticinio.meta, 20, 'o Ministro sobe a meta pra um valor que existe nos botões');
  assert.ok(e.ministro.diag?.gargalo, 'Raio-X do Marco 5 detecta o gargalo de insumo faltante');

  // Após 24h, expediente encerra e permite renovação manual (no Marco 5 custa 7.000 coins + 1 Vale)
  const t24 = t0 + 24 * 3600e3 + 1000;
  assert.equal(R.ministroAtivo(e, t24), false);
  const fAntesM5 = e.fichas;
  const ren = R.acoes.contratarMinistro(e, 'equilibrio', t24);
  assert.equal(ren.ok, true);
  assert.equal(ren.primeiraVez, false);
  assert.equal(ren.nivel, 3);
  assert.equal(e.fichas, fAntesM5 - 7000);
  assert.equal(R.ministroAtivo(e, t24), true);
});

test('Central de Conquistas: raridade por dificuldade, timestamp, pioneiros (1º/2º/3º) e comparação entre amigos', () => {
  const { conectar } = montar({ teste: true });
  const ana = conectar('Ana');
  const bob = conectar('Bob');
  ana.pedir('ver');
  bob.pedir('ver');
  ana.pedir('plantar', { i: 0, cultura: 'trigo' });
  bob.pedir('plantar', { i: 0, cultura: 'trigo' });

  // Raridade por dificuldade: safra_1 é comum, colheita_10k é lendária
  const safra1 = R.CONQUISTAS.find(c => c.id === 'safra_1');
  const colheita10k = R.CONQUISTAS.find(c => c.id === 'colheita_10k');
  assert.equal(R.raridadeConquistaFaz(safra1), 'comum');
  assert.equal(R.raridadeConquistaFaz(colheita10k), 'lendaria');

  const res = ana.pedir('conquistasServidor');
  assert.equal(res.ok, true);
  assert.equal(res.totalJogadores, 2, 'só conta jogadores reais ativos (exclui demos)');
  assert.ok(res.totalPossivel > 60, 'soma conquistas da Fazenda/Império + Cassino');
  assert.ok(res.jogadores.some(j => j.ehEu), 'marca o próprio jogador');
});

test('6.0: melhorias nos cercados (5 níveis com Marco por animal: Galinheiro M1..M4, Curral M4..M5)', () => {
  const t0 = Date.UTC(2026, 11, 6, 12);
  const e = R.novoEstado(t0);
  e.fichas = 200000;
  e.materiais = { tabua: 30, prego: 30, corda: 30 };
  R.acoes.construir(e, 'moinho');
  assert.match(R.acoes.melhorarCercado(e, 'galinha').erro, /1 animal/);
  R.acoes.comprarBicho(e, 'galinha');

  const tempoBase = R.tempoBicho(e, 'galinha', t0);
  assert.equal(R.qtdBicho('galinha', e), 1);

  // Marco 1 já libera Galinheiro Nv. 2 (-10% tempo), bloqueia Nv. 3 (Marco 2)
  assert.equal(R.acoes.melhorarCercado(e, 'galinha').nivel, 1);
  assert.equal(R.tempoBicho(e, 'galinha', t0), Math.round(tempoBase * 0.9));
  assert.match(R.acoes.melhorarCercado(e, 'galinha').erro, /Marco 2/);

  // Marco 2 -> Galinheiro Nv. 3 (-20% tempo), bloqueia Nv. 4 (Marco 3)
  e.marcoMax = 2;
  assert.equal(R.marcoFazenda(e), 2);
  assert.equal(R.acoes.melhorarCercado(e, 'galinha').nivel, 2);
  assert.equal(R.tempoBicho(e, 'galinha', t0), Math.round(tempoBase * 0.8));
  assert.match(R.acoes.melhorarCercado(e, 'galinha').erro, /Marco 3/);

  // Marco 3 -> Galinheiro Nv. 4 (+1 ovo -> 2 ovos), bloqueia Nv. 5 (Marco 4)
  e.marcoMax = 3;
  assert.equal(R.marcoFazenda(e), 3);
  assert.equal(R.acoes.melhorarCercado(e, 'galinha').nivel, 3);
  assert.equal(R.qtdBicho('galinha', e), 2);
  assert.match(R.acoes.melhorarCercado(e, 'galinha').erro, /Marco 4/);

  // Marco 4 -> Galinheiro fecha no Nv. 5 (-30% tempo + 1 produto), sem precisar de Marco 5!
  e.marcoMax = 4;
  assert.equal(R.marcoFazenda(e), 4);
  assert.equal(R.acoes.melhorarCercado(e, 'galinha').nivel, 4);
  assert.equal(R.tempoBicho(e, 'galinha', t0), Math.round(tempoBase * 0.7));
  assert.equal(R.qtdBicho('galinha', e), 2);
  assert.match(R.acoes.melhorarCercado(e, 'galinha').erro, /máximo/);

  // Curral no Marco 4 vai até Nv. 3 e pede Marco 5 pro Nv. 4 (+1 leite)
  R.acoes.comprarBicho(e, 'vaca');
  assert.equal(R.acoes.melhorarCercado(e, 'vaca').nivel, 1);
  assert.equal(R.acoes.melhorarCercado(e, 'vaca').nivel, 2);
  assert.match(R.acoes.melhorarCercado(e, 'vaca').erro, /Marco 5/);

  // Coleta manual entrega 2 ovos no tempo reduzido (-30%)
  e.despensa.racao = 5;
  assert.equal(R.acoes.alimentar(e, 'galinha', 0, t0).ok, true);
  const tPronto = t0 + R.tempoBicho(e, 'galinha', t0);
  const rec = R.acoes.recolher(e, 'galinha', 0, tPronto);
  assert.equal(rec.ok, true);
  assert.equal(rec.recolhidos, 2);
});

test('editor da fazenda em rascunho: conflitosLayoutFazenda, autoOrganizarFazenda e salvarLayoutFazenda', () => {
  const { conectar } = montar({ teste: true });
  const a = conectar('Ana');
  const ini = a.pedir('ver');
  const lay = structuredClone(ini.estado.fazendaLayout);

  // Estado inicial sem conflitos
  assert.equal(R.conflitosLayoutFazenda(ini.estado, lay).size, 0);

  // Sobrepõe barraquinha exatamente em cima do celeiro -> detecta ambos em conflito e recusa salvar
  const [cx, cy] = lay.celeiro[0];
  const comConflito = structuredClone(lay);
  comConflito.barraquinha[0] = [cx, cy];
  const conf = R.conflitosLayoutFazenda(ini.estado, comConflito);
  assert.ok(conf.has('celeiro:0') && conf.has('barraquinha:0'));
  assert.match(a.pedir('salvarLayoutFazenda', { layout: comConflito }).erro, /sobrepostas|fora/);

  // Layout adulterado (removendo uma peça ou adicionando peça inexistente) é recusado
  const semCeleiro = structuredClone(lay);
  semCeleiro.celeiro = [];
  assert.ok(a.pedir('salvarLayoutFazenda', { layout: semCeleiro }).erro);
  const comExtra = structuredClone(lay);
  comExtra.fantasma = [[10, 10]];
  assert.ok(a.pedir('salvarLayoutFazenda', { layout: comExtra }).erro);

  // Troca direta de posição entre celeiro e campo (impossível em 1 passo no editor antigo) funciona no salvamento atômico
  const trocado = structuredClone(lay);
  const [fx, fy] = lay.campo[0];
  trocado.celeiro[0] = [fx, fy];
  trocado.campo[0] = [cx, cy];
  assert.equal(R.conflitosLayoutFazenda(ini.estado, trocado).size, 0);
  const ok = a.pedir('salvarLayoutFazenda', { layout: trocado });
  assert.ok(!ok.erro);
  assert.deepEqual(ok.estado.fazendaLayout.celeiro[0], [fx, fy]);
  assert.deepEqual(ok.estado.fazendaLayout.campo[0], [cx, cy]);

  // Auto-organizar gera um layout 100% válido e sem conflitos mesmo com muitas construções
  const e = R.novoEstado(0);
  e.fabricas.moinho = { fila: [] };
  e.fabricas.padaria = { fila: [] };
  e.fabricas.laticinio = { fila: [] };
  e.bichos.galinha = [{ comeu: null, pronto: false }];
  e.bichos.vaca = [{ comeu: null, pronto: false }];
  R.garantirFazendaLayout(e);
  const org = R.autoOrganizarFazenda(e);
  assert.equal(R.conflitosLayoutFazenda(e, org).size, 0);
  assert.equal(R.acoes.salvarLayoutFazenda(e, org).ok, true);
});

test('Banco de sementes: guarda no reset e devolve de graça no Marco de cada semente', () => {
  const t0 = 1_700_000_000_000;
  const e = R.novoEstado(t0);
  for (const c of Object.keys(R.CULTURAS)) e.culturas[c] = true;
  e.legado = { sementes: 1 };
  const { estado } = R.fimTemporada(e, t0 + R.DIA);
  assert.equal(R.marcoFazenda(estado), 1);
  for (const c of Object.keys(R.CULTURAS)) assert.equal(Boolean(estado.culturas[c]), R.marcoNecessario('cultura', c) === 1, c);
  assert.equal(R.acoes.plantar(estado, 0, 'uva', t0 + R.DIA).ok, false);
  // Outro reset sem passar do Marco 1 não perde o que estava guardado.
  assert.ok(R.fimTemporada(estado, t0 + 2 * R.DIA).estado.sementesGuardadas.uva);
  // Chegou no Marco 2: o morango volta sem pagar, a uva continua guardada.
  const troca = R.MARCOS_FAZENDA[1].reqs;
  R.MARCOS_FAZENDA[1].reqs = [];
  try {
    const antes = estado.fichas;
    R.avancar(estado, t0 + R.DIA + 1000);
    assert.equal(estado.culturas.morango, true);
    assert.equal(estado.fichas, antes);
    assert.ok(!estado.culturas.uva && estado.sementesGuardadas.uva);
  } finally { R.MARCOS_FAZENDA[1].reqs = troca; }
});

test('barraquinha: morador da vila compra oferta encalhada após 6h se o preço for justo (até 1,2×)', () => {
  const t0 = 1_700_000_000_000;
  const e = R.novoEstado(t0);
  e.estoque.trigo = 20;
  const tetoJusto = R.tetoNpcBarraca('trigo', 5);
  const precoCaro = tetoJusto + 1;
  assert.equal(tetoJusto, Math.ceil(R.valorDe('trigo') * 5 * R.BARRACA.npcMaxMult));
  assert.equal(R.acoes.porNaBarraca(e, 0, 'trigo', 5, tetoJusto, t0).ok, true);
  assert.equal(R.acoes.porNaBarraca(e, 1, 'trigo', 5, precoCaro, t0).ok, true);

  // 5h depois: ninguém comprou ainda
  R.avancar(e, t0 + 5 * R.HORA);
  assert.ok(e.barraca[0] && e.barraca[1], 'antes de 6h ambas as ofertas seguem lá');

  // 6h depois: morador compra a oferta justa (vaga 0), mas deixa a cara (vaga 1) pros amigos
  const cofreAntes = e.cofre;
  R.avancar(e, t0 + 6 * R.HORA);
  assert.equal(e.barraca[0], null, 'oferta justa foi comprada pelo morador');
  assert.ok(e.barraca[1], 'oferta acima do teto não é comprada por NPC');
  assert.ok(e.cofre - cofreAntes >= tetoJusto, 'o valor da venda cai no cofre');
  assert.equal(e.barracaVendasNpc.length, 1);
  assert.equal(e.barracaVendasNpc[0].preco, tetoJusto);
});

test('barraquinha P2P: selo Artesanal (Maestria) rende bônus ao comprador e recompensa social tem trava anti-exploit', () => {
  const t0 = 1_700_000_000_000;
  const vend = R.novoEstado(t0);
  const comp = R.novoEstado(t0);
  vend.despensa.pao = 10;
  vend.maestria = { padaria: R.MAESTRIA_METAS[2] }; // Maestria ★★★ (+50%)
  comp.fichas = 5000;

  // Anuncia pão com selo ★★★
  const rAn = R.acoes.porNaBarraca(vend, 0, 'pao', 2, 100, t0);
  assert.equal(rAn.ok, true);
  assert.equal(vend.barraca[0].artesanal, 3);

  // Comprador adquire e recebe 2 unidades artesanais ★★★ (preço do prato no Bar sobe +50%)
  const precoNormal = R.precoPrato(comp, 'pao');
  const rComp = R.acoes.comprarDaBarraca(comp, vend.barraca[0]);
  assert.equal(rComp.ok, true);
  assert.equal(R.qtdArtesanal(comp, 'pao'), 2);
  assert.equal(R.maiorNivelArtesanal(comp, 'pao'), 3);
  assert.ok(Math.abs(R.precoPrato(comp, 'pao') - precoNormal * 1.5) < 0.01, 'prato artesanal rende +50% no Bar');

  // O selo vai embora com o item: revender por outro caminho não deixa selo pros pães comuns
  {
    const x = R.novoEstado(t0); x.fichas = 1e4; x.despensa = { pao: 0 };
    R.acoes.comprarDaBarraca(x, { item: 'pao', qtd: 10, preco: 50, artesanal: 3 });
    assert.ok(R.acoes.porNaBarraca(x, 0, 'pao', 8, 50, t0).ok);
    R.avancar(x, t0 + 1000);
    assert.equal(R.qtdArtesanal(x, 'pao'), 2, 'sobram só os selos dos 2 pães que ficaram');
    x.despensa.pao = 0; R.avancar(x, t0 + 2000); x.despensa.pao = 10;
    assert.equal(R.maiorNivelArtesanal(x, 'pao'), 0);
  }
  // Encher caixa da Carga consome artesanal e paga +50%
  comp.carga = { destino: 'porto', vence: t0 + R.HORA, caixas: [{ item: 'pao', qtd: 2, paga: 100, cheia: false, ajuda: false }] };
  const rCx = R.acoes.encherCaixa(comp, 0, t0);
  assert.equal(rCx.ok, true);
  assert.equal(rCx.bonusArt, 50);
  assert.equal(R.qtdArtesanal(comp, 'pao'), 0);

  // Recompensa social P2P: dá +1 Vale + Vila na 1ª venda válida do par no dia, bloqueia 2ª no mesmo dia e bloqueia venda barata (exploit)
  const sBarata = R.recompensaSocialBarraca(vend, comp, { item: 'trigo', qtd: 1, preco: 5 }, 'v1', 'c1', t0);
  assert.equal(sBarata.valesVendedor, 0);
  assert.equal(sBarata.vilaVendedor, 0);

  const s1 = R.recompensaSocialBarraca(vend, comp, { item: 'pao', qtd: 2, preco: 100 }, 'v1', 'c1', t0);
  assert.equal(s1.valesVendedor, 1);
  assert.equal(s1.vilaVendedor, 5);
  assert.equal(s1.vilaComprador, 3);

  const s2 = R.recompensaSocialBarraca(vend, comp, { item: 'pao', qtd: 2, preco: 100 }, 'v1', 'c1', t0 + 60_000);
  assert.equal(s2.valesVendedor, 0, 'mesmo par no mesmo dia não farma Vale');
  assert.equal(s2.vilaVendedor, 0);
  assert.equal(s2.vilaComprador, 0);
});

test('melhorar moinho acelera todas as 3 receitas (-10%/-20%/-30%) e dá +1 Farinha/Açúcar no Nv. 2 sem entupir despensa', () => {
  const e = R.novoEstado(0);
  const tFar0 = R.tempoReceita(e, 'farinha');
  const tAcu0 = R.tempoReceita(e, 'acucar');
  assert.equal(R.fazDe(e, 'racao'), 3);
  assert.equal(R.fazDe(e, 'farinha'), 2);
  assert.equal(R.fazDe(e, 'acucar'), 2);

  e.niveis.moinho = 1;
  assert.equal(R.tempoReceita(e, 'farinha'), Math.round(tFar0 * 0.9));
  assert.equal(R.fazDe(e, 'racao'), 4);
  assert.equal(R.fazDe(e, 'farinha'), 2);

  e.niveis.moinho = 2;
  assert.equal(R.tempoReceita(e, 'acucar'), Math.round(tAcu0 * 0.8));
  assert.equal(R.fazDe(e, 'racao'), 5);
  assert.equal(R.fazDe(e, 'farinha'), 3);
  assert.equal(R.fazDe(e, 'acucar'), 3);

  e.niveis.moinho = 3;
  assert.equal(R.tempoReceita(e, 'farinha'), Math.round(tFar0 * 0.7));
  assert.equal(R.fazDe(e, 'racao'), 6);
  assert.equal(R.fazDe(e, 'farinha'), 3);
  assert.equal(R.fazDe(e, 'acucar'), 3);
});

test('morador da vila: no servidor o valor da venda chega (cai no cofre e vira coin ao coletar)', () => {
  const { conectar, passar } = montar();
  const a = conectar('Ana');
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 5; i++) a.pedir('plantar', { i, cultura: 'trigo' });
    passar(3 * R.MIN);
    for (let i = 0; i < 5; i++) a.pedir('colher', { i });
  }
  const preco = R.tetoNpcBarraca('trigo', 5);
  assert.ok(!a.pedir('porNaBarraca', { vaga: 0, item: 'trigo', qtd: 5, preco }).erro);
  const cofreAntes = a.pedir('ver').estado.cofre;
  passar(13 * R.HORA);
  const v = a.pedir('ver');
  assert.equal(v.estado.barraca[0], null);
  assert.ok(v.estado.cofre - cofreAntes >= preco, 'a venda entrou no cofre');
  const antes = a.saldo;
  a.pedir('coletar');
  assert.ok(a.saldo - antes >= preco, 'e vira coin ao coletar');
});

test('pedido da vizinhança: doar de 1 em 1 rende igual a doar tudo de uma vez', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-pedido-'));
  try {
    const rodada = (aos1) => {
      const { conectar } = montar({ diretorio: fs.mkdtempSync(path.join(dir, 'x')), teste: true });
      const a = conectar('Ana'), b = conectar('Beto');
      a.pedir('maximizarTeste'); b.pedir('maximizarTeste');
      const id = b.pedir('criarPedido', { item: 'milho', qtd: 8 }).resultado.pedido.id;
      const valesAntes = a.pedir('ver').estado.vales;
      const saldoAntes = a.saldo;
      const vilaAntes = a.pedir('jornal').jornal.vila.meusPontos;
      if (aos1) for (let k = 0; k < 8; k++) assert.ok(!a.pedir('doarPedido', { id, qtd: 1 }).erro);
      else assert.ok(!a.pedir('doarPedido', { id, qtd: 8 }).erro);
      const j = a.pedir('jornal').jornal;
      return { vales: a.pedir('ver').estado.vales - valesAntes, coins: a.saldo - saldoAntes, vila: j.vila.meusPontos - vilaAntes, mutirao: j.mutirao };
    };
    const aos1 = rodada(true), deUmaVez = rodada(false);
    assert.equal(aos1.vales, deUmaVez.vales, 'mesmos Vales');
    assert.equal(aos1.vila, deUmaVez.vila, 'mesmos pontos da Vila');
    assert.equal(aos1.vila, R.VILA_PONTOS.pedidoMax);
    assert.equal(aos1.coins, deUmaVez.coins, 'mesmas coins');
    assert.deepEqual(aos1.mutirao, deUmaVez.mutirao, 'mesmo mutirão');
  } finally {
    apagarNoFim(dir);
  }
});

test('Vila não desce de nível quando mais gente fica ativa', () => {
  assert.equal(R.estagioVila(R.COOPERATIVA_ESTAGIOS[3].metaBase * 2, 2).nivel, 3);
  assert.equal(R.estagioVila(R.COOPERATIVA_ESTAGIOS[3].metaBase * 2, 6).nivel, 1, 'sem piso, cairia');
  const st = R.estagioVila(R.COOPERATIVA_ESTAGIOS[3].metaBase * 2, 6, 3);
  assert.equal(st.nivel, 3, 'com o nível já alcançado, fica');
  assert.equal(st.pct, 0);
  assert.equal(R.estagioVila(R.COOPERATIVA_ESTAGIOS[4].metaBase * 6, 6, 3).nivel, 4, 'e ainda sobe');
});

test('Vila: a meta conta só quem já pode ajudar, e a obra atrasada sai sozinha no prazo', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-vila-'));
  try {
    const srv = montar({ diretorio: dir, teste: true }), nomes = ['Ana', 'Beto', 'Caio', 'Dani', 'Edu'];
    const s = Object.fromEntries(nomes.map(n => [n, srv.conectar(n)]));
    for (const n of nomes) s[n].pedir('ver');
    const vila = n => s[n].pedir('jornal').jornal.vila;
    assert.deepEqual([vila('Ana').ativos, vila('Ana').podeParticipar], [1, false], 'todo mundo no Marco 1: ninguém pode ajudar ainda');
    s.Ana.pedir('subirMarcoTeste'); s.Beto.pedir('subirMarcoTeste');
    assert.deepEqual([vila('Ana').ativos, vila('Ana').podeParticipar, vila('Ana').metaProx], [2, true, 220], 'só os dois do Marco 2 contam');
    // ninguém ajuda: cada obra sai no dia dela, uma vez só, com aviso pra todos
    const subiu = () => s.Caio.avisos.filter(([ev]) => ev === 'cassino-vila-subiu').map(([, d]) => d.nivel);
    const falta = vila('Ana').prontaEm;
    srv.passar(5 * R.DIA); assert.equal(vila('Ana').nivel, 0);
    srv.passar(R.DIA); assert.equal(vila('Ana').nivel, 1);
    assert.ok(vila('Ana').prontaEm - falta === 4 * R.DIA, 'e o prazo já é o da obra seguinte');
    vila('Beto'); assert.deepEqual(subiu(), [1]);
    assert.equal(s.Ana.pedir('ver').estado.vilaNivel, 1);
    srv.passar(8 * R.DIA); assert.equal(vila('Ana').nivel, 3); assert.deepEqual(subiu(), [1, 3]);
    assert.equal(vila('Ana').pontos, 0, 'prazo não dá ponto pra ninguém');
  } finally { apagarNoFim(dir); }
  // as datas crescem com as obras e cabem na temporada
  const prazos = R.COOPERATIVA_ESTAGIOS.slice(1).map(x => x.prazo);
  assert.deepEqual(prazos, [...prazos].sort((a, b) => a - b)); assert.ok(prazos.at(-1) < 30);
  assert.equal(R.nivelVilaPrazo(-5), 0); assert.equal(R.nivelVilaPrazo(29 * R.DIA), 5);
});

test('vaga extra da barraquinha some quando a Vila perde o bônus (e a oferta nela fica até sair)', () => {
  const t0 = 1_700_000_000_000;
  const e = R.novoEstado(t0);
  e.estoque.trigo = 20;
  const base = R.vagasBarraca(e);
  e.vilaNivel = 3;
  R.garantirBarracaVagas(e);
  assert.equal(e.barraca.length, base + 1);
  assert.ok(R.acoes.porNaBarraca(e, base, 'trigo', 2, 2, t0).ok, 'usa a vaga extra');
  e.vilaNivel = 0;
  R.garantirBarracaVagas(e);
  assert.equal(e.barraca.length, base + 1, 'a oferta continua lá');
  assert.ok(R.acoes.tirarDaBarraca(e, base).ok);
  R.garantirBarracaVagas(e);
  assert.equal(e.barraca.length, base, 'vazia, a vaga some');
  assert.ok(!R.acoes.porNaBarraca(e, base, 'trigo', 2, 2, t0).ok, 'não dá pra anunciar fora das vagas');
});

test('todo jogo, freguês, funcionário e cliente especial do cassino tem arte própria', () => {
  const tem = f => fs.existsSync(new URL(`../public/cassino/${f}.png`, import.meta.url));
  const faltam = [];
  for (const id of R.CK.IDS) {
    const p = R.PECAS[id];
    if (!p.pasta) continue; // caça-níquel, 21, roleta e poker vêm do pacote em cassino-local (fora do git)
    for (const d of p.giros || [p]) for (let nv = 0; nv < R.CK.MATERIAIS.length; nv++) if (!tem(`${p.pasta}/${d.img}-${nv}`)) faltam.push(`${d.img}-${nv}`);
  }
  const gente = [...Object.values(R.FUNCIONARIOS).map(f => f.corpo), ...Object.keys(R.CK.EVENTOS), ...Array.from({ length: 16 }, (_, i) => `cliente${i + 1}`)];
  for (const g of gente) if (!tem(`gente/${g}`)) faltam.push(g);
  assert.deepEqual(faltam, []);
  // cada piso e parede tem amostra na Loja (sem ela o cartão mostrava "undefined")
  const tela = fs.readFileSync(new URL('../public/cassino.js', import.meta.url), 'utf8');
  for (const [lista, classe] of [[R.CHAOS, 'chao'], [R.PAREDES, 'parede']]) for (const id of Object.keys(lista)) assert.ok(tela.includes(`${id}: '<span class="loja-amostra-${classe}"`), `amostra de ${id}`);
  assert.deepEqual(R.CK.IDS.filter(id => !R.PECAS[id].pasta), ['caca', 'vinte', 'roleta', 'poker'], 'nenhum jogo usa a arte de outro');
});

test('toda imagem citada em public/cassino existe no disco', () => {
  const pub = new URL('../public/', import.meta.url);
  const faltam = ['cassino.js', 'cassino-clicker-ui.js', 'cassino.css', 'cassino-clicker.css'].flatMap(f =>
    [...fs.readFileSync(new URL(f, pub), 'utf8').matchAll(/\bcassino\/[\w/-]+\.png/g)].map(m => m[0]).filter(img => !fs.existsSync(new URL(img, pub))));
  assert.deepEqual([...new Set(faltam)], []);
});

test('a fazenda na tela conta o nível do cercado: nenhuma chamada esquece o estado', () => {
  // O painel dizia "+1 pronto" e o balão do campo só aparecia minutos depois, porque ignorava o -20% do cercado.
  const t = 1e9, e = { cercados: { galinha: 2 }, arvore: {} }, comeu = { comeu: t - 12.5 * R.MIN };
  assert.equal(R.bichoPronto(comeu, 'galinha', t, e), true);
  assert.equal(R.bichoPronto(comeu, 'galinha', t, { cercados: {} }), false);
  for (const arquivo of ['cassino.js', 'cassino-fazenda-painel.js']) {
    const fonte = fs.readFileSync(new URL(`../public/${arquivo}`, import.meta.url), 'utf8');
    for (const [chamada, args] of fonte.matchAll(/bichoPronto\(([^()]*)\)/g)) assert.equal(args.split(',').length, 4, `${arquivo}: ${chamada}`);
    for (const [chamada, args] of fonte.matchAll(/qtdBicho\(([^()]*)\)/g)) assert.equal(args.split(',').length, 2, `${arquivo}: ${chamada}`);
  }
});

test('conquistas: a turma vê quem fez cada uma, sem os números de ninguém', () => {
  const { conectar } = montar({ perfilDe: k => k === 'Bia' ? { cor: '#e91e63', avatarV: 7 } : null });
  const a = conectar('Ana'), b = conectar('Bia'), c = conectar('Caio');
  a.pedir('ver'); b.pedir('ver'); c.pedir('ver');
  for (const p of [a, b]) assert.equal(p.pedir('plantar', { i: 0, cultura: 'milho' }).erro, undefined);
  const lista = b.pedir('conquistas').conquistas;
  assert.deepEqual(lista.map(x => x.chave).sort(), ['Ana', 'Bia'], 'conta parada não aparece, a própria sim');
  const bia = lista.find(x => x.eu);
  assert.deepEqual([bia.chave, bia.cor, bia.avatarV], ['Bia', '#e91e63', 7]);
  assert.equal(lista.filter(x => x.eu).length, 1);
  for (const x of lista) assert.ok(Object.keys(x).every(k => ['chave', 'nome', 'cor', 'avatarV', 'avatarCrop', 'eu', 'faz', 'cas'].includes(k)));
  assert.equal(conectar('Anon', null).pedir('conquistas').erro, 'Entre na sua conta pra ter seu cassino.');
  // Conta feita com a meta batida, mesmo sem resgatar, e a resgatada nunca some.
  const e = R.novoEstado(0);
  const antes = R.conquistasFeitas(e).faz;
  assert.ok(!antes.includes('safra_1'));
  e.stats = { ...e.stats, colheitas: 25 };
  assert.ok(R.conquistasFeitas(e).faz.includes('safra_1'));
  e.stats.colheitas = 0; e.conquistas.safra_1 = true;
  assert.ok(R.conquistasFeitas(e).faz.includes('safra_1'));
});

test('Central de Conquistas: a data é a de quando bateu a meta, e quem fez antes de ter data não perde o lugar', () => {
  const { conectar, passar } = montar({ perfilDe: () => ({ cor: '#f00', avatarV: 7 }) });
  const ana = conectar('Ana'); ana.pedir('ver');
  const e = R.novoEstado(Date.UTC(2026, 10, 25, 15));
  delete e.conqEm; e.stats.colheitas = 5000;
  R.anotarConquistas(e, 1e12);
  assert.equal(e.conqEm.safra_1, 0, 'já estava feita: sem data');
  e.stats.ajudas = 50; R.anotarConquistas(e, 2e12);
  assert.equal(e.conqEm.ajudas, 2e12, 'daqui pra frente guarda quando fez');
  R.anotarConquistas(e, 3e12);
  assert.equal(e.conqEm.ajudas, 2e12, 'a data não muda depois');
  passar(R.HORA);
  const eu = ana.pedir('conquistasServidor').jogadores.find(j => j.ehEu);
  assert.deepEqual([eu.nome, eu.cor, eu.avatarV], ['Ana', '#f00', 7], 'nome, cor e foto vão pra tela');
});

// Fazenda do Marco 3 com 6 galinhas, 4 abelhas e os três Mestres, como a do GG em 30/12.
function fazendaM3(t0) {
  const e = R.novoEstado(t0);
  Object.assign(e, { marcoMax: 3, fichas: 1e6, vales: 50, visto: t0 });
  Object.assign(e.niveis, { canteiros: 9, celeiro: 8, despensa: 7, moinho: 3, tratador: 1, fazendeiro: 2, bar: 1 });
  for (const c of ['trigo', 'milho', 'cana', 'morango', 'laranja']) { e.culturas[c] = true; e.estoque[c] = 200; }
  R.garantirFazenda(e, t0);
  e.canteiros = e.canteiros.map((_, i) => ({ cultura: ['trigo', 'milho', 'cana', 'morango', 'laranja'][i % 5], plantado: t0 }));
  e.bichos.galinha = Array.from({ length: 6 }, () => ({ comeu: t0 })); e.bichos.abelha = Array.from({ length: 4 }, () => ({ comeu: t0 }));
  e.despensa = { racao: 40, ovo: 20, mel: 20, farinha: 10, acucar: 10 };
  const recs = { moinho: ['racao', 'farinha', 'acucar'], padaria: ['pao', 'pao_mel', 'biscoito', 'broa_milho'], cafeteria: ['suco_morango', 'suco_laranja', 'cha_mel'] };
  e.especialistas = {};
  for (const [f, receitas] of Object.entries(recs)) { e.fabricas[f] = { fila: [] }; e.especialistas[f] = { pausado: false, receitas: [...receitas], meta: 10 }; }
  return { e, recs };
}
test('6.2.4: no Marco 5 o milho não acaba de madrugada: o Ministro planta o da ração', async () => {
  // Conta do simulador (2 h por dia) no fim do dia 11: 19 bichos, seis fábricas e quase tudo plantado com o que demora mais
  const { t: t0, estado: e } = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./dados/fazenda-dia-11.json', import.meta.url), 'utf8'));
  let fome = 0, n = 0;
  for (let t = t0; t <= t0 + 10 * R.HORA; t += 5 * R.MIN) { R.avancar(e, t); n++; fome += Object.values(e.bichos).flat().filter(b => b.comeu == null).length / 19; }
  assert.ok(fome / n < 0.02, `passaram ${Math.round(fome / n * 100)}% da noite com fome`);
  assert.ok(e.canteiros.filter(c => (c.proxima || c.cultura) === 'milho').length <= e.canteiros.length / 2, 'não vira tudo milho');
});
test('6.2.4: Ministro não deixa faltar ração, não para as fábricas e devolve as receitas no fim', () => {
  const t0 = Date.UTC(2026, 11, 30, 12);
  const noite = dir => {
    const { e, recs } = fazendaM3(t0);
    if (dir) assert.equal(R.acoes.contratarMinistro(e, dir, t0).ok, true);
    let fome = 0, n = 0;
    for (let t = t0; t < t0 + 10 * R.HORA;) { t += 5 * R.MIN; R.avancar(e, t); n++; fome += [...e.bichos.galinha, ...e.bichos.abelha].filter(b => b.comeu == null).length / 10; }
    return { e, recs, fome: fome / n, feitas: e.autoProducoes };
  };
  const sem = noite(null);
  for (const dir of ['lucro', 'equilibrio']) {
    const r = noite(dir);
    assert.ok(r.fome < 0.05, `${dir}: bichos com fome ${(r.fome * 100).toFixed(0)}% do tempo`);
    assert.ok(r.feitas >= sem.feitas, `${dir}: ${r.feitas} receitas contra ${sem.feitas} sem Ministro`);
    assert.deepEqual(r.e.especialistas.padaria.dono, r.recs.padaria);
    // o dono mexe nas dele com o Ministro trabalhando
    assert.equal(R.acoes.configurarEspecialista(r.e, 'padaria', { receitas: ['pao'] }, r.e.ultimo).ok, true);
    R.avancar(r.e, t0 + 25 * R.HORA);
    assert.deepEqual(r.e.especialistas.padaria.receitas, ['pao'], 'fim do contrato: volta o que o dono marcou');
    assert.deepEqual(r.e.especialistas.moinho.receitas, r.recs.moinho);
    assert.equal(r.e.especialistas.moinho.dono, undefined);
  }
});
test('Despenseiro fora por enquanto: não contrata, não vende e quem tinha recebe os 8.000 de volta uma vez só', t => {
  const t0 = Date.UTC(2026, 11, 31, 12), { e } = fazendaM3(t0);
  assert.match(R.acoes.melhorar(e, 'despenseiro').erro, /saiu por enquanto/);
  e.niveis.despenseiro = 1; e.limitesDespensa = { ovo: 20 }; e.despensa.ovo = 100; e.caixaDespensa = 300;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cassino-despenseiro-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const arquivo = path.join(dir, 'cassino.json');
  const temporada = { numero: 3, inicio: t0 - R.DIA, fim: t0 + 20 * R.DIA };
  fs.writeFileSync(arquivo, JSON.stringify({ version: 1, temporada, jogadores: { Ana: { nome: 'Ana', estado: e } } }));
  const fichas = new FichasStore(dir, () => t0); fichas.pegar('Ana', 'Ana');
  const antes = fichas.resumo('Ana').saldo;
  criarCassino({ io: {}, fichas, diretorio: dir, agora: () => t0 });
  assert.equal(fichas.resumo('Ana').saldo - antes, 8000);
  const salvo = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  assert.equal(salvo.temporada.fim, temporada.fim, 'a temporada segue igual');
  const ana = salvo.jogadores.Ana.estado;
  assert.deepEqual([ana.niveis.despenseiro, ana.limitesDespensa, ana.caixaDespensa], [0, undefined, 300], 'o que ele já vendeu ainda sai com o cofre');
  criarCassino({ io: {}, fichas, diretorio: dir, agora: () => t0 });
  assert.equal(fichas.resumo('Ana').saldo - antes, 8000, 'reiniciar não devolve de novo');
});
test('Despenseiro (quando ligado): libera no Marco 3, vende só o que passa do limite e o dinheiro não ocupa o cofre', t => {
  R.LIGADO.despenseiro = true; t.after(() => { R.LIGADO.despenseiro = false; });
  const t0 = Date.UTC(2026, 11, 30, 12);
  const { e } = fazendaM3(t0);
  assert.match(R.acoes.limiteDespensa(e, 'ovo', 40).erro, /Despenseiro/);
  e.marcoMax = 2; assert.match(R.acoes.melhorar(e, 'despenseiro').erro, /Marco 3/); e.marcoMax = 3;
  assert.equal(R.acoes.melhorar(e, 'despenseiro').ok, true);
  assert.equal(R.acoes.limiteDespensa(e, 'ovo', 41).ok, false, 'só os valores da lista');
  assert.equal(R.acoes.limiteDespensa(e, 'constructor', 40).ok, false);
  e.despensa.ovo = 100; e.despensa.mel = 500; e.carga = null;
  const cofre = e.cofre, r = R.acoes.limiteDespensa(e, 'ovo', 40);
  assert.equal(r.vendidos, 60);
  assert.deepEqual([e.despensa.ovo, e.despensa.mel, e.cofre], [40, 500, cofre], 'sem limite não vende, e o cofre fica igual');
  assert.equal(e.caixaDespensa, 60 * R.ITENS.ovo.valor * R.VENDA_DIRETA);
  const antes = e.fichas, col = R.acoes.coletar(e);
  assert.equal(e.fichas - antes, col.valor); assert.equal(e.caixaDespensa, 0);
  // um pedido maior que o limite segura o item até entregar
  e.carga = { caixas: [{ item: 'ovo', qtd: 70, cheia: false }] }; e.despensa.ovo = 100;
  assert.equal(R.acoes.limiteDespensa(e, 'ovo', 20).vendidos, 30);
  // e a ração dos bichos nunca é vendida, mesmo com limite baixo
  e.despensa.racao = 500; R.acoes.limiteDespensa(e, 'racao', 20);
  assert.ok(e.despensa.racao >= R.racaoPorHora(e, e.ultimo) * 4);
  assert.equal(R.acoes.limiteDespensa(e, 'ovo', 0).ok, true); assert.equal(e.limitesDespensa.ovo, undefined);
});
