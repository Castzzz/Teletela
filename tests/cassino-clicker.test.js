import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCassino } from '../server/jogos/cassino.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import * as R from '../public/cassino-regras.js';
import * as K from '../public/cassino-clicker.js';

const T0 = Date.UTC(2027, 0, 3, 6);
const perto = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

function montar({ teste = false } = {}) {
  let relogio = T0 + 3600e3;
  const agora = () => relogio;
  const fichas = new FichasStore('', agora);
  const cassino = criarCassino({ io: {}, fichas, diretorio: '', agora, teste, perfilDe: () => null });
  function conectar(nome) {
    const ouvintes = {};
    const socket = { id: nome, on(ev, fn) { ouvintes[ev] = fn; }, emit() {} };
    cassino.conectar(socket, { name: nome, accessId: nome, accountId: nome });
    const pedir = (acao, extra = {}) => { let r; ouvintes.cassino({ acao, ...extra }, x => { r = x; }); return r; };
    return { pedir, get saldo() { return fichas.resumo(nome).saldo; } };
  }
  return { conectar, passar: ms => { relogio += ms; }, get agora() { return relogio; } };
}

test('estado novo: clicker com 1 caça-níquel, que aparece no salão, e o cofre recebe o repasse', () => {
  const e = R.novoEstado(T0);
  assert.equal(e.clicker.maq.caca, 1);
  assert.equal(e.clicker.fat, 0);
  assert.equal(e.maquinas.caca, 1, 'o caça-níquel do clicker aparece no salão');
  assert.ok(e.layout.caca.length === 1);
  perto(R.taxaBase(e), K.repasseHora(0.1));
  // 1 h sem ninguém: fatura 0,1 F$/s × 3600 s; o cofre recebe o repasse (×2 da inauguração)
  R.avancar(e, T0 + 3600e3);
  perto(e.clicker.fat, 360);
  perto(e.cofre, R.taxaHora(e, T0) * 1, 1e-6);
});

test('compra: preço sobe 15% por unidade, lote de 10 é a soma, "max" gasta o que dá e marco dobra a máquina', () => {
  const c = K.novoClicker(T0);
  assert.equal(K.custoMaq(c, 'caca'), 15 * 1.15);
  const dez = Array.from({ length: 10 }, (_, i) => 15 * 1.15 ** (1 + i)).reduce((a, b) => a + b);
  perto(K.custoMaq(c, 'caca', 10), dez);
  c.fat = dez;
  const r = K.acoesClicker.comprar(c, 'caca', 10, {});
  assert.ok(r.ok);
  assert.equal(c.maq.caca, 11);
  assert.ok(c.fat < 1e-9);
  assert.equal(K.acoesClicker.comprar(c, 'caca', 1, {}).erro, 'F$ insuficiente.');
  assert.equal(K.acoesClicker.comprar(c, 'caca', 'max', {}).erro, 'F$ insuficiente.');
  c.fat = 1e6;
  const m = K.acoesClicker.comprar(c, 'caca', 'max', {});
  assert.ok(m.ok && m.qtd > 1);
  assert.ok(c.fat < K.custoMaq(c, 'caca'), 'depois do máx não dá pra comprar mais uma');
  // marco de 25: dobra
  const d = K.novoClicker(T0);
  d.maq.caca = 24;
  const antes = K.fpsMaquina(d, 'caca', {}) / 24;
  d.maq.caca = 25;
  perto(K.fpsMaquina(d, 'caca', {}) / 25, antes * 2 * (1 + K.CONQ_BONUS * 0)); // sem conquista ainda
  assert.equal(K.acoesClicker.comprar(d, 'nada', 1, {}).erro, '?');
});

test('sem gerente a máquina para 2 h depois da visita; com gerente segue rendendo', () => {
  const c = K.novoClicker(T0);
  c.maq.caca = 10; c.maq.roleta = 10;
  const ctx = {};
  const fpsC = K.fpsMaquina(c, 'caca', ctx), fpsR = K.fpsMaquina(c, 'roleta', ctx);
  c.ger.roleta = true;
  K.avancarClicker(c, T0 + 10 * 3600e3, ctx, T0);
  perto(c.fat, fpsC * 2 * 3600 + fpsR * 10 * 3600);
});

test('baleia: ×7 só dentro dos 77 s, mesmo quando o avanço passa do fim', () => {
  const c = K.novoClicker(T0);
  c.maq.caca = 10;
  const f = K.fpsBase(c, {});
  c.buff = { tipo: 'baleia', mult: 7, ate: T0 + 77e3 };
  K.avancarClicker(c, T0 + 100e3, {}, T0);
  perto(c.fat, f * (77 * 7 + 23));
  assert.equal(c.buff, null, 'acabou, sai');
});

test('cliques: até 12 por segundo desde o último lote (no máx. 3 s), jackpot ×77 e melhorias da alavanca', () => {
  const c = K.novoClicker(T0);
  c.ultLote = T0;
  let r = K.acoesClicker.cliques(c, 100, {}, T0 + 1000);
  assert.equal(r.aceitos, 12);
  r = K.acoesClicker.cliques(c, 100, {}, T0 + 60e3);
  assert.equal(r.aceitos, 36, 'janela de 3 s');
  r = K.acoesClicker.cliques(c, 5, {}, T0 + 60e3);
  assert.equal(r.ok, false, 'no mesmo instante, nada');
  assert.equal(c.stats.cliques, 48);
  perto(c.fat, 48);
  c.mel.dedo1 = true; c.mel.dedo3 = true;
  c.maq.caca = 100;
  const v = K.valorClique(c, {}, T0);
  perto(v, 2 + 0.01 * K.fpsBase(c, {}));
  c.buff = { tipo: 'jackpot', mult: 77, ate: T0 + 13e3 };
  perto(K.valorClique(c, {}, T0 + 1000), v * 77);
  perto(K.valorClique(c, {}, T0 + 13e3), v);
});

test('eventos: sorteio fixo pela semente, pega uma vez só, dentro do tempo; fiscal leva no máx. 1 h', () => {
  const c = K.novoClicker(T0);
  c.maq.caca = 50;
  // acha um evento de cada tipo
  const achados = {};
  for (let s = Math.floor(T0 / K.EVENTO.intervalo); Object.keys(achados).length < 4; s++) {
    const ev = K.sorteioEvento(c, s);
    if (ev && !achados[ev.tipo]) achados[ev.tipo] = ev;
  }
  assert.deepEqual(K.sorteioEvento(c, achados.baleia.id), achados.baleia, 'mesmo resultado no app e no servidor');
  assert.equal(K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.ate + 10e3).ok, false, 'já foi');
  const r = K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.de + 1000);
  assert.ok(r.ok && c.buff.tipo === 'baleia' && c.buff.mult === 7);
  assert.equal(K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.de + 2000).ok, false, 'uma vez só');
  assert.ok(K.eventosEm(c, achados.baleia.de + 1000).every(ev => ev.id !== achados.baleia.id));
  // fiscal: leva 5% do saldo, no máximo 1 h de produção; ou dá um jeitinho e paga 30 min
  const fis = achados.fiscal;
  c.fat = 1e12;
  const fps = K.fpsBase(c, {});
  const antes = c.fat;
  const rf = K.acoesClicker.evento(c, fis.id, {}, fis.de);
  if (rf.jeitinho) perto(c.fat - antes, fps * 1800);
  else perto(antes - c.fat, Math.min(antes * 0.05, fps * 3600));
  // chuva: 15 min de produção, no máximo 15% do saldo
  const ch = achados.chuva;
  c.fat = 100;
  const rc = K.acoesClicker.evento(c, ch.id, {}, ch.de);
  perto(rc.valor, 13 + Math.min(fps * 900, 100 * 0.15));
});

test('melhorias: liberam com N máquinas, dobram a máquina e não compram duas vezes', () => {
  const c = K.novoClicker(T0);
  c.fat = 1e6;
  assert.equal(K.acoesClicker.melhoria(c, 'roleta1').erro, 'Ainda não liberou.');
  c.maq.roleta = 1;
  K.conferirConquistas(c);
  const f = K.fpsMaquina(c, 'roleta', {});
  assert.ok(K.acoesClicker.melhoria(c, 'roleta1').ok);
  perto(K.fpsMaquina(c, 'roleta', {}), f * 2);
  assert.equal(K.acoesClicker.melhoria(c, 'roleta1').erro, 'Já comprada.');
  assert.equal(K.acoesClicker.gerente(c, 'lua').erro, 'Compre a máquina primeiro.');
  assert.equal(Object.keys(K.MELHORIAS).filter(k => K.MELHORIAS[k].tipo === 'maq').length, 72);
});

test('repasse: coins/h crescem devagar com o F$/s; fama +1% por nível; Segurança e fama mexem no F$', () => {
  assert.equal(K.repasseHora(0), 0);
  const r6 = K.repasseHora(1e6), r9 = K.repasseHora(1e9);
  assert.ok(r9 > r6 && r9 < r6 * 4, 'mil vezes mais F$ não chega a 4× as coins');
  perto(K.repasseHora(1e6, 10), r6 * 1.10);
  const e = R.novoEstado(T0);
  e.clicker.maq.caca = 10;
  const sem = K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e));
  e.funcionarios.gg = true;
  perto(K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e)), sem * 1.5);
  e.fama = { caca: 10e3 };
  perto(K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e)), sem * 1.5 * 1.25);
  perto(R.taxaBase(e), K.repasseHora(K.fpsBase(e.clicker, R.ctxClicker(e)), 1));
});

test('salão mostra as máquinas do clicker até o máximo de cada tipo e o que cabe nos lugares', () => {
  const e = R.novoEstado(T0);
  e.clicker.maq.caca = 40; e.clicker.maq.roleta = 3; e.clicker.maq.poker = 5;
  R.sincronizarSalao(e);
  assert.equal(R.usados(e), R.lugares(e), 'salão de 6 lugares cheio');
  assert.ok(e.maquinas.roleta >= 1 && e.maquinas.poker >= 1 && e.maquinas.caca >= 1, 'um pouco de cada');
  e.niveis.salao = 5;
  R.sincronizarSalao(e);
  assert.deepEqual(e.maquinas, { caca: 12, roleta: 3, vinte: 0, poker: 2 });
  for (const [id, n] of Object.entries(e.maquinas)) assert.equal((e.layout[id] || []).length, n, id);
});

test('com clicker, máquina em coins é recusada e a alavanca antiga vira clique em F$', () => {
  const e = R.novoEstado(T0);
  e.fichas = 1e6;
  assert.match(R.acoes.comprarMaquina(e, 'caca').erro, /F\$/);
  assert.match(R.acoes.venderMaquina(e, 'caca').erro, /clicker/);
  const r = R.acoes.clicar(e, T0 + 1000);
  assert.ok(r.ok);
  assert.equal(e.fichas, 1e6, 'não dá coin');
  assert.ok(e.clicker.fat >= 1);
});

test('estrelas: lado do cassino pede os 12 andares e o faturamento dá ★ extras; temporada nova zera o clicker', () => {
  const e = R.novoEstado(T0);
  e.niveis.salao = R.MELHORIAS.salao.valores.length - 1;
  e.niveis.cofre = R.MELHORIAS.cofre.valores.length - 1;
  e.niveis.bar = R.MELHORIAS.bar.valores.length - 1;
  for (const id of Object.keys(R.FUNCIONARIOS)) e.funcionarios[id] = true;
  assert.equal(R.faltamPorLado(e).cassino, 11);
  for (const id of K.IDS) e.clicker.maq[id] = 1;
  assert.equal(R.faltamPorLado(e).cassino, 0);
  const base = R.estrelasGanhas(e);
  e.clicker.total = 2e12;
  assert.equal(R.estrelasGanhas(e), base + 2);
  const { estado } = R.fimTemporada(e, T0 + 30 * 86400e3);
  assert.equal(estado.clicker.total, 0);
  assert.equal(estado.clicker.maq.lua, 0);
});

test('servidor: ação clicker valida a entrada, não mexe na carteira e o F$ vem com o estado', () => {
  const s = montar();
  const a = s.conectar('Ana');
  const saldo = a.saldo;
  assert.ok(a.pedir('clicker', { op: 'comprar', id: 'constructor', qtd: 1 }).erro);
  assert.ok(a.pedir('clicker', { op: 'comprar', id: 'caca', qtd: 7 }).erro);
  assert.ok(a.pedir('clicker', { op: 'cliques', n: 1e9 }).erro);
  assert.ok(a.pedir('clicker', { op: 'hack' }).erro);
  s.passar(3000);
  const r = a.pedir('clicker', { op: 'cliques', n: 30 }).resultado;
  assert.equal(r.aceitos, 30);
  s.passar(1000);
  const comprou = a.pedir('clicker', { op: 'comprar', id: 'caca', qtd: 1 });
  assert.ok(!comprou.erro && comprou.resultado.qtd === 1, comprou.erro);
  const v = a.pedir('ver');
  assert.equal(v.estado.clicker.maq.caca, 2);
  assert.equal(a.saldo, saldo, 'o clicker nunca mexe na carteira');
  // o tempo passa: F$ entra e o cofre recebe o repasse
  s.passar(3600e3);
  const w = a.pedir('ver');
  assert.ok(w.estado.clicker.fat > 500);
  assert.ok(w.estado.cofre > 0);
});

test('servidor de teste: pular o tempo também fatura no clicker', () => {
  const s = montar({ teste: true });
  const a = s.conectar('Bia');
  const antes = a.pedir('ver').estado.clicker.fat;
  const r = a.pedir('pular', { ms: R.HORA });
  assert.ok(!r.erro, JSON.stringify(r).slice(0, 200));
  const depois = a.pedir('ver').estado.clicker.fat;
  assert.ok(depois > antes + 300, `${antes} → ${depois}`);
});
