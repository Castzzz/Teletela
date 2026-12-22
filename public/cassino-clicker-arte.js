// Ícones em pixel do cassino (16×16, uma letra por pixel), virados SVG na hora: nítidos em
// qualquer escala e sem arquivo. Paleta Endesga 32, a mesma do Slot Machine Kit (Mulato) dos
// rolos. As peças grandes do salão continuam sendo as artes de cassino-local.
const COR = {
  k: '#181425', w: '#ffffff', g: '#c0cbdc', G: '#8b9bb4', d: '#5a6988',
  y: '#fee761', o: '#feae34', O: '#f77622', r: '#e43b44', R: '#a22633',
  p: '#b55088', P: '#68386c', l: '#f6757a', b: '#0099db', B: '#124e89', c: '#2ce8f5',
  e: '#63c74d', E: '#3e8948', n: '#b86f50', N: '#743f39', s: '#e8b796',
};

const DESENHOS = {
  caca: [
    '...kkkkkkkkk....', '..kyyyyyyyyyk...', '..kyrryyyrryk...', '..kkkkkkkkkkk.r.',
    '..kOOOOOOOOOk.r.', '..kOkkkkkkkOk.k.', '..kOkwkwkwkOk.k.', '..kOkrkykrkOkkk.',
    '..kOkwkwkwkOk...', '..kOkkkkkkkOk...', '..kOOOOOOOOOk...', '..kOOOkkkOOOk...',
    '..kOOOOOOOOOk...', '..kRRRRRRRRRk...', '..kRRRRRRRRRk...', '..kkkkkkkkkkk...',
  ],
  roleta: [
    '.....kkkkkk.....', '...kkRrRrRrkk...', '..kRrRrRrRrRrk..', '.krRkkkkkkkkRrk.',
    '.kRrkNNNNNNkrRk.', 'kRrkNNnnnnNNkrRk', 'krRkNnyyyynNkRrk', 'kRrkNnyooynNkrRk',
    'krRkNnyooynNkRrk', 'kRrkNnyyyynNkrRk', 'krRkNNnnnnNNkRrk', '.kRrkNNNNNNkrRk.',
    '.krRkkkkkkkkRrk.', '..kRrRrRrRrRrk..', '...kkRrRrRrkk...', '.....kkkkkk.....',
  ],
  vinte: [
    '..kkkkkkkkkkk...', '..kwwwwwwwwwkk..', '..kwrwwwwwwwkGk.', '..krwrwwwwwwkGk.',
    '..krrrwwwwwwkGk.', '..krwrwwwwwwkGk.', '..kwwwwwwwwwkGk.', '..kwwwrwwrwwkGk.',
    '..kwwrrrrrrwkGk.', '..kwwrrrrrrwkGk.', '..kwwwrrrrwwkGk.', '..kwwwwrrwwwkGk.',
    '..kwwwwwwwwwkGk.', '..kwwwwwwwrwkGk.', '..kwwwwwwwwwkk..', '..kkkkkkkkkkk...',
  ],
  mesadados: [
    '................', '.kkkkkkk........', '.kwwwwwk........', '.kwkwwwk........',
    '.kwwkwwk........', '.kwwwkwk........', '.kwwwwwk.kkkkkkk', '.kgggggk.krrrrrk',
    '.kkkkkkk.krwrwrk', '.........krrrrrk', '.........krwrwrk', '.........krrrrrk',
    '.........kRRRRRk', '.........kkkkkkk', '.EEEEEEEEEEEEEE.', '................',
  ],
  domino: [
    '................', '................', '.kkkkkkkkkkkkkk.', '.kwwwwwkwwwwwwk.',
    '.kwkwwwkwkwwkwk.', '.kwwwwwkwwwwwwk.', '.kwwwkwkwkwwkwk.', '.kwwwwwkwwwwwwk.',
    '.kggggggggggggk.', '.kkkkkkkkkkkkkk.', '.....kwwwwwk....', '.....kwwkwwk....',
    '.....kwwwwwk....', '.....kkkkkkk....', '................', '................',
  ],
  truco: [
    '......kkkkkkk...', '.kkkkkkwwwwwk...', '.kwwwwwkwwrwk...', '.kwkwwwkwrrrk...',
    '.kkkkwwkwrrrk...', '.kwkwwwkwwrwk...', '.kwkwwwkwwwwkk..', '.kwwwwwkwwwwwk..',
    '.kwwwwwkkkkkkk..', '.kwwwwkyyyyyyk..', '.kkkkkkyrwwryk..', '......kyrwwryk..',
    '......kyyyyyyk..', '......kkkkkkkk..', '................', '................',
  ],
  sinuca: [
    '.............kk.', '....kkkkkk..ksk.', '..kkddddddkksk..', '..kddkkkkkkskk..',
    '.kdkkkkkkkskkkk.', '.kdkkkwwwwkkkkk.', 'kdkkkwwkkwwkkkkk', 'kdkkkwwkkwwkkkkk',
    'kkkkkkwwwwkkkkkk', 'kkkkkwwkkwwkkkkk', 'kkkkkwwkkwwkkkkk', '.kkkkkwwwwkkkkk.',
    '.kNkkkkkkkkkkkk.', '.kNkkkkkkkkkkk..', 'kNk.kkkkkkkk....', 'kk....kkkk......',
  ],
  poker: [
    '.....kkkkkk.....', '...kkrrwwrrkk...', '..krrrrwwrrrrk..', '.krrrkkkkkkrrrk.',
    '.kwwkwwkkwwkwwk.', 'krrrkwkkkkwkrrrk', 'krrrkkkkkkkkrrrk', 'kwwwkkkkkkkkkwww',
    'kwwwkwwkkwwkwwwk', 'krrrkwkkkkwkrrrk', '.krrkwwwwwwkrrk.', '.krrrkkkkkkrrrk.',
    '..krrrrwwrrrrk..', '...kkrrwwrrkk...', '.....kkkkkk.....', '................',
  ],
  cavalos: [
    '......kk........', '.....knnk.......', '....knnnnkk.....', '...knnnnnnnk....',
    '..knnknnnnnNk...', '.knnnnnnnnnNNk..', 'knnnnnnnnnnNNk..', 'kNnnkkknnnnNNNk.',
    '.kkk...knnnNNNk.', '.......knnnNNNNk', '......knnnnNNNNk', '......knnnnNNNNk',
    '.....knnnnnNNNNk', '.....kNNNNNNNNNk', '.....kkkkkkkkkkk', '................',
  ],
  bacara: [
    '................', '.kkkkkkk........', '.kwwwwwk........', '.kwrwwwk........',
    '.kwwwwwkkkkkkk..', '.kwwrwwkyyyyyk..', '.kwwwwwkywwwyk..', '.kwwwwwkywkwyk..',
    '.kwwwwwkywwwyk..', '.kwwwrwkywkwyk..', '.kkkkkkkywwwyk..', '.......kyyyyyk..',
    '.......kkkkkkk..', '................', '.EEEEEEEEEEEEEE.', '................',
  ],
  fiado: [
    '..kkkkkkkkkkk...', '..kssssssssskk..', '..kskkkkskkskk..', '..kssssssssskk..',
    '..kskkkskkkskk..', '..kssssssssskk..', '..kskkkkkskskk..', '..kssssssssskk..',
    '..kskkskkkkskk..', '..kssssssssskk..', '..kssssrrrrskk..', '..krrssrwwrskk..',
    '..kssssrrrrskk..', '..kssssssssskk..', '..kNNNNNNNNNkk..', '..kkkkkkkkkkk...',
  ],
  trapaceiro: [
    '.....kkkkkk.....', '....kPPPPPPk....', '....kPPPPPPk....', '..kkkkkkkkkkkk..',
    '...kssssssssk...', '..kkkkkskkkkkk..', '..kkwwkkkwwkkk..', '..kkkkkskkkkkk..',
    '...kssssssssk...', '...kssskkkssk...', '....kssssssk....', '...kkkkkkkkkk...',
    '..kPPPkwwkPPPk..', '..kPPPPkkPPPPk..', '..kPPPPkkPPPPk..', '..kkkkkkkkkkkk..',
  ],
  azarao: [
    '....kkk.kkk.....', '...keeekeeek....', '..keeeeEeeeek...', '..keeeeEeeeek...',
    '...keeEEEeek....', '..kkkEEEEEkkk...', '.keeeEEEEEeeek..', '.keeeeEEEeeeek..',
    '.keeeekEkeeeek..', '..keeekEkeeek...', '...kkk.kEkkk....', '.......kEk......',
    '........kEk.....', '........kEk.....', '.........kk.....', '................',
  ],
  pokervip: [
    '................', '................', '......kkkkk.....', '......koook.....',
    '......kyyyk.....', '......koookkkkkk', '......kyyykkPPPk', '.kkkkkkoookkpppk',
    '.krrrkkyyykkPPPk', '.kwwwkkoookkpppk', '.krrrkkyyykkPPPk', '.kwwwkkoookkpppk',
    '.krrrkkyyykkPPPk', '.kwwwkkoookkpppk', '.kkkkkkkkkkkkkkk', '................',
  ],
  baleia: [
    '................', '................', '................', '..........k.k...',
    '...........k....', '.....kkkkkkk..kk', '...kkbbbbbbbkkbk', '..kbbbbbbbbbbbbk',
    '.kbkbbbbbbbbbbbk', '.kbbbbbbbbbbbbbk', '.kcccbbbbbbbbbbk', '..kcccccbbbbbbk.',
    '...kkcccccckkk..', '.....kkkkkk.....', '................', '................',
  ],
  fiscal: [
    '................', '...kkkkkkkkkk...', '...kwwwwwwwwk...', '...kwkkkkkkwk...',
    '...kwwwwwwwwk...', '...kwkkkkwwwk...', '...kwwwwwwwwk...', '...kwkkkkkkwk...',
    '...kwwwwwwwwk...', '...kwkkkwrrwk...', '...kwwwwwrrwk...', '...kwwwwwwwwk...',
    '...kwwwwwwwwk...', '...kwkwkwkwkk...', '....k.k.k.k.k...', '................',
  ],
  fs: [
    '.....kkkkkk.....', '...kkooooookk...', '..kooyyyyyyook..', '.koyyyyOyyyyyok.',
    '.koyyOOOOOyyyok.', 'koyyOyyOyyyyyyok', 'koyyOyyOyyyyyyok', 'koyyyOOOOOyyyyok',
    'koyyyyyOyyOyyyok', 'koyyyyyOyyOyyyok', '.koyOOOOOyyyyok.', '.koyyyyOyyyyyok.',
    '.koOyyyyyyyyOok.', '..kOOooooooOOk..', '...kkOOOOOOkk...', '.....kkkkkk.....',
  ],
  cadeado: [
    '................', '.....kkkkkk.....', '....kGGGGGGk....', '...kGkkkkkkGk...',
    '...kGk....kGk...', '...kGk....kGk...', '..kkkkkkkkkkkk..', '..kooooooooook..',
    '..koyyyyyyyyok..', '..koyyykkyyyok..', '..koyyykkyyyok..', '..koyyyykyyyok..',
    '..koyyyyyyyyok..', '..kOOOOOOOOOOk..', '..kkkkkkkkkkkk..', '................',
  ],
  gerente: [
    '.....kkkkkk.....', '....kNNNNNNk....', '...kNNNNNNNNk...', '...kssssssssk...',
    '...kskssskssk...', '...kssssssssk...', '....ksskkssk....', '.....kssssk.....',
    '...kkkkwwkkkk...', '..kkkkkwwkkkkk..', '.kkkkkkrrkkkkkk.', '.kkkkkkrrkkkkkk.',
    '.kkkkkkrrkkkkkk.', '.kkkkkkkkkkkkkk.', '.kkkkkkkkkkkkkk.', '................',
  ],
  trevo: [
    '................', '....kkk..kkk....', '...keeek.keeek..', '...keEeekkeeEek.',
    '...keeEeeeeEeek.', '....keeEeeEeek..', '.kkk.keeeeeek...', 'keeekkeeEeeekkk.',
    'keEeeeeEEEeeeeek', 'keeEeeeEeEeeEeek', '.keeeeEekkeeeek.', '..kkkkEk..kkkk..',
    '......kEk.......', '.......kEk......', '........kk......', '................',
  ],
  dedo: [
    '......kk........', '.....kssk.......', '.....kssk.......', '.....ksskkk.....',
    '.....ksskssk....', '..kk.ksskssskk..', '.kssksssssssssk.', '.kssssssssssssk.',
    '..ksssssssssssk.', '..ksssssssssssk.', '...ksssssssssk..', '...ksssssssssk..',
    '....kssssssssk..', '....kkkkkkkkkk..', '....kbbbbbbbbk..', '....kkkkkkkkkk..',
  ],
  trofeu: [
    '................', '...kkkkkkkkkk...', '.kkkoyyyyyyokkk.', '.koykyyyyyykyok.',
    '.kokkyyyyyykkok.', '.kookywyOyykook.', '..kkkyyOOyykkk..', '....koyyyyok....',
    '.....koyyok.....', '......kOOk......', '......kOOk......', '.....koyyok.....',
    '....koooooook...', '...kNNNNNNNNNk..', '...kkkkkkkkkkk..', '................',
  ],
};
// Roleta VIP: a roleta de sempre em roxo e ouro.
DESENHOS.roletavip = DESENHOS.roleta.map(l => l.replace(/R/g, 'P').replace(/r/g, 'p').replace(/N/g, 'O').replace(/n/g, 'o'));

const cacheSvg = new Map();
// Caixa de pixels → SVG. "tam" é o lado em px na tela.
export function sprite(id, tam = 32, classe = 'ck-px') {
  const chave = `${id}|${tam}|${classe}`;
  if (cacheSvg.has(chave)) return cacheSvg.get(chave);
  const linhas = DESENHOS[id] || DESENHOS.cadeado;
  let rects = '';
  linhas.forEach((linha, y) => {
    // junta pixels iguais vizinhos num retângulo só
    for (let x = 0; x < 16;) {
      const ch = linha[x];
      let fim = x + 1;
      while (fim < 16 && linha[fim] === ch) fim++;
      if (COR[ch]) rects += `<rect x="${x}" y="${y}" width="${fim - x}" height="1" fill="${COR[ch]}"/>`;
      x = fim;
    }
  });
  const svg = `<svg class="${classe}" viewBox="0 0 16 16" width="${tam}" height="${tam}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  cacheSvg.set(chave, svg);
  return svg;
}
export const temDesenho = id => Object.hasOwn(DESENHOS, id);

// Símbolos dos rolos (Slot Machine Kit, licença livre): id das regras → arquivo.
const ARQ_SIMBOLO = { cereja: 'cherry', limao: 'lemon', sino: 'bell', bar: 'bar', sete: 'seven' };
export const simbolo = s => `cassino/clicker/sym_${ARQ_SIMBOLO[s] || 'seven'}.png`;
