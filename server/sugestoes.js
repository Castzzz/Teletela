import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { midiaValida } from './midia.js';
import { guardarIlegivel } from './arquivo-ilegivel.js';
import { SUGESTAO_MAX } from '../public/sugestoes.js';

// Bugs e ideias que a galera manda pelas configurações. Cada pessoa vê as próprias; todas, só
// o dono e quem tem a permissão readFeedback.
export const SUGESTOES_MAX = 500;
const valida = s => s && typeof s.id === 'string' && ['bug', 'ideia'].includes(s.tipo) && typeof s.texto === 'string'
  && typeof s.autor === 'string' && typeof s.nome === 'string' && Number.isFinite(s.criadoEm);
const curto = (valor, max) => (typeof valor === 'string' ? valor.replace(/[^\w .+-]/g, '').slice(0, max) : '');

export class Sugestoes {
  constructor(directory, { agora = Date.now, midias = null } = {}) {
    this.file = directory ? path.join(directory, 'sugestoes.json') : null;
    this.agora = agora; this.midias = midias; this.lista = [];
    try {
      const salvas = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(salvas)) this.lista = salvas.filter(valida).map(s => (midiaValida(s.midia) ? s : { ...s, midia: undefined }));
    } catch (err) { if (this.file) guardarIlegivel(this.file, err); }
  }
  salvar(lista) {
    if (this.file) {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(lista), { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file);
    }
    this.midias?.sobras(this.lista, lista);
    this.lista = lista;
  }
  de(autor) { return this.lista.filter(s => s.autor === autor); }
  enviar({ tipo, texto, versao, sistema }, { autor, nome }, midia = null) {
    if (!['bug', 'ideia'].includes(tipo)) throw new Error('Escolha se é um bug ou uma ideia.');
    const limpo = typeof texto === 'string' ? texto.replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0b-\x1f\x7f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : '';
    if (!limpo) throw new Error('Escreva a mensagem.');
    if (limpo.length > SUGESTAO_MAX) throw new Error(`Use até ${SUGESTAO_MAX} letras.`);
    let lista = this.lista;
    // Cheia: sai a mais antiga já resolvida. Nada em aberto some sozinho.
    if (lista.length >= SUGESTOES_MAX) {
      const velha = lista.findLast(s => s.feita);
      if (!velha) throw new Error('A caixa de mensagens está cheia. Avise o dono do servidor.');
      lista = lista.filter(s => s !== velha);
    }
    const nova = { id: randomUUID(), tipo, texto: limpo, autor, nome, versao: curto(versao, 20), sistema: curto(sistema, 20), criadoEm: this.agora(), feita: false, ...(midia ? { midia } : {}) };
    this.salvar([nova, ...lista]);
    return nova;
  }
  marcar(id, feita) {
    const alvo = this.lista.find(s => s.id === id);
    if (!alvo) throw new Error('Essa mensagem não existe mais.');
    this.salvar(this.lista.map(s => (s === alvo ? { ...s, feita: Boolean(feita) } : s)));
    return alvo;
  }
  apagar(id) {
    const alvo = this.lista.find(s => s.id === id);
    if (!alvo) throw new Error('Essa mensagem não existe mais.');
    this.salvar(this.lista.filter(s => s !== alvo));
    return alvo;
  }
}
