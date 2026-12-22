#!/usr/bin/env node
// Liga as mensagens importadas do Discord às pessoas do Teletela, pra aparecer a foto/GIF atual
// e cada um poder editar e apagar as próprias mensagens antigas. Roda com o servidor PARADO.
//
// Uso:
//   node scripts/ligar-autores-discord.mjs --dados <TELINHA_DATA_DIR> --mapa mapa.json [--testar]
//
// mapa.json: { "<id do usuário no Discord>": "<id do membro em permissions.json>", ... }
// Mexe só nas mensagens com importadoDe: 'discord' de qualquer canal; o nome passa a ser o do
// Teletela (o do Discord continua em profileName). Pode rodar de novo com um mapa maior.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (nome) => { const i = args.indexOf(`--${nome}`); return i >= 0 ? args[i + 1] : undefined; };
const dados = opt('dados'), mapaArq = opt('mapa'), testar = args.includes('--testar');
if (!dados || !mapaArq) { console.error('✖ Faltou --dados ou --mapa.'); process.exit(1); }

const mapa = JSON.parse(fs.readFileSync(mapaArq, 'utf8'));
const perms = JSON.parse(fs.readFileSync(path.join(dados, 'permissions.json'), 'utf8'));
const contas = fs.existsSync(path.join(dados, 'accounts.json')) ? JSON.parse(fs.readFileSync(path.join(dados, 'accounts.json'), 'utf8')).accounts || [] : [];
const pessoa = {};
for (const [discord, membro] of Object.entries(mapa)) {
  const m = perms.members?.[membro];
  if (!m) { console.error(`✖ Membro ${membro} (Discord ${discord}) não existe em permissions.json.`); process.exit(1); }
  const conta = contas.find(c => c.accessId === membro);
  pessoa[`discord-${discord}`] = { membro, profileId: conta?.profileId || m.profileId || null, nome: String(conta?.profile?.name || m.name || '').slice(0, 40) };
}

const pasta = path.join(dados, 'text');
let total = 0;
for (const arq of fs.readdirSync(pasta).filter(f => f.endsWith('.jsonl'))) {
  const linhas = fs.readFileSync(path.join(pasta, arq), 'utf8').split('\n');
  let mudou = 0;
  const novas = linhas.map(l => {
    if (!l) return l;
    const msg = JSON.parse(l);
    if (msg.op || msg.importadoDe !== 'discord') return l;
    const p = pessoa[msg.senderId];
    if (!p) return l;
    msg.authorMemberId = p.membro;
    if (p.profileId) msg.profileId = p.profileId;
    if (p.nome) msg.userName = p.nome;
    // As respostas mostram o nome de quem foi respondido: acerta também.
    mudou++;
    return JSON.stringify(msg);
  });
  if (!mudou) continue;
  // Segunda passada: nome dentro das respostas, pelo id da mensagem respondida.
  const nomePorId = new Map();
  for (const l of novas) if (l) { const m = JSON.parse(l); if (!m.op) nomePorId.set(m.id, m.userName); }
  const finais = novas.map(l => {
    if (!l) return l;
    const m = JSON.parse(l);
    if (m.op || !m.replyTo?.id || !nomePorId.has(m.replyTo.id) || m.replyTo.userName === nomePorId.get(m.replyTo.id)) return l;
    m.replyTo.userName = nomePorId.get(m.replyTo.id);
    return JSON.stringify(m);
  });
  console.log(`${arq}: ${mudou} mensagens ligadas`);
  total += mudou;
  if (!testar) {
    const tmp = path.join(pasta, `${arq}.tmp`);
    fs.writeFileSync(tmp, finais.join('\n'));
    fs.renameSync(tmp, path.join(pasta, arq));
  }
}
console.log(`${total} no total${testar ? ' (--testar: nada foi escrito)' : ''}`);
