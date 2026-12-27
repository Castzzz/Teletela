import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import * as P from '../public/controle-protocolo.js';
import { createControleRemoto as criarServidor } from '../server/controle-remoto.js';
const { createControleRemoto, alvoDaFonte, alvoLinux, enquadrar } = createRequire(import.meta.url)('../electron/controle-remoto.cjs');

test('protocolo: teclas viram scancode e a tecla Windows fica de fora', () => {
  assert.deepEqual([...P.pacoteTecla('KeyW', true)], [2, 0x11, 1]);
  assert.deepEqual([...P.pacoteTecla('ArrowUp', false)], [2, 0x48, 2]);
  assert.deepEqual([...P.pacoteTecla('F12', true)], [2, 0x58, 1]);
  assert.deepEqual([...P.pacoteTecla('Numpad0', true)], [2, 0x52, 1]);
  assert.deepEqual([...P.pacoteTecla('Space', true)], [2, 0x39, 1]);
  assert.equal(P.pacoteTecla('MetaLeft', true), null);
  const codigos = Object.values(P.SCANCODES);
  assert.equal(new Set(codigos).size, codigos.length, 'dois nomes na mesma tecla');
});

test('protocolo: controle no formato do Xbox, com Y pra cima e ordem conferida', () => {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  buttons[0] = { pressed: true, value: 1 }; buttons[7] = { pressed: true, value: 0.5 }; buttons[12] = { pressed: true, value: 1 };
  const p = P.pacotePad({ buttons, axes: [1, -1, 0, 0.5] }, 65535), d = new DataView(p.buffer);
  assert.equal(d.getUint16(1, true), 0x1000 | 0x0001);
  assert.equal(p[4], 128);
  assert.deepEqual([5, 7, 9, 11].map(i => d.getInt16(i, true)), [32767, 32767, 0, -16383]);
  assert.equal(P.seqDe(p), 65535);
  assert.ok(P.maisNovo(5, null) && P.maisNovo(6, 5) && P.maisNovo(3, 65535));
  assert.ok(!P.maisNovo(5, 5) && !P.maisNovo(4, 5) && !P.maisNovo(65535, 3));
});

test('protocolo: sem teclado liberado, só o controle passa; pacote torto nunca passa', () => {
  const tecla = P.pacoteTecla('KeyA', true), pad = P.pacotePad(null, 1);
  assert.ok(P.pacoteValido(pad) && !P.pacoteValido(tecla) && P.pacoteValido(tecla, { teclado: true }));
  for (const p of [P.pacoteMouse(0, 0), P.pacoteMouseRel(1, 1), P.pacoteBotao(0, true), P.pacoteRoda(1, 0)]) assert.ok(!P.pacoteValido(p) && P.pacoteValido(p, { teclado: true }));
  for (const ruim of [new Uint8Array(), new Uint8Array([9]), new Uint8Array([2, 1]), new Uint8Array(200), 'oi', null]) assert.ok(!P.pacoteValido(ruim, { teclado: true }));
  const meio = P.pontoNaImagem(500, 500, { left: 0, top: 0, width: 1000, height: 1000 }, 1920, 1080);
  assert.ok(Math.abs(meio.x - .5) < 1e-9 && Math.abs(meio.y - .5) < 1e-9 && meio.dentro);
  assert.equal(P.pontoNaImagem(500, 10, { left: 0, top: 0, width: 1000, height: 1000 }, 1920, 1080).dentro, false);
});

function sala(extra) {
  const pessoas = new Map(), recados = [];
  const io = { sockets: { sockets: pessoas }, to: id => ({ emit: (_e, m) => recados.push([id, m]) }) };
  const bloqueados = new Set();
  const servidor = criarServidor({ io, permits: (_h, _k, v) => !bloqueados.has(v.id), live: h => h.isSharing, limit: () => false, ...extra });
  const entrar = (id, extra = {}) => {
    const s = new EventEmitter();
    s.data = { user: { id, name: id.toUpperCase(), accessId: id, channelId: 'geral', ...extra } };
    pessoas.set(id, s);
    servidor.setup(s, s.data.user, fn => fn);
    return dados => { let r; s.emit('controle-remoto', dados, x => { r = x; }); return r; };
  };
  return { servidor, entrar, recados, pessoas, bloqueados, ultimos: () => recados.splice(0) };
}

test('servidor: pedido, resposta e sinal só entre os dois', () => {
  const s = sala(), dono = s.entrar('dono', { isSharing: true }), joga = s.entrar('joga'), outro = s.entrar('outro');
  assert.equal(joga({ acao: 'sinal', dados: {} }).success, false);
  assert.ok(joga({ acao: 'pedir', ownerId: 'dono', kind: 'screen', teclado: true }).success);
  assert.deepEqual(s.ultimos(), [['dono', { acao: 'pedido', de: 'joga', nome: 'JOGA', kind: 'screen', teclado: true, ativos: 0, max: 4 }]]);
  assert.match(outro({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }).error, /respondendo/);
  assert.equal(joga({ acao: 'sinal', dados: {} }).success, false, 'antes do sim não passa nada');
  assert.equal(joga({ acao: 'responder', aceitar: true, teclado: true }).success, false, 'quem pede não se autoriza');
  assert.equal(outro({ acao: 'responder', aceitar: true }).success, false);
  assert.ok(dono({ acao: 'responder', aceitar: true, teclado: true, controle: true }).teclado);
  assert.deepEqual(s.ultimos(), [['joga', { acao: 'aceito', teclado: true, controle: true }]]);
  dono({ acao: 'sinal', dados: { a: 1 } }); joga({ acao: 'sinal', dados: { b: 2 } });
  assert.deepEqual(s.ultimos().map(([id]) => id), ['joga', 'dono']);
  assert.equal(outro({ acao: 'sinal', dados: {} }).success, false);
  assert.equal(joga({ acao: 'sinal', dados: { x: 'a'.repeat(70000) } }).success, false);
  assert.ok(joga({ acao: 'parar' }).success);
  assert.deepEqual(s.ultimos(), [['dono', { acao: 'fim', motivo: 'parou', de: 'joga' }]]);
  assert.equal(s.servidor.sessoes.size, 0);
});

test('servidor: multiplayer até 4 jogadores simultâneos, só 1 teclado e sinalização isolada', () => {
  const s = sala(), dono = s.entrar('dono', { isSharing: true });
  const js = ['p1', 'p2', 'p3', 'p4', 'p5'].map(id => s.entrar(id));
  // p1 entra com teclado
  assert.ok(js[0]({ acao: 'pedir', ownerId: 'dono', kind: 'screen', teclado: true }).success);
  assert.equal(dono({ acao: 'responder', de: 'p1', aceitar: true, teclado: true, controle: true }).teclado, true);
  // p2 pede teclado mas só ganha controle (limite de 1 teclado por host)
  assert.ok(js[1]({ acao: 'pedir', ownerId: 'dono', kind: 'screen', teclado: true }).success);
  assert.equal(dono({ acao: 'responder', de: 'p2', aceitar: true, teclado: true, controle: true }).teclado, false);
  // p3 e p4 entram com controle
  assert.ok(js[2]({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }).success);
  assert.ok(dono({ acao: 'responder', de: 'p3', aceitar: true, controle: true }).success);
  assert.ok(js[3]({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }).success);
  assert.ok(dono({ acao: 'responder', de: 'p4', aceitar: true, controle: true }).success);
  // 5o jogador é recusado (máximo 4)
  assert.match(js[4]({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }).error, /já está passando/);
  assert.equal(s.servidor.sessoes.size, 4);
  s.ultimos();
  // Sinalização direcionada chega só no jogador certo
  assert.ok(dono({ acao: 'sinal', para: 'p2', dados: { ok: 2 } }).success);
  assert.deepEqual(s.ultimos(), [['p2', { acao: 'sinal', dados: { ok: 2 } }]]);
  // Parar 1 jogador mantém os outros 3
  assert.ok(dono({ acao: 'parar', para: 'p2' }).success);
  assert.equal(s.servidor.sessoes.size, 3);
  // Parar sem alvo encerra todos os restantes
  assert.ok(dono({ acao: 'parar' }).success);
  assert.equal(s.servidor.sessoes.size, 0);
});

test('servidor: nunca libera teclado que não foi pedido e encerra quando algo muda', () => {
  const s = sala(), dono = s.entrar('dono', { isSharing: true }), joga = s.entrar('joga');
  const comecar = () => { joga({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }); return dono({ acao: 'responder', aceitar: true, teclado: true }); };
  assert.equal(comecar().teclado, false);
  const caiu = mudar => { mudar(); s.ultimos(); s.servidor.conferir(); assert.equal(s.servidor.sessoes.size, 0); assert.equal(s.ultimos().length, 2); };
  caiu(() => { s.pessoas.get('dono').data.user.isSharing = false; });
  assert.equal(joga({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }).error, 'A transmissão já terminou.');
  s.pessoas.get('dono').data.user.isSharing = true; comecar();
  caiu(() => { s.pessoas.get('joga').data.user.channelId = 'outro'; });
  s.pessoas.get('joga').data.user.channelId = 'geral'; comecar();
  caiu(() => s.bloqueados.add('joga'));
  s.bloqueados.clear(); comecar(); s.ultimos();
  s.servidor.sair(s.pessoas.get('dono').data.user);
  assert.deepEqual(s.ultimos().map(([id, d]) => [id, d.acao]).sort(), [['dono', 'fim'], ['joga', 'fim']], 'quem saiu da call também solta o PC');
  assert.equal(joga({ acao: 'pedir', ownerId: 'dono', kind: 'camera' }).success, false);
  assert.equal(joga({ acao: 'pedir', ownerId: 'joga', kind: 'screen' }).success, false);
});

test('servidor: senha do plano B é da partida, vence e só sai depois do sim', () => {
  const s = sala({ segredo: 'abc', porta: 50000, agora: () => 1_000_000 }), dono = s.entrar('dono', { isSharing: true }), joga = s.entrar('joga');
  const partida = () => { joga({ acao: 'pedir', ownerId: 'dono', kind: 'screen' }); assert.ok(!JSON.stringify(s.ultimos()).includes('senha')); return dono({ acao: 'responder', aceitar: true }).repasse; };
  const um = partida();
  assert.match(um.usuario, /^1300:[a-f0-9]{32}$/);
  assert.equal(um.senha, createHmac('sha256', 'abc').update('repasse|' + um.usuario).digest('base64'), 'mesma conta do sfu/repasse.go');
  assert.deepEqual(s.ultimos()[0][1].repasse, um, 'os dois recebem a mesma');
  joga({ acao: 'parar' });
  assert.notEqual(partida().usuario, um.usuario);
});

const AJUDANTE = `
  const args = process.argv.slice(1); const diz = t => process.stdout.write(t + '\\r\\n');
  if (args.includes('--checar')) { diz('vigem 1'); process.exit(0); }
  diz('vigem 1'); diz('ready'); diz('args ' + args.join(','));
  process.stdin.on('data', d => { diz('vibra ' + d.length + ' ' + d[2]); if (d[2] === 7) process.exit(0); });
  process.stdin.on('end', () => process.exit(0));`;
function ponte(extra = {}) {
  const atalhos = new Map(), avisos = [];
  const controle = createControleRemoto({
    ipcMain: { handle() {}, on() {} }, shell: {}, confiavel: () => true, plataforma: 'win32', exe: process.execPath, comando: [process.execPath, '-e', AJUDANTE, '--'],
    screen: { getAllDisplays: () => [{ id: 7, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }] },
    desktopCapturer: { getSources: async () => [{ id: 'screen:0:0', display_id: '7' }] },
    globalShortcut: { register: (a, f) => { atalhos.set(a, f); return true; }, unregister: a => atalhos.delete(a), isRegistered: a => atalhos.has(a) }, ...extra
  });
  return { controle, atalhos, avisos, sender: { isDestroyed: () => false, send: (_c, d) => avisos.push(d) } };
}
const espera = async f => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 20)); } throw new Error('não aconteceu'); };

test('app: liga o ajudante, só aceita comando de quem ligou e o atalho toma de volta', async () => {
  const p = ponte();
  assert.deepEqual(await p.controle.checar(), { suportado: true, driver: true });
  assert.equal((await p.controle.iniciar(p.sender, { sourceId: 'screen:9:0', teclado: true })).ok, false, 'tela desconhecida');
  const r = await p.controle.iniciar(p.sender, { sourceId: 'screen:0:0', teclado: true });
  assert.ok(r.ok && r.controle);
  p.controle.dados({}, new Uint8Array([7]));
  p.controle.dados(p.sender, new Uint8Array(65));
  p.controle.dados(p.sender, new Uint8Array([8]));
  await espera(() => p.avisos.some(a => a.tipo === 'vibra'));
  assert.deepEqual(p.avisos.find(a => a.tipo === 'vibra'), { tipo: 'vibra', forte: 3, fraco: 8 });
  p.atalhos.clear(); p.controle.atalho();
  assert.equal(p.atalhos.size, 1, 'volta depois que os outros atalhos são trocados');
  p.atalhos.get('Control+Alt+F12')();
  assert.deepEqual(p.avisos.at(-1), { tipo: 'tomar' });
  assert.equal(p.atalhos.size, 0);
  assert.equal((await ponte({ plataforma: 'darwin' }).controle.iniciar(p.sender, {})).ok, false);
});

test('app: Linux usa Ctrl+Shift+F12, aceita Wayland sem sourceId e suporta múltiplos slots', async () => {
  const p = ponte({ plataforma: 'linux' });
  const r1 = await p.controle.iniciar(p.sender, { sourceId: '', teclado: true, slot: 'p1' });
  const r2 = await p.controle.iniciar(p.sender, { sourceId: '', teclado: false, slot: 'p2' });
  assert.ok(r1.ok && r1.controle && r2.ok && r2.controle);
  assert.equal(p.controle.slots.size, 2);
  assert.ok(p.atalhos.has('Control+Shift+F12'), 'Linux não pode usar Ctrl+Alt+F12 (troca TTY)');
  p.controle.dados(p.sender, new Uint8Array([8]), 'p2');
  await espera(() => p.avisos.some(a => a.tipo === 'vibra' && a.slot === 'p2'));
  p.controle.parar('p1');
  assert.equal(p.controle.slots.size, 1);
  p.atalhos.get('Control+Shift+F12')();
  assert.equal(p.controle.slots.size, 0);
});

test('app: parar enquanto procura a tela não deixa o ajudante ligar depois', async () => {
  let achar; const p = ponte({ desktopCapturer: { getSources: () => new Promise(r => { achar = () => r([{ id: 'screen:0:0', display_id: '7' }]); }) } });
  const ligando = p.controle.iniciar(p.sender, { sourceId: 'screen:0:0', teclado: true });
  p.controle.parar(); achar();
  assert.deepEqual(await ligando, { ok: false, erro: 'O controle foi cancelado.' });
  assert.equal(p.atalhos.size, 0);
});

test('app: só aceita janela ou tela no formato do seletor', () => {
  const telas = new Map([['screen:1:0', { x: -1920, y: 0, width: 1920, height: 1080 }]]);
  assert.deepEqual(alvoDaFonte('window:12345:0', telas), ['--janela', '12345']);
  assert.deepEqual(alvoDaFonte('screen:1:0', telas), ['--tela', '-1920', '0', '1920', '1080']);
  for (const ruim of ['screen:2:0', 'window:1 --tela:0', '', null, 'window:abc:0']) assert.equal(alvoDaFonte(ruim, telas), null);
  assert.deepEqual([...enquadrar(new Uint8Array([2, 17, 1]))], [3, 0, 2, 17, 1]);
});

const DOIS = [{ id: 1, label: 'DP-1', bounds: { x: 0, y: 0, width: 1920, height: 1080 } }, { id: 2, label: 'HDMI-A-1', bounds: { x: 1920, y: 0, width: 2560, height: 1440 } }];
// O ajudante de mentira conta os argumentos que recebeu no "vibra": aqui interessa o texto inteiro.
const linux = (extra = {}) => ponte({ plataforma: 'linux', wayland: true, screen: { getAllDisplays: () => DOIS }, ...extra });

test('app no Linux: mouse sabe o monitor certo, e janela não leva teclado e mouse', async () => {
  assert.deepEqual(alvoLinux(DOIS[1].bounds, DOIS.map(t => t.bounds)), ['--tela', '1920', '0', '2560', '1440', '--mesa', '0', '0', '4480', '1440']);
  const p = linux();
  assert.deepEqual((await p.controle.checar()).telas, [{ id: '1', nome: 'DP-1 (1920×1080)' }, { id: '2', nome: 'HDMI-A-1 (2560×1440)' }]);
  for (const opcoes of [{ sourceId: 'window:42:0' }, { sourceId: null }, { sourceId: null, tela: '9' }]) {
    assert.equal((await p.controle.iniciar(p.sender, { ...opcoes, teclado: true })).ok, false, JSON.stringify(opcoes));
    assert.equal(p.controle.slots.size, 0, 'não deixa vaga presa');
  }
  assert.ok((await p.controle.iniciar(p.sender, { sourceId: 'window:42:0', slot: 'so-controle' })).ok, 'só controle pode em janela');
  assert.ok((await p.controle.iniciar(p.sender, { teclado: true, tela: '2' })).ok);
  assert.equal(p.controle.tomar(), true);
  assert.deepEqual([p.controle.slots.size, p.avisos.at(-1).tipo, p.controle.tomar()], [0, 'tomar', false]);
});

test('app: tirar um jogador não cancela outro que ainda está ligando', async () => {
  let achar; const p = ponte({ desktopCapturer: { getSources: () => new Promise(r => { achar = () => r([{ id: 'screen:0:0', display_id: '7' }]); }) } });
  assert.ok((await p.controle.iniciar(p.sender, { slot: 'p1' })).ok);
  const ligando = p.controle.iniciar(p.sender, { sourceId: 'screen:0:0', teclado: true, slot: 'p2' });
  p.controle.parar('p1'); achar();
  assert.ok((await ligando).ok);
  p.controle.parar();
});
