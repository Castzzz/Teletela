import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { guardarIlegivel } from './arquivo-ilegivel.js';
import { AVISO_MAX, TEXTO_ATUALIZACAO } from '../public/aviso-geral.js';

// Aviso geral: um recado do dono que aparece pra todo mundo no topo do app. Fica no disco porque
// o uso principal é avisar da atualização, e quem abre o app depois também precisa ver.
const MIN = 60_000, DIA = 24 * 60;
const SOBRA = 60 * MIN;    // atualização que não reiniciou o servidor some sozinha 1 h depois da hora
const ADIANTADA = 15 * MIN; // o servidor voltou até 15 min antes da hora: a atualização já foi

const minutos = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;

export class AvisoGeral {
  constructor(directory, { aoMudar = () => {}, agora = Date.now } = {}) {
    this.file = directory ? path.join(directory, 'aviso-geral.json') : null;
    this.aoMudar = aoMudar; this.agora = agora; this.aviso = null;
    try {
      const a = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (a && typeof a.id === 'string' && typeof a.texto === 'string' && ['aviso', 'atualizacao'].includes(a.tipo)
        && [a.em, a.ate, a.criadoEm].every(Number.isFinite)) this.aviso = a;
    } catch (err) { if (this.file) guardarIlegivel(this.file, err); }
    const a = this.aviso, t = this.agora();
    // Servidor voltando: a atualização anunciada acabou de acontecer.
    if (a && ((a.ate && a.ate <= t) || (a.tipo === 'atualizacao' && (!a.em || a.em - t <= ADIANTADA)))) this.vencer();
    this.agendar();
  }
  salvar(aviso) {
    if (this.file) {
      if (aviso) {
        fs.mkdirSync(path.dirname(this.file), { recursive: true });
        fs.writeFileSync(this.file + '.tmp', JSON.stringify(aviso), { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file);
      } else fs.rmSync(this.file, { force: true });
    }
    this.aviso = aviso;
  }
  // Fora de um pedido do dono ninguém trata o erro: se o disco falhar, some só da memória.
  vencer() {
    try { this.salvar(null); } catch (err) { this.aviso = null; console.error('⚠️ [Aviso]', err.message); }
  }
  agendar() {
    clearTimeout(this.relogio);
    if (!this.aviso?.ate) return;
    this.relogio = setTimeout(() => { this.vencer(); this.aoMudar(null); }, Math.max(0, this.aviso.ate - this.agora()));
    this.relogio.unref?.();
  }
  // `agora` vai junto pra contagem não depender do relógio de cada PC.
  publico() { return this.aviso ? { ...this.aviso, agora: this.agora() } : null; }
  // O tempo chega em minutos a partir de agora, pelo mesmo motivo.
  publicar({ tipo, texto, daqui = null, dura = 0 }) {
    if (!['aviso', 'atualizacao'].includes(tipo)) throw new Error('Escolha se é um recado ou uma atualização.');
    if (typeof texto !== 'string') throw new Error('Escreva o aviso.');
    let limpo = texto.replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim();
    if (!limpo && tipo === 'atualizacao') limpo = TEXTO_ATUALIZACAO;
    if (!limpo) throw new Error('Escreva o aviso.');
    if (limpo.length > AVISO_MAX) throw new Error(`Use até ${AVISO_MAX} letras.`);
    const t = this.agora();
    let em = 0, ate = 0;
    if (tipo === 'atualizacao') {
      if (daqui !== null && !minutos(daqui, DIA)) throw new Error('Escolha uma hora nas próximas 24 horas.');
      if (daqui !== null) { em = t + daqui * MIN; ate = em + SOBRA; }
    } else {
      if (!minutos(dura, 7 * DIA)) throw new Error('Escolha por quanto tempo o aviso fica no ar.');
      if (dura) ate = t + dura * MIN;
    }
    this.salvar({ id: randomUUID(), tipo, texto: limpo, em, ate, criadoEm: t });
    this.agendar(); this.aoMudar(this.publico());
    return this.publico();
  }
  tirar() {
    if (!this.aviso) return;
    this.salvar(null); clearTimeout(this.relogio); this.aoMudar(null);
  }
}
