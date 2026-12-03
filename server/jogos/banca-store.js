import fs from 'node:fs';
import path from 'node:path';

const diaBrasilia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export class BancaStore {
  constructor(diretorio = '', agora = Date.now) {
    this.agora = agora;
    this.arquivo = diretorio ? path.join(diretorio, 'banca.json') : null;
    this.jogos = {};
    if (!this.arquivo || !fs.existsSync(this.arquivo)) return;
    const dados = JSON.parse(fs.readFileSync(this.arquivo, 'utf8'));
    if (dados.version !== 1 || !dados.jogos || typeof dados.jogos !== 'object' ||
        Object.values(dados.jogos).some(j => !Number.isSafeInteger(j?.total) || !Number.isSafeInteger(j.hoje) || typeof j.dia !== 'string')) {
      throw new Error('Dados da banca inválidos. Restaure o backup.');
    }
    this.jogos = dados.jogos;
  }

  resumo(jogo, dia = diaBrasilia.format(this.agora())) {
    const registro = this.jogos[jogo];
    return { hoje: registro?.dia === dia ? registro.hoje : 0, total: registro?.total ?? 0 };
  }

  registrar(jogo, lucro) {
    if (!lucro) return;
    const dia = diaBrasilia.format(this.agora());
    const { hoje, total } = this.resumo(jogo, dia);
    const jogos = { ...this.jogos, [jogo]: { dia, hoje: hoje + lucro, total: total + lucro } };
    if (this.arquivo) {
      const temporario = this.arquivo + '.tmp';
      fs.writeFileSync(temporario, JSON.stringify({ version: 1, jogos }), { mode: 0o600 });
      fs.renameSync(temporario, this.arquivo);
    }
    this.jogos = jogos;
  }
}
