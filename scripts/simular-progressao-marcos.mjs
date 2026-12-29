#!/usr/bin/env node
/**
 * Simula 30 dias de progressão dos Marcos da Fazenda (v6.0) para 3 perfis realistas:
 * - Casual:   2 sessões/dia (manhã e noite)
 * - Ativo:    5 sessões/dia (ritmo padrão de quem joga todo dia na call)
 * - Hardcore: 9 sessões/dia (jogador muito engajado)
 */
import * as R from '../public/cassino-regras.js';

function simularPerfil(nome, { sessoesDia, cargasPorDiaMax, horasFabricaDia, prodPorSessao }) {
  const T0 = Date.UTC(2026, 0, 1, 9, 0, 0);
  const e = R.novoEstado(T0);
  e.fichas = 5000;
  e.stats ??= {};
  e.maestria ??= {};
  let t = T0;
  const atingiu = { 2: null, 3: null, 4: null, 5: null };

  const passoMs = Math.round(R.DIA / sessoesDia);
  for (let dia = 0; dia < 30; dia++) {
    let cargasHoje = 0;
    if (e.clicker) e.clicker.stats.dias = dia + 1; // entra todo dia
    e.vilaNivel = R.nivelVilaPrazo(t - T0); // o pior caso: turma sem ajudar, a obra só sai no prazo
    for (let s = 0; s < sessoesDia; s++) {
      t += passoMs;
      const m = R.marcoFazenda(e);
      const nCants = e.canteiros.length;
      // Colheitas por sessão (manual + fazendeiro)
      e.stats.colheitas = (e.stats.colheitas || 0) + Math.round(nCants * (m >= 2 ? 1.8 : 1.2));

      // Infraestrutura conforme desbloqueia e junta coins
      if (!e.fabricas.moinho && (e.stats.colheitas || 0) >= 5) e.fabricas.moinho = { fila: [] };
      if ((e.bichos.galinha?.length || 0) < 2 && (e.stats.colheitas || 0) >= 10) {
        e.bichos.galinha = [{ comeu: null }, { comeu: null }];
      }
      if (m >= 2 && !e.fabricas.padaria) e.fabricas.padaria = { fila: [] };
      if (m >= 2 && e.canteiros.length < 10 && dia >= 1) {
        while (e.canteiros.length < 10) e.canteiros.push(null);
      }
      if (m >= 3 && !e.fabricas.cafeteria) e.fabricas.cafeteria = { fila: [] };
      if (m >= 3 && (e.arvores?.length || 0) < 2 && dia >= 4) {
        e.arvores = [{ tipo: 'laranjeira' }, { tipo: 'laranjeira' }];
      }
      if (m >= 3 && (e.niveis.terreno || 0) < 2 && dia >= 5) e.niveis.terreno = 2;
      if (m >= 4 && !e.fabricas.laticinio) e.fabricas.laticinio = { fila: [] };
      if (m >= 4 && !e.fabricas.confeitaria && dia >= 11) e.fabricas.confeitaria = { fila: [] };
      if (m >= 4 && (e.bichos.vaca?.length || 0) < 4 && dia >= 12) {
        e.bichos.vaca = [{}, {}, {}, {}];
      }
      if (m >= 4 && e.canteiros.length < 18 && dia >= 12) {
        while (e.canteiros.length < 18) e.canteiros.push(null);
      }
      if (m >= 4 && (e.niveis.terreno || 0) < 3 && dia >= 13) e.niveis.terreno = 3;

      // Produções e Maestria acumuladas nas fábricas ativas
      const fabsAtivas = Object.keys(e.fabricas || {});
      if (fabsAtivas.length) {
        e.stats.fabricas = (e.stats.fabricas || 0) + Math.round(fabsAtivas.length * prodPorSessao);
        const msPorFab = (horasFabricaDia / sessoesDia) * R.HORA;
        for (const f of fabsAtivas) {
          e.maestria[f] = (e.maestria[f] || 0) + msPorFab;
        }
      }

      // Cargas despachadas
      if (m >= 2 && cargasHoje < cargasPorDiaMax) {
        e.stats.cargas = (e.stats.cargas || 0) + 1;
        cargasHoje++;
      }

      const novoM = R.marcoFazenda(e);
      if (novoM > (e.marcoMax || 1)) e.marcoMax = novoM;
      for (const k of [2, 3, 4, 5]) {
        if (atingiu[k] == null && novoM >= k) {
          atingiu[k] = Number(((t - T0) / R.DIA).toFixed(2));
        }
      }
    }
  }
  const fmtD = v => v == null ? 'não atingiu' : `Dia ${v}`;
  console.log(`${nome.padEnd(10)} | M2: ${fmtD(atingiu[2]).padEnd(10)} | M3: ${fmtD(atingiu[3]).padEnd(10)} | M4: ${fmtD(atingiu[4]).padEnd(10)} | M5: ${fmtD(atingiu[5]).padEnd(10)} | fim: ${e.stats.cargas || 0} cargas, ${e.stats.fabricas || 0} prods`);
}

console.log('=== Simulação de 30 dias — Curva dos Marcos (alvo: M5 ~Dia 16–18, 100% ~Dia 21) ===');
simularPerfil('Casual',   { sessoesDia: 2, cargasPorDiaMax: 1.5, horasFabricaDia: 4.5, prodPorSessao: 5 });
simularPerfil('Ativo',    { sessoesDia: 5, cargasPorDiaMax: 3,   horasFabricaDia: 8.5, prodPorSessao: 7 });
simularPerfil('Hardcore', { sessoesDia: 9, cargasPorDiaMax: 4.5, horasFabricaDia: 13,  prodPorSessao: 9 });
