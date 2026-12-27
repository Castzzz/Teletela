import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { midiaValida } from './midia.js';
import { guardarIlegivel } from './arquivo-ilegivel.js';
import { AVISOS_MAX, AVISO_MAX, TEXTO_ATUALIZACAO } from '../public/aviso-geral.js';

// Avisos gerais: recados do dono que aparecem pra todo mundo no topo do app. Ficam no disco porque
// o uso principal é avisar da atualização, e quem abre o app depois também precisa ver.
const MIN = 60_000, DIA = 24 * 60;
const SOBRA = 60 * MIN;    // atualização que não reiniciou o servidor some sozinha 1 h depois da hora
const ADIANTADA = 15 * MIN; // o servidor voltou até 15 min antes da hora: a atualização já foi

const minutos = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const valido = a => a && typeof a.id === 'string' && typeof a.texto === 'string' && ['aviso', 'atualizacao'].includes(a.tipo)
  && [a.em, a.ate, a.criadoEm].every(Number.isFinite);

export class AvisosGerais {
  constructor(directory, { aoMudar = () => {}, agora = Date.now, midias = null } = {}) {
    this.file = directory ? path.join(directory, 'avisos-gerais.json') : null;
    this.aoMudar = aoMudar; this.agora = agora; this.midias = midias; this.lista = [];
    try {
      const salvos = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(salvos)) this.lista = salvos.filter(valido).slice(0, AVISOS_MAX).map(a => (midiaValida(a.midia) ? a : { ...a, midia: undefined }));
    } catch (err) { if (this.file) guardarIlegivel(this.file, err); }
    // Servidor voltando: a atualização anunciada acabou de acontecer.
    const t = this.agora();
    this.vencer(a => a.tipo === 'atualizacao' && (!a.em || a.em - t <= ADIANTADA));
    this.agendar();
  }
  salvar(lista) {
    if (this.file) {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(lista), { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file);
    }
    this.midias?.sobras(this.lista, lista);
    this.lista = lista;
  }
  // Fora de um pedido do dono ninguém trata o erro: se o disco falhar, some só da memória.
  vencer(tambem = () => false) {
    const t = this.agora(), ficam = this.lista.filter(a => !(a.ate && a.ate <= t) && !tambem(a));
    if (ficam.length === this.lista.length) return false;
    try { this.salvar(ficam); } catch (err) { this.lista = ficam; console.error('⚠️ [Avisos]', err.message); }
    return true;
  }
  agendar() {
    clearTimeout(this.relogio);
    const proximo = Math.min(...this.lista.filter(a => a.ate).map(a => a.ate));
    if (!Number.isFinite(proximo)) return;
    this.relogio = setTimeout(() => { if (this.vencer()) this.aoMudar(this.publico()); this.agendar(); }, Math.max(50, proximo - this.agora()));
    this.relogio.unref?.();
  }
  // `agora` vai junto pra contagem não depender do relógio de cada PC.
  publico() { return { agora: this.agora(), lista: this.lista }; }
  mudou() { this.agendar(); this.aoMudar(this.publico()); }
  // O tempo chega em minutos a partir de agora, pelo mesmo motivo. Atualização é uma só: a nova troca a antiga.
  // `midia` já vem guardada e conferida pelo servidor.
  publicar({ tipo, texto, daqui = null, dura = 0 }, midia = null) {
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
    const outros = tipo === 'atualizacao' ? this.lista.filter(a => a.tipo !== 'atualizacao') : this.lista;
    if (outros.length >= AVISOS_MAX) throw new Error(`Já tem ${AVISOS_MAX} avisos no ar. Tire um pra colocar outro.`);
    const aviso = { id: randomUUID(), tipo, texto: limpo, em, ate, criadoEm: t, ...(midia ? { midia } : {}) };
    this.salvar([aviso, ...outros]); this.mudou();
    return aviso;
  }
  tirar(id) {
    const ficam = this.lista.filter(a => a.id !== id);
    if (ficam.length === this.lista.length) return;
    this.salvar(ficam); this.mudou();
  }
}
