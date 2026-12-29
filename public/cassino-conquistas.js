// Aba Amigos → Conquistas: quem já fez cada uma (cassino e fazenda) e a comparação com um amigo.
// Só monta o HTML; os cliques e o carregamento ficam em cassino.js.
import * as R from './cassino-regras.js';
const { CK } = R;

export const LADOS = [
  { id: 'cas', nome: 'Cassino', cats: CK.CONQ_CATS, itens: Object.entries(CK.CONQUISTAS).map(([id, q]) => ({ id, ...q })) },
  { id: 'faz', nome: 'Fazenda', cats: R.CONQ_FAZ_CATS, itens: R.CONQUISTAS },
];
const TOTAL = LADOS.reduce((s, l) => s + l.itens.length, 0);
const quantas = p => p.cas.length + p.faz.length;

// Os filtros mudam de nome quando tem alguém escolhido, mas a conta é a mesma: os outros são todo mundo ou só a pessoa.
export const MOSTRAR = {
  todas: () => true,
  faltam: (eu, outros) => !eu && outros > 0,
  so_eu: (eu, outros) => eu && outros === 0,
  ambos: (eu, outros) => eu && outros > 0,
  ninguem: (eu, outros) => !eu && outros === 0,
};

export function htmlConquistas(lista, { pessoa = '', lado = '', mostra = 'todas' }, { esc, avatar, icone }) {
  const eu = lista.find(p => p.eu), amigos = lista.filter(p => !p.eu).sort((a, b) => quantas(b) - quantas(a));
  const outro = amigos.find(p => p.chave === pessoa) || null;
  const outros = outro ? [outro] : amigos;
  const nome = p => p.eu ? 'Você' : esc(p.nome);
  const tem = new Map(lista.map(p => [p, { cas: new Set(p.cas), faz: new Set(p.faz) }]));
  const fez = (p, l, id) => tem.get(p)[l.id].has(id);

  const pessoas = `<div class="conq-pessoas" role="group" aria-label="Comparar com">`
    + `<button type="button" class="conq-pessoa" data-conq-pessoa="" aria-pressed="${!outro}"><span><b>Todo mundo</b><small>quem tem cada uma</small></span></button>`
    + amigos.map(p => `<button type="button" class="conq-pessoa" data-conq-pessoa="${esc(p.chave)}" aria-pressed="${p === outro}">${avatar(p, 'fd-av')}<span><b>${esc(p.nome)}</b><small>${quantas(p)} de ${TOTAL}</small></span></button>`).join('')
    + '</div>';

  const comum = outro ? LADOS.reduce((s, l) => s + l.itens.filter(c => fez(eu, l, c.id) && fez(outro, l, c.id)).length, 0) : 0;
  const resumo = outro
    ? `<p class="conq-resumo"><span><b>${quantas(eu)}</b> suas</span><span><b>${quantas(outro)}</b> de ${esc(outro.nome)}</span><span><b>${comum}</b> em comum</span><span><b>${quantas(eu) - comum}</b> só você tem</span><span><b>${quantas(outro) - comum}</b> só ${esc(outro.nome)} tem</span></p>`
    : `<p class="conq-resumo"><span>Você tem <b>${quantas(eu)}</b> de ${TOTAL}</span><span>Clique num amigo pra comparar</span></p>`;

  const nomes = outro
    ? { todas: 'Todas', faltam: `Só ${esc(outro.nome)} tem`, so_eu: 'Só eu tenho', ambos: 'Os dois têm', ninguem: 'Nenhum dos dois' }
    : { todas: 'Todas', faltam: 'Alguém tem e eu não', so_eu: 'Só eu tenho', ninguem: 'Ninguém tem' };
  const filtro = nomes[mostra] ? mostra : 'todas';
  const botao = (attr, id, texto, ativo) => `<button type="button" class="faz-conq-filtro${ativo ? ' ativo' : ''}" ${attr}="${id}" aria-pressed="${ativo}">${texto}</button>`;
  const filtros = `<div class="conq-filtros"><div class="faz-conq-filtros" role="group" aria-label="De onde">`
    + botao('data-conq-lado', '', 'Cassino e fazenda', !lado) + LADOS.map(l => botao('data-conq-lado', l.id, l.nome, lado === l.id)).join('')
    + `</div><div class="faz-conq-filtros" role="group" aria-label="Quais">`
    + Object.entries(nomes).map(([id, texto]) => botao('data-conq-mostra', id, texto, filtro === id)).join('') + '</div></div>';

  const quem = (l, c) => {
    if (outro) return `<div class="conq-quem dupla">${[eu, outro].map(p => {
      const ok = fez(p, l, c.id);
      return `<span class="conq-par${ok ? ' ok' : ''}">${avatar(p, 'conq-av')}${nome(p)}<b>${ok ? '✓' : '—'}</b></span>`;
    }).join('')}</div>`;
    const donos = [eu, ...amigos].filter(p => fez(p, l, c.id));
    if (!donos.length) return '<div class="conq-quem"><small>Ninguém ainda</small></div>';
    return `<div class="conq-quem">${donos.map(p => `<span class="conq-dono${p.eu ? ' eu' : ''}">${avatar(p, 'conq-av')}${nome(p)}</span>`).join('')}</div>`;
  };
  const grupos = LADOS.filter(l => !lado || l.id === lado).flatMap(l => l.cats.map(cat => {
    const itens = l.itens.filter(c => c.cat === cat.id && MOSTRAR[filtro](fez(eu, l, c.id), outros.filter(p => fez(p, l, c.id)).length));
    if (!itens.length) return '';
    return `<h4 class="conq-grupo">${l.nome} · ${cat.nome}</h4><ul class="conq-grade">${itens.map(c => {
      const minha = fez(eu, l, c.id);
      return `<li class="conq-cartao${minha ? ' minha' : ''}" data-conq="${l.id}-${c.id}"><span class="conq-ic">${icone(l.id, c.id)}</span>`
        + `<div class="conq-txt"><strong>${c.nome}</strong><small>${c.desc}</small></div>${quem(l, c)}</li>`;
    }).join('')}</ul>`;
  })).join('');
  return pessoas + resumo + filtros + (grupos || '<p class="cassino-vazio">Nenhuma conquista nesse filtro.</p>');
}
