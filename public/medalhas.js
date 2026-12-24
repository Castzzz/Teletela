// Medalhas do Ranking no perfil e a coroa de quem venceu a temporada passada.
// Arte de GTORAVERSE (public/medalhas/LICENCA.txt); o tamanho na tela é sempre múltiplo do arquivo.
const ARTE = {
  1: { arquivo: 'ouro', l: 31, a: 32, nome: 'Campeão' },
  2: { arquivo: 'prata', l: 31, a: 31, nome: '2º lugar' },
  3: { arquivo: 'bronze', l: 21, a: 31, nome: '3º lugar' },
  0: { arquivo: 'pioneiro', l: 26, a: 24, nome: 'Esteve no começo' },
};
const img = (m, escala) => `<img src="medalhas/${m.arquivo}.png" width="${m.l * escala}" height="${m.a * escala}" alt="" draggable="false">`;

export const coroaHtml = u => (u?.campeao === true
  ? '<img class="coroa-campeao" src="medalhas/coroa-16.png" width="18" height="15" alt="Campeão da temporada passada" title="Campeão da temporada passada" draggable="false">' : '');

// grande: vitrine do perfil, com nome e temporada; senão só os ícones, em fila
export function medalhasHtml(lista, grande = false) {
  const validas = (Array.isArray(lista) ? lista : []).filter(m => ARTE[m?.lugar] && Number.isInteger(m.temporada));
  return validas.map(({ lugar, temporada }) => {
    const m = ARTE[lugar], rotulo = `${m.nome} · Temporada ${temporada}`;
    return grande ? `<li class="medalha" data-lugar="${lugar}">${img(m, 2)}<strong>${m.nome}</strong><small>Temporada ${temporada}</small></li>`
      : `<li class="medalha" data-lugar="${lugar}" title="${rotulo}">${img(m, 1)}<span class="sr-only">${rotulo}</span></li>`;
  }).join('');
}
