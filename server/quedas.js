// Motivo das quedas de conexão no registro do servidor (journalctl -u telinha-server | grep '\[Conexão\]').
// Guarda o nome de quem caiu, nunca o IP.
const MOTIVOS = {
  'ping timeout': 'parou de responder', 'transport close': 'a conexão fechou', 'transport error': 'erro na conexão',
  'parse error': 'mensagem inválida', 'io server disconnect': 'o servidor desligou', 'io client disconnect': 'o app desligou',
};
const limpo = v => String(v ?? '').replace(/[\x00-\x1f\x7f\u2028\u2029]/g, ' ').slice(0, 40).trim() || 'alguém';
const numero = (v, max) => Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), max) : 0;
const tempo = ms => ms < 60e3 ? `${(ms / 1e3).toFixed(1)} s` : ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`;
const motivo = v => Object.hasOwn(MOTIVOS, v) ? MOTIVOS[v] : 'motivo desconhecido';

// O que o servidor vê na hora. Fechar o app também chega como "transport close", então só vale
// o que com certeza é problema; o resto vem no relato do app quando ele volta.
export function linhaQueda(nome, razao, ligadoMs, emCall) {
  if (razao !== 'ping timeout' && razao !== 'transport error') return null;
  return `[Conexão] ${limpo(nome)} caiu: ${motivo(razao)}, depois de ${tempo(ligadoMs)}${emCall ? ', em call' : ''}`;
}
// O que o app conta quando volta.
export function linhaRelato(nome, r) {
  if (!r || typeof r !== 'object') return null;
  const travou = numero(r.travou, 24 * 3600e3);
  const app = travou >= 1000 ? `; o app travou por ${tempo(travou)}${travou > 120e3 ? ' (ou o PC dormiu)' : ''}` : '; o app não travou';
  if (r.tipo === 'queda') return `[Conexão] ${limpo(nome)} voltou após ${tempo(numero(r.fora, 7 * 24 * 3600e3))}: ${motivo(r.motivo)}${app}`;
  if (r.tipo === 'instavel') return `[Conexão] ${limpo(nome)} ficou instável: ${numero(r.falhas, 9999)} ping(s) sem resposta em 4 s${app}`;
  return null;
}
