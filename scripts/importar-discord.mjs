#!/usr/bin/env node
// Importa um canal exportado do Discord (DiscordChatExporter, formato Json com --media) pra um
// canal de texto NOVO do Teletela. Roda com o servidor PARADO: escreve direto na pasta de dados
// (channels.json, text/<canal>.jsonl, text/images e text/files) e o servidor carrega ao subir.
//
// Uso:
//   node scripts/importar-discord.mjs --json "<export.json>" --dados <TELINHA_DATA_DIR> \
//     --canal <id> --nome "<nome>" [--so <memberId,...>] [--sem-videos-de-link] [--testar]
//
// --so       deixa o canal privado só pra esses membros (ids de permissions.json); sem ele, aberto.
// --testar   só mostra o que faria, sem escrever nada.
// O canal tem que ser novo (não mexe em canal que já existe). Mensagens viram do jeito do Teletela:
// nome do autor no Discord (sem foto, que o Teletela só tem pra quem tem conta), data original,
// respostas, reações (só emoji comum), fixadas e editadas. Cada anexo vira uma mensagem (o Teletela
// tem um anexo por mensagem); o vídeo dos links do Medal baixado pelo exportador entra como anexo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const opt = (nome) => { const i = args.indexOf(`--${nome}`); return i >= 0 ? args[i + 1] : undefined; };
const tem = (nome) => args.includes(`--${nome}`);
const jsonPath = opt('json'), dados = opt('dados'), canal = opt('canal'), nome = opt('nome');
const so = (opt('so') || '').split(',').map(s => s.trim()).filter(Boolean);
const testar = tem('testar'), semVideosDeLink = tem('sem-videos-de-link');

const erro = (msg) => { console.error(`✖ ${msg}`); process.exit(1); };
if (!jsonPath || !dados || !canal || !nome) erro('Faltou --json, --dados, --canal ou --nome (veja o começo do arquivo).');
// Mesmas regras do servidor (CHANNEL_ID_RE e nome até 30).
if (!/^[a-z0-9_-]{1,64}$/.test(canal)) erro('--canal: só letras minúsculas, números, _ e hífen (até 64).');
const nomeCanal = nome.trim().slice(0, 30);

const exp = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const baseMidia = path.dirname(path.resolve(jsonPath));
const channelsFile = path.join(dados, 'channels.json');
const textDir = path.join(dados, 'text');
const imagesDir = path.join(textDir, 'images'), filesDir = path.join(textDir, 'files');
const saidaJsonl = path.join(textDir, `${canal}.jsonl`);

const canais = fs.existsSync(channelsFile) ? JSON.parse(fs.readFileSync(channelsFile, 'utf8')) : { channels: [], textChannels: [] };
canais.textChannels ??= [];
if (canais.textChannels.some(c => c.id === canal) || fs.existsSync(saidaJsonl)) erro(`O canal "${canal}" já existe. Use outro --canal.`);
if (so.length) {
  const perms = JSON.parse(fs.readFileSync(path.join(dados, 'permissions.json'), 'utf8'));
  for (const id of so) if (!perms.members?.[id]) erro(`Membro ${id} não existe em permissions.json.`);
}

// Tipos que o servidor aceita (TEXT_IMAGE_FILE_RE e ATTACHMENT_FILE_RE).
const IMAGEM = { png: 'png', jpg: 'jpg', jpeg: 'jpg', gif: 'gif', webp: 'webp' };
const ARQUIVO = { mp4: 'video/mp4', webm: 'video/webm', wav: 'audio/wav' };
const MIME_IMG = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

// Primeiros bytes, pra não confiar só na extensão (o servidor também confere imagem pelo conteúdo).
function tipoPeloConteudo(arq) {
  const fd = fs.openSync(arq, 'r'); const b = Buffer.alloc(16); fs.readSync(fd, b, 0, 16, 0); fs.closeSync(fd);
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 4).toString() === 'GIF8') return 'gif';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (b.subarray(4, 8).toString() === 'ftyp') return 'mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE') return 'wav';
  return null;
}
function dimensoesPng(arq) {
  const b = Buffer.alloc(24); const fd = fs.openSync(arq, 'r'); fs.readSync(fd, b, 0, 24, 0); fs.closeSync(fd);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

const copias = []; // { de, para, bytes }
let bytesCopiados = 0;
const avisos = [];
function midiaLocal(url) {
  if (typeof url !== 'string' || /^https?:/i.test(url)) return null; // não baixado: fica só o link no texto
  const arq = path.resolve(baseMidia, url);
  return fs.existsSync(arq) ? arq : null;
}
// Devolve { image } ou { attachment } pro Teletela, ou null se o tipo não for aceito.
function anexo(arq, nomeOriginal, dims = {}) {
  const tipo = tipoPeloConteudo(arq);
  const bytes = fs.statSync(arq).size;
  if (tipo && IMAGEM[tipo]) {
    if (bytes > 15 * 1024 * 1024) { avisos.push(`imagem maior que 15 MB ficou de fora: ${nomeOriginal}`); return null; }
    const file = `${crypto.randomUUID()}.${IMAGEM[tipo]}`;
    copias.push({ de: arq, para: path.join(imagesDir, file), bytes }); bytesCopiados += bytes;
    let { width = null, height = null } = dims;
    if ((!width || !height) && tipo === 'png') ({ width, height } = dimensoesPng(arq));
    return { image: { url: `/api/text-image/${file}`, width: width || null, height: height || null } };
  }
  const ext = tipo && ARQUIVO[tipo] ? tipo : 'bin';
  const file = `${crypto.randomUUID()}.${ext}`;
  copias.push({ de: arq, para: path.join(filesDir, file), bytes }); bytesCopiados += bytes;
  return { attachment: { url: `/api/text-file/${file}`, name: String(nomeOriginal || file).slice(0, 120), mime: ARQUIVO[ext] || 'application/octet-stream', size: bytes } };
}

// Cor de nome estável por autor (o Discord manda a cor do cargo; sem cargo, uma da paleta do app).
const PALETA = ['#5865F2', '#57F287', '#FEE75C', '#EB459E', '#ED4245', '#9B84EC', '#3BA55C', '#FAA61A'];
const corDe = (autor) => (autor.color && /^#[0-9a-f]{6}$/i.test(autor.color)) ? autor.color : PALETA[parseInt(autor.id.slice(-6), 10) % PALETA.length];
const idMsg = (ts, discordId, extra = 0) => `msg-${ts + extra}-${crypto.createHash('sha1').update(`${discordId}:${extra}`).digest('hex').slice(0, 8)}`;

const SISTEMA = new Set(['ChannelPinnedMessage', 'ThreadCreated', 'GuildMemberJoin', 'ChannelNameChange', 'ChannelIconChange', 'RecipientAdd', 'RecipientRemove', 'Call']);
const porDiscordId = new Map(); // id do Discord → primeira mensagem do Teletela (pras respostas)
const saida = [];
let pulos = 0;

const ordenadas = [...exp.messages].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
for (const m of ordenadas) {
  if (SISTEMA.has(m.type)) { pulos++; continue; }
  const ts = Date.parse(m.timestamp);
  const autor = m.author || { id: '0', name: 'Discord' };
  const base = {
    channelId: canal,
    senderId: `discord-${autor.id}`, userId: `discord-${autor.id}`,
    userName: String(autor.nickname || autor.name || 'Discord').slice(0, 40), profileName: String(autor.name || '').slice(0, 40),
    userColor: corDe(autor), importadoDe: 'discord', discordId: m.id
  };
  let texto = String(m.content || '');
  // Link sem texto (só embed): põe o link pra o Teletela mostrar a prévia.
  if (!texto && m.embeds?.length) texto = m.embeds.map(e => e.url).filter(Boolean).join('\n');
  // Cartão de bot sem link (bot de música, comandos): vira texto com título, descrição e campos.
  const cartoes = (m.embeds || []).filter(e => !e.url);
  if (!texto && cartoes.length) {
    texto = cartoes.map(e => [e.author?.name, e.title, e.description, ...(e.fields || []).map(f => `${f.name}: ${f.value}`), e.footer?.text]
      .filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
  }
  // Link em markdown do Discord ([texto](url)) vira só o link, que o Teletela transforma em prévia.
  texto = texto.replace(/\[([^\]]*)\]\((https?:[^)\s]+)\)/g, '$2');
  texto = texto.replace(/\*\*(@[^*]+) shared a clip\*\*\s*/gi, '$1 compartilhou um clipe: ');
  for (const s of m.stickers || []) texto += `${texto ? '\n' : ''}[figurinha: ${s.name}]`;

  const anexos = [];
  for (const a of m.attachments || []) {
    const arq = midiaLocal(a.url);
    if (!arq) { texto += `${texto ? '\n' : ''}[anexo não baixado: ${a.fileName}]`; continue; }
    const r = anexo(arq, a.fileName, { width: a.width, height: a.height });
    if (r) anexos.push(r);
  }
  // Imagem do cartão de bot (sem link não tem prévia, então a imagem só existe aqui).
  for (const e of cartoes) {
    const arq = midiaLocal(e.image?.url);
    if (arq) { const r = anexo(arq, 'imagem.png', { width: e.image.width, height: e.image.height }); if (r?.image) anexos.push(r); }
  }
  if (!semVideosDeLink) for (const e of m.embeds || []) {
    const arq = midiaLocal(e.video?.url);
    if (arq && tipoPeloConteudo(arq) === 'mp4') {
      const titulo = String(e.title || 'clipe').replace(/\s*-\s*Clip(ped|ado)\b.*$/i, '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 100) || 'clipe';
      const r = anexo(arq, `${titulo}.mp4`);
      if (!r) continue;
      anexos.push(r);
      // O vídeo já vem junto: tira o link (senão o Teletela põe a prévia do Medal com o mesmo vídeo)
      // e o "**@fulano shared a clip** [View on Medal](…)" do bot; sobrando nada, fica o título.
      if (e.url) {
        const semQuery = e.url.split('?')[0];
        texto = texto.replace(/@[^:]+ compartilhou um clipe: /gi, '')
          .split(/\s+/).filter(p => !p.startsWith(semQuery) && !(p.includes('medal.tv/') && p.includes(semQuery.split('/').pop()))).join(' ').trim();
      }
      if (!texto) texto = titulo;
    }
  }

  const reacoes = {};
  for (const r of m.reactions || []) {
    if (r.emoji?.id) continue; // emoji próprio do servidor: o Teletela não tem a imagem
    const quem = (r.users || []).map(u => ({ p: `discord-${u.id}`, n: String(u.nickname || u.name || '').slice(0, 40) }));
    while (quem.length < (r.count || 0)) quem.push({ p: `discord-anon-${quem.length}`, n: 'alguém' });
    if (quem.length) reacoes[r.emoji.name] = quem;
  }

  const ref = m.reference?.messageId ? porDiscordId.get(m.reference.messageId) : null;
  const pecas = anexos.length ? anexos : [{}];
  pecas.forEach((peca, i) => {
    const msg = { id: idMsg(ts, m.id, i), ...base, timestamp: ts + i, text: i === 0 ? texto.slice(0, 4000) : '', ...peca };
    if (i === 0) {
      if (ref) msg.replyTo = { id: ref.id, userName: ref.userName, text: (ref.text || ref.attachment?.name || '').slice(0, 140), image: Boolean(ref.image) };
      if (m.timestampEdited) msg.editedAt = Date.parse(m.timestampEdited);
      if (Object.keys(reacoes).length) msg.reactions = reacoes;
      if (m.isPinned) msg.pinned = { by: 'Discord', at: ts };
    }
    if (!msg.text && !msg.image && !msg.attachment) return; // nada pra mostrar
    if (i === 0) porDiscordId.set(m.id, msg);
    saida.push(msg);
  });
}

const mb = (b) => `${(b / 1e6).toFixed(1)} MB`;
console.log(`${exp.channel?.name || '?'} → #${canal} "${nomeCanal}"${so.length ? ` (privado: ${so.length} membro${so.length > 1 ? 's' : ''})` : ' (aberto)'}`);
console.log(`  ${exp.messages.length} do Discord → ${saida.length} mensagens no Teletela (${pulos} de sistema puladas)`);
console.log(`  ${copias.filter(c => c.para.startsWith(imagesDir)).length} imagens e ${copias.filter(c => c.para.startsWith(filesDir)).length} arquivos/vídeos, ${mb(bytesCopiados)}`);
for (const a of avisos) console.log(`  aviso: ${a}`);
if (saida.length > 50000) console.log('  aviso: passa de 50 mil mensagens; o servidor corta as mais antigas na próxima mensagem nova.');
if (testar) { console.log('  (--testar: nada foi escrito)'); process.exit(0); }

fs.mkdirSync(imagesDir, { recursive: true }); fs.mkdirSync(filesDir, { recursive: true });
for (const c of copias) fs.copyFileSync(c.de, c.para, fs.constants.COPYFILE_EXCL);
fs.writeFileSync(saidaJsonl, saida.map(m => JSON.stringify(m)).join('\n') + (saida.length ? '\n' : ''));
canais.textChannels.push({
  id: canal, name: nomeCanal, createdBy: null, createdByMemberId: so[0] || null, createdAt: Date.now(),
  access: so.length ? { private: true, roles: [], members: so } : null, writeAccess: null,
  description: `Importado do Discord (#${exp.channel?.name || ''})`.slice(0, 200)
});
const tmp = `${channelsFile}.tmp`;
fs.writeFileSync(tmp, JSON.stringify(canais, null, 2), { mode: 0o600 });
fs.renameSync(tmp, channelsFile);
console.log('  ✔ escrito. Suba o servidor pra ele carregar o canal.');
