import fs from 'node:fs';

// Arquivo de dados que não deu pra ler: sai do caminho com outro nome, porque o próximo
// salvamento gravaria por cima e perderia o conteúdo. Devolve false se ele só não existe.
export function guardarIlegivel(arquivo, err) {
  if (['ENOENT', 'ENOTDIR'].includes(err.code)) return false;
  const copia = `${arquivo}.ilegivel-${Date.now()}`;
  try { fs.renameSync(arquivo, copia); }
  catch (falha) { throw new Error(`Não deu pra ler nem guardar ${arquivo}: ${falha.message}`); }
  console.error(`⚠️ [Dados] ${arquivo} ilegível (${err.message}). Guardado em ${copia}.`);
  return true;
}
