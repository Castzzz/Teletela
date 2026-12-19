// Gravação de reunião: estado da call, quem falou quando e conversa com o SFU (falso).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarGravacoes, textoDaGravacao, nomeDoZip } from '../server/gravacao.js';

// SFU de mentira: responde como o de verdade e deixa o teste controlar atrasos e perdas.
async function sfuFalso({ atrasoIniciar = 0, zip = 'PK-zip-falso', incompleta = '', maxPedido = Infinity } = {}) {
  const pedidos = [], existem = new Set();
  const server = http.createServer((req, res) => {
    let corpo = '';
    req.on('data', d => { corpo += d; });
    req.on('end', async () => {
      // Igual ao SFU: pedido grande demais é recusado sem mexer na gravação.
      if (corpo.length > maxPedido) { res.statusCode = 400; return res.end('pedido inválido'); }
      const pedido = JSON.parse(corpo);
      pedidos.push({ ...pedido, auth: req.headers.authorization });
      if (pedido.acao === 'manter') {
        for (const id of [...existem]) if (!pedido.ids.includes(id)) existem.delete(id);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ ativas: pedido.ids.filter(id => existem.has(id)) }));
      }
      if (pedido.acao === 'iniciar') { await new Promise(r => setTimeout(r, atrasoIniciar)); existem.add(pedido.id); }
      if (pedido.acao === 'parar') {
        existem.delete(pedido.id);
        const dados = Buffer.from(zip);
        res.setHeader('Content-Length', dados.length);
        if (incompleta) res.setHeader('X-Gravacao-Incompleta', encodeURIComponent(incompleta));
        return res.end(dados);
      }
      res.statusCode = 204; res.end();
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { pedidos, existem, url: `http://127.0.0.1:${server.address().port}`, fechar: () => server.close() };
}

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-gravacao-teste-'));
const espera = ms => new Promise(r => setTimeout(r, ms));
const canalDeTexto = { id: 'atas', name: 'atas' };

function montar(sfu, extra = {}) {
  const avisos = [], publicados = [];
  const g = criarGravacoes({ secret: 'segredo', sfuUrl: sfu.url, pastaTemp: pasta(), log: { error() {} },
    avisar: (canal, ev) => avisos.push(ev),
    publicar: (rec, arquivo, info) => { publicados.push({ rec, conteudo: fs.readFileSync(arquivo.caminho, 'utf8'), arquivo, info }); return 'salva'; },
    ...extra });
  return { g, avisos, publicados };
}

test('quem falou quando junta pausas curtas e ignora estalos', () => {
  const inicio = Date.UTC(2026, 11, 14, 23, 30); // 20h30 em Brasília
  const rec = { inicio, canalNome: 'Reunião', porNome: 'Ana', pessoas: new Map([
    ['a', { nome: 'Ana', presencas: [], dentroDesde: inicio, falando: null, falas: [[inicio + 1000, inicio + 4000], [inicio + 5000, inicio + 9000]] }],
    ['b', { nome: 'Bia', presencas: [[inicio + 60000, inicio + 120000]], dentroDesde: null, falando: null, falas: [[inicio + 70000, inicio + 70300], [inicio + 80000, inicio + 95000]] }]
  ]) };
  const texto = textoDaGravacao(rec, inicio + 3600000, 'Parada por Ana.');
  assert.match(texto, /Quando: 14\/12\/2026, 20:30 até 14\/12\/2026, 21:30 \(1h00\)/);
  assert.match(texto, /- Ana: 00:00:00–01:00:00/);
  assert.match(texto, /- Bia: 00:01:00–00:02:00/);
  assert.match(texto, /00:00:01 {2}Ana \(8 s\)\n00:01:20 {2}Bia \(15 s\)/);
  assert.doesNotMatch(texto, /00:01:10/);
  assert.equal(nomeDoZip(rec), 'reuniao-2026-12-14-20h30.zip');
});

test('inicia, acompanha quem entra e fala, e entrega o zip ao parar', async () => {
  const sfu = await sfuFalso();
  const { g, avisos, publicados } = montar(sfu);
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { accessId: 'ana', name: 'Ana', isSpeaking: true }]]) };
  await g.iniciar({ channel, textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  await assert.rejects(g.iniciar({ channel, textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} }), /já está sendo gravada/);
  assert.equal(g.estado('geral').by, 'Ana');
  assert.equal(g.estado('geral').textChannelId, 'atas');
  assert.equal(g.estado('outro'), null);

  channel.users.set('s2', { accessId: 'bia', name: 'Bia' });
  g.entrou('geral', 's2', { accessId: 'bia', name: 'Bia' });
  g.falando('geral', 's2', true);
  await espera(800);
  g.falando('geral', 's2', false);
  g.falando('geral', 's1', false); // Ana já falava quando começou: conta desde o início
  channel.users.delete('s1');
  g.saiu('geral', 's1', 1);
  assert.ok(g.estado('geral'), 'ainda tem gente: continua gravando');
  channel.users.delete('s2');
  g.saiu('geral', 's2', 0); // todo mundo saiu: para sozinha
  await espera(150);

  assert.equal(g.estado('geral'), null);
  const acoes = sfu.pedidos.map(p => p.acao).filter(a => a !== 'manter');
  assert.deepEqual(acoes, ['iniciar', 'pessoas', 'parar']);
  assert.ok(sfu.pedidos.every(p => p.auth === 'Bearer segredo'));
  const [iniciar, pessoas, parar] = acoes.map(a => sfu.pedidos.find(p => p.acao === a));
  assert.deepEqual(iniciar.pessoas, { s1: { chave: 'ana', nome: 'Ana' } });
  assert.deepEqual(pessoas.pessoas, { s2: { chave: 'bia', nome: 'Bia' } });
  assert.match(parar.extras['quem-falou.txt'], /Bia \(1 s\)/);
  assert.match(parar.extras['quem-falou.txt'], /00:00:00 {2}Ana/);
  assert.match(parar.extras['quem-falou.txt'], /todo mundo saiu/);
  assert.deepEqual(avisos.map(a => a.estado), ['gravando', 'salvando', 'salva']);
  assert.equal(publicados[0].conteudo, 'PK-zip-falso');
  assert.equal(publicados[0].arquivo.tamanho, 12);
  assert.equal(publicados[0].rec.textChannel, canalDeTexto);
  assert.ok(!fs.existsSync(publicados[0].arquivo.caminho), 'o arquivo temporário não pode ficar pra trás');
  sfu.fechar();
});

test('parar enquanto o SFU ainda confirma o início: para assim que ele responder', async () => {
  const sfu = await sfuFalso({ atrasoIniciar: 300 });
  const { g, avisos } = montar(sfu);
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { accessId: 'ana', name: 'Ana' }]]) };
  const comecando = g.iniciar({ channel, textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  await espera(50);
  assert.equal(g.parar('geral', 'Parada por Ana.'), true, 'o pedido tem que ser aceito');
  assert.equal(g.estado('geral').pending, true);
  assert.equal(g.parar('geral', 'de novo'), false);
  await comecando;
  await espera(150);
  assert.equal(g.estado('geral'), null);
  assert.ok(sfu.pedidos.some(p => p.acao === 'parar'));
  assert.ok(avisos.some(a => a.estado === 'salva'));
  sfu.fechar();
});

test('SFU que reiniciou e perdeu a gravação: avisa a call e libera o canal', async () => {
  const sfu = await sfuFalso();
  const { g, avisos } = montar(sfu);
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { accessId: 'ana', name: 'Ana' }]]) };
  const rec = await g.iniciar({ channel, textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  rec.inicio -= 60000; // passou da tolerância do começo
  await g.renovar();
  assert.ok(g.estado('geral'), 'enquanto o SFU tem a gravação, nada muda');
  sfu.existem.clear(); // SFU reiniciou
  await g.renovar();
  assert.equal(g.estado('geral'), null);
  assert.equal(avisos.at(-1).estado, 'perdida');
  sfu.fechar();
});

test('zip incompleto, sem espaço e destino que sumiu chegam como avisos diferentes', async () => {
  const sfu = await sfuFalso({ incompleta: 'Bia Souza' });
  const channel = () => ({ id: 'geral', name: 'Geral', users: new Map([['s1', { accessId: 'ana', name: 'Ana' }]]) });
  const a = montar(sfu);
  await a.g.iniciar({ channel: channel(), textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  a.g.parar('geral', 'Parada.'); await espera(150);
  assert.equal(a.avisos.at(-1).estado, 'incompleta');
  assert.equal(a.avisos.at(-1).incompleta, 'Bia Souza');

  let cabe = true;
  const b = montar(sfu, { espaco: () => cabe });
  await b.g.iniciar({ channel: channel(), textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  cabe = false;
  b.g.parar('geral', 'Parada.'); await espera(150);
  assert.equal(b.avisos.at(-1).estado, 'sem-espaco');
  assert.equal(b.publicados.length, 0);
  await assert.rejects(b.g.iniciar({ channel: channel(), textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} }), /sem espaço/);

  const c = montar(sfu, { publicar: () => 'sem-destino' });
  await c.g.iniciar({ channel: channel(), textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  c.g.parar('geral', 'Parada.'); await espera(150);
  assert.equal(c.avisos.at(-1).estado, 'sem-destino');
  sfu.fechar();
});

test('quem-falou.txt grande demais pro SFU: a gravação sai mesmo assim, só com o áudio', async () => {
  const sfu = await sfuFalso({ maxPedido: 4000 });
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { accessId: 'ana', name: 'Ana' }]]) };
  const { g, avisos, publicados } = montar(sfu);
  await g.iniciar({ channel, textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} });
  // Muita fala curta: o relatório passa do limite do SFU falso.
  const inicio = Date.now() - 3600_000;
  for (const p of g.ativas.get('geral').pessoas.values()) p.falas = Array.from({ length: 400 }, (_, i) => [inicio + i * 6000, inicio + i * 6000 + 1000]);
  g.parar('geral', 'Parada.'); await espera(200);
  assert.equal(avisos.at(-1).estado, 'salva');
  assert.equal(publicados.length, 1);
  const paradas = sfu.pedidos.filter(p => p.acao === 'parar');
  assert.equal(paradas.length, 1, 'o pedido recusado não chega a contar');
  assert.match(paradas[0].extras['quem-falou.txt'], /não coube/);
  sfu.fechar();
});

test('sem SFU a gravação não começa e o canal fica livre', async () => {
  const g = criarGravacoes({ secret: 'x', sfuUrl: 'http://127.0.0.1:9', avisar() {}, publicar() {}, log: { error() {} } });
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { name: 'Ana' }]]) };
  await assert.rejects(g.iniciar({ channel, textChannel: canalDeTexto, user: { name: 'Ana' }, base: {} }), /não conseguiu começar/);
  assert.equal(g.estado('geral'), null);
  const semSfu = criarGravacoes({ secret: '', sfuUrl: '', avisar() {}, publicar() {} });
  await assert.rejects(semSfu.iniciar({ channel, textChannel: canalDeTexto, user: {}, base: {} }), /servidor de mídia/);
});
