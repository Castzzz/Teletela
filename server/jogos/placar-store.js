// Placar por temporada (a mesma do Seu cassino) e semanal (zera segunda 00h de Brasília).
// Guarda em placar.json no diretório de dados o total apostado, o que voltou nos jogos e
// a renda do Seu cassino por conta.
import fs from 'node:fs';
import path from 'node:path';

const diaBrasilia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Segunda-feira (AAAA-MM-DD) da semana de `ms` no horário de Brasília.
export function semanaDe(ms = Date.now()) {
  const [ano, mes, dia] = diaBrasilia.format(ms).split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  const deslocamento = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - deslocamento);
  return d.toISOString().slice(0, 10);
}

// Pontos = lucro nos jogos (pago - apostado) + 5% do apostado + ganho do cassino, arredondado.
export function calcularPontos({ apostado = 0, pago = 0, cassino = 0 } = {}) {
  return Math.round((pago - apostado) + apostado * 0.05 + cassino);
}

const ehObjeto = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const registroValido = r => ehObjeto(r)
  && Number.isSafeInteger(r.apostado) && r.apostado >= 0
  && Number.isSafeInteger(r.pago) && r.pago >= 0
  && Number.isSafeInteger(r.cassino) && r.cassino >= 0;

function carregarPeriodos(origem) {
  const destino = new Map();
  for (const [periodo, contas] of Object.entries(origem)) {
    if (!ehObjeto(contas)) continue;
    const mapa = new Map();
    for (const [chave, r] of Object.entries(contas)) {
      if (!registroValido(r)) continue;
      mapa.set(chave, { apostado: r.apostado, pago: r.pago, cassino: r.cassino });
    }
    if (mapa.size) destino.set(periodo, mapa);
  }
  return destino;
}

export class PlacarStore {
  constructor(diretorio = '', { agora = Date.now, temporada = () => 1, contas = () => null, nomeDe = () => '' } = {}) {
    this.agora = agora;
    this.temporada = temporada;
    this.contas = contas;
    this.nomeDe = nomeDe;
    this.arquivo = diretorio ? path.join(diretorio, 'placar.json') : null;
    this.temporadas = new Map();
    this.semanas = new Map();
    if (!this.arquivo || !fs.existsSync(this.arquivo)) return;
    const dados = JSON.parse(fs.readFileSync(this.arquivo, 'utf8'));
    if (dados.version !== 1 || !ehObjeto(dados.temporadas) || !ehObjeto(dados.semanas)) {
      throw new Error('Placar inválido. Restaure o backup.');
    }
    this.temporadas = carregarPeriodos(dados.temporadas);
    this.semanas = carregarPeriodos(dados.semanas);
  }

  semanaAtual() {
    return semanaDe(this.agora());
  }

  pegarRegistro(periodos, chavePeriodo, chave) {
    let mapa = periodos.get(chavePeriodo);
    if (!mapa) {
      mapa = new Map();
      periodos.set(chavePeriodo, mapa);
    }
    let reg = mapa.get(chave);
    if (!reg) {
      reg = { apostado: 0, pago: 0, cassino: 0 };
      mapa.set(chave, reg);
    }
    return reg;
  }

  // Registra o acerto de uma rodada/jogada (quanto saiu em aposta e quanto voltou).
  registrarJogo(chave, _jogo, apostado, pago) {
    if (typeof chave !== 'string' || !chave) return;
    const a = Math.round(Number(apostado) || 0);
    const p = Math.round(Number(pago) || 0);
    if (a < 0 || p < 0 || (!a && !p)) return;
    const temp = String(this.temporada());
    const sem = this.semanaAtual();
    for (const [mapa, periodo] of [[this.temporadas, temp], [this.semanas, sem]]) {
      const reg = this.pegarRegistro(mapa, periodo, chave);
      reg.apostado += a;
      reg.pago += p;
    }
    this.salvar();
  }

  // Registra renda do Seu cassino (vender máquina não conta).
  registrarCassino(chave, ganho) {
    if (typeof chave !== 'string' || !chave) return;
    const g = Math.round(Number(ganho) || 0);
    if (g <= 0) return;
    const temp = String(this.temporada());
    const sem = this.semanaAtual();
    for (const [mapa, periodo] of [[this.temporadas, temp], [this.semanas, sem]]) {
      const reg = this.pegarRegistro(mapa, periodo, chave);
      reg.cassino += g;
    }
    this.salvar();
  }

  ranking(periodo = 'temporada', chave = null, limite = 20) {
    const origem = periodo === 'semana'
      ? this.semanas.get(this.semanaAtual())
      : this.temporadas.get(String(this.temporada()));
    if (!origem) return [];
    const contas = this.contas();
    const todos = [...origem]
      .filter(([k]) => !contas || contas.has(k))
      .map(([k, r]) => ({
        nome: this.nomeDe(k) || 'Alguém',
        pontos: calcularPontos(r),
        apostado: r.apostado,
        pago: r.pago,
        lucro: r.pago - r.apostado,
        cassino: r.cassino,
        voce: k === chave,
      }))
      .sort((a, b) => b.pontos - a.pontos || b.apostado - a.apostado || a.nome.localeCompare(b.nome, 'pt-BR'));
    todos.forEach((p, i) => { p.posicao = i + 1; });
    const lista = todos.slice(0, limite);
    const minha = todos.find(p => p.voce);
    if (minha && minha.posicao > limite) lista.push(minha);
    return lista;
  }

  salvar() {
    if (!this.arquivo) return;
    const serializar = periodos => Object.fromEntries(
      [...periodos].map(([p, mapa]) => [p, Object.fromEntries(mapa)])
    );
    const dados = {
      version: 1,
      temporadas: serializar(this.temporadas),
      semanas: serializar(this.semanas),
    };
    const temporario = this.arquivo + '.tmp';
    fs.writeFileSync(temporario, JSON.stringify(dados), { mode: 0o600 });
    fs.renameSync(temporario, this.arquivo);
  }
}
