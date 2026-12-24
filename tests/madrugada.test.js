import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const executor = path.resolve(import.meta.dirname, '../deploy/oracle/madrugada/executar.py');

// Em 22/12/2026 a versão não saiu: o tar avisou "file changed" (código 1) e o backup virou erro.
test('backup da madrugada aceita o aviso do tar e barra o erro de verdade', t => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-madrugada-'));
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
  const compactar = codigo => {
    fs.writeFileSync(path.join(pasta, 'tar'), `#!/bin/sh\nexit ${codigo}\n`, { mode: 0o755 });
    return spawnSync('python3', ['-B', '-c', 'import runpy, sys; runpy.run_path(sys.argv[1])["compactar"]("x.tar.gz", "data")', executor],
      { env: { ...process.env, PATH: `${pasta}:${process.env.PATH}` }, encoding: 'utf8' });
  };
  assert.equal(compactar(0).status, 0);
  assert.equal(compactar(1).status, 0, 'aviso de arquivo mudado não impede o lançamento');
  assert.match(compactar(2).stderr, /backup falhou/);
});

test('pedido com data marcada espera o dia, e data inválida não libera', () => {
  const cedo = (dia, hoje) => spawnSync('python3', ['-B', '-c',
    'import runpy, sys, datetime; print(runpy.run_path(sys.argv[1])["cedo_demais"]({"nao_antes": sys.argv[2]}, datetime.date.fromisoformat(sys.argv[3])))', executor, dia, hoje], { encoding: 'utf8' });
  assert.equal(cedo('2026-12-26', '2026-12-25').stdout.trim(), 'True');
  assert.equal(cedo('2026-12-26', '2026-12-26').stdout.trim(), 'False');
  assert.equal(cedo('2026-12-26', '2027-01-02').stdout.trim(), 'False', 'adiado pra outra noite continua valendo');
  assert.equal(cedo('', '2026-12-25').stdout.trim(), 'False', 'sem data sai na próxima madrugada');
  assert.notEqual(cedo('26/12', '2026-12-26').status, 0);
});
