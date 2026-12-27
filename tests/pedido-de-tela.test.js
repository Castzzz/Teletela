import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { criarPedidoDeTela } = createRequire(import.meta.url)('../electron/pedido-de-tela.cjs');

const fontes = [{ id: 'screen:1:0', name: 'A' }, { id: 'window:2:0', name: 'B' }];
const montar = opcoes => {
  let listou = 0;
  const pede = criarPedidoDeTela({ desktopCapturer: { getSources: async () => { listou++; return fontes; } }, ...opcoes });
  return { listou: () => listou, pede: (audioRequested = false) => new Promise(r => pede({ audioRequested }, r)) };
};

test('Wayland: não lista as telas (abriria a janelinha do sistema duas vezes) e cada pedido tem id próprio', async () => {
  const t = montar({ wayland: true, plataforma: 'linux' });
  const [a, b] = [await t.pede(), await t.pede()];
  assert.equal(t.listou(), 0);
  assert.match(a.video.id, /^screen:\d+:0$/);
  assert.notEqual(a.video.id, b.video.id);
});

test('Windows e X11: vale a tela escolhida no app, e o som do PC só no Windows', async () => {
  const w = montar({ wayland: false, plataforma: 'win32', pegarEscolhida: () => 'window:2:0' });
  assert.deepEqual(await w.pede(true), { video: fontes[1], audio: 'loopback' });
  const x = montar({ wayland: false, plataforma: 'linux' });
  assert.deepEqual(await x.pede(true), { video: fontes[0] });
});
