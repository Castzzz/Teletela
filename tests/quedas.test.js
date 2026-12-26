import test from 'node:test';
import assert from 'node:assert/strict';
import { linhaQueda, linhaRelato } from '../server/quedas.js';
import { criarSaudeConexao } from '../public/saude-conexao.js';

test('servidor anota só queda de verdade, sem quebra de linha no nome', () => {
  assert.equal(linhaQueda('Ana', 'transport close', 5e3, true), null, 'fechar o app não é queda');
  assert.equal(linhaQueda('Ana', 'client namespace disconnect', 5e3, false), null);
  assert.equal(linhaQueda('Ana\n[Conexão] falso', 'ping timeout', 7.2e6, true),
    '[Conexão] Ana [Conexão] falso caiu: parou de responder, depois de 2.0 h, em call');
});

test('relato do app: motivo, tempo fora e se travou; lixo não vira linha', () => {
  assert.equal(linhaRelato('Ana', { tipo: 'queda', motivo: 'transport close', fora: 8200, travou: 0 }),
    '[Conexão] Ana voltou após 8.2 s: a conexão fechou; o app não travou');
  assert.match(linhaRelato('Ana', { tipo: 'instavel', falhas: 3, travou: 5200 }), /3 ping\(s\) sem resposta em 4 s; o app travou por 5\.2 s$/);
  assert.match(linhaRelato('Ana', { tipo: 'queda', motivo: '__proto__', fora: 'x', travou: 1e99 }), /motivo desconhecido/);
  for (const r of [null, 'oi', {}, { tipo: 'outro' }]) assert.equal(linhaRelato('Ana', r), null);
});

test('app: separa internet ruim de app travado e ignora janela escondida', () => {
  let t = 0, oculto = false; const enviados = [];
  const s = criarSaudeConexao({ enviar: r => enviados.push(r), agora: () => t, oculto: () => oculto });
  const passar = ms => { for (let i = 0; i < ms; i += 500) { t += 500; s.bater(); } };
  passar(5000); s.pingFalhou(); s.pingFalhou(); passar(2000); s.pingVoltou(); s.pingVoltou();
  assert.deepEqual(enviados.splice(0), [{ tipo: 'instavel', falhas: 2, travou: 0 }]);
  t += 6500; s.caiu('ping timeout'); s.caiu('transport error'); passar(3000); s.voltou(); s.voltou();
  assert.deepEqual(enviados.splice(0), [{ tipo: 'queda', motivo: 'ping timeout', fora: 3000, travou: 6000 }]);
  passar(61e3); oculto = true; s.bater(); t += 60e3; s.bater(); oculto = false; passar(1000); s.caiu('transport close'); s.voltou();
  assert.equal(enviados[0].travou, 0, 'relógio atrasado de janela escondida não é travada');
});
