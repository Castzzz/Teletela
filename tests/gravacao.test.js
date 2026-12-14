// Gravação de reunião: estado da call, quem falou quando e conversa com o SFU (falso).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { criarGravacoes, textoDaGravacao, nomeDoZip } from '../server/gravacao.js';

async function sfuFalso() {
  const pedidos = [];
  const server = http.createServer((req, res) => {
    let corpo = '';
    req.on('data', d => { corpo += d; });
    req.on('end', () => {
      const pedido = JSON.parse(corpo);
      pedidos.push({ ...pedido, auth: req.headers.authorization });
      if (pedido.acao === 'parar') return res.end(Buffer.from('PK-zip-falso'));
      res.statusCode = 204; res.end();
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { pedidos, url: `http://127.0.0.1:${server.address().port}`, fechar: () => server.close() };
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
  const avisos = [], publicados = [];
  const g = criarGravacoes({ secret: 'segredo', sfuUrl: sfu.url, avisar: (canal, ev) => avisos.push(ev.estado),
    publicar: (rec, zip, info) => { publicados.push({ rec, zip: zip.toString(), info }); return true; } });
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { accessId: 'ana', name: 'Ana' }]]) };
  await g.iniciar({ channel, textChannelId: 'atas', user: { name: 'Ana' }, socketId: 's1', base: {} });
  await assert.rejects(g.iniciar({ channel, textChannelId: 'atas', user: { name: 'Ana' }, socketId: 's1', base: {} }), /já está sendo gravada/);
  assert.deepEqual(g.estado('geral').by, 'Ana');
  assert.equal(g.estado('outro'), null);

  channel.users.set('s2', { accessId: 'bia', name: 'Bia' });
  g.entrou('geral', 's2', { accessId: 'bia', name: 'Bia' });
  g.falando('geral', 's2', true);
  await new Promise(r => setTimeout(r, 800));
  g.falando('geral', 's2', false);
  channel.users.delete('s1');
  g.saiu('geral', 's1', 1);
  assert.ok(g.estado('geral'), 'ainda tem gente: continua gravando');
  channel.users.delete('s2');
  g.saiu('geral', 's2', 0); // todo mundo saiu: para sozinha
  await new Promise(r => setTimeout(r, 100));

  assert.equal(g.estado('geral'), null);
  assert.deepEqual(sfu.pedidos.map(p => p.acao), ['iniciar', 'pessoas', 'parar']);
  assert.ok(sfu.pedidos.every(p => p.auth === 'Bearer segredo'));
  assert.deepEqual(sfu.pedidos[0].pessoas, { s1: { chave: 'ana', nome: 'Ana' } });
  assert.deepEqual(sfu.pedidos[1].pessoas, { s2: { chave: 'bia', nome: 'Bia' } });
  assert.match(sfu.pedidos[2].extras['quem-falou.txt'], /Bia \(1 s\)/);
  assert.match(sfu.pedidos[2].extras['quem-falou.txt'], /todo mundo saiu/);
  assert.deepEqual(avisos, ['gravando', 'salvando', 'salva']);
  assert.equal(publicados[0].zip, 'PK-zip-falso');
  assert.equal(publicados[0].rec.textChannelId, 'atas');
  sfu.fechar();
});

test('sem SFU a gravação não começa e o canal fica livre', async () => {
  const g = criarGravacoes({ secret: 'x', sfuUrl: 'http://127.0.0.1:9', avisar() {}, publicar() {}, log: { error() {} } });
  const channel = { id: 'geral', name: 'Geral', users: new Map([['s1', { name: 'Ana' }]]) };
  await assert.rejects(g.iniciar({ channel, textChannelId: 't', user: { name: 'Ana' }, socketId: 's1', base: {} }), /não conseguiu começar/);
  assert.equal(g.estado('geral'), null);
  const semSfu = criarGravacoes({ secret: '', sfuUrl: '', avisar() {}, publicar() {} });
  await assert.rejects(semSfu.iniciar({ channel, textChannelId: 't', user: {}, socketId: 's1', base: {} }), /servidor de mídia/);
});
