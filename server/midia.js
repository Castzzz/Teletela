import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// Fotos e vídeos dos avisos e dos relatos de bug: uma pasta própria pra cada um, com teto, fora da pasta pública.
export const MIDIA_RE = /^[a-f0-9-]{36}\.(png|jpg|webp|gif|mp4|webm)$/;
export const midiaValida = m => m && MIDIA_RE.test(m.file) && typeof m.mime === 'string';
const lado = v => (Number.isInteger(v) && v > 0 && v <= 20000 ? v : null);

export class Midias {
  constructor(directory, { maximo, preparar }) {
    Object.assign(this, { directory, maximo, preparar });
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  }
  // Devolve null quando o pedido veio sem arquivo.
  guardar(payload) {
    if (payload.data === undefined) return null;
    const { data, mime, ext } = this.preparar(payload);
    const usado = fs.readdirSync(this.directory).reduce((soma, f) => soma + fs.statSync(path.join(this.directory, f)).size, 0);
    if (usado + data.length > this.maximo) throw new Error('O espaço pra fotos e vídeos está cheio. Mande só o texto.');
    const file = `${randomUUID()}.${ext}`;
    try { fs.writeFileSync(path.join(this.directory, file), data, { mode: 0o600, flag: 'wx' }); }
    catch (err) { this.apagar(file); throw err; }
    return { file, mime, width: lado(payload.width), height: lado(payload.height), ...(payload.spoiler === true ? { spoiler: true } : {}) };
  }
  apagar(file) {
    if (!MIDIA_RE.test(file)) return;
    try { fs.rmSync(path.join(this.directory, file), { force: true }); } catch (err) { console.error('⚠️ [Mídia]', err.message); }
  }
  // Some da pasta o que estava na lista antiga e não está mais na nova.
  sobras(antes, depois) {
    const ficam = new Set(depois.map(item => item.midia?.file));
    for (const { midia } of antes) if (midia && !ficam.has(midia.file)) this.apagar(midia.file);
  }
}
