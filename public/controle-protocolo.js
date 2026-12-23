// Mensagens do "passar o controle". O teletela-controle.exe (native/controle) lê o mesmo formato:
// [tipo u8][dados], tudo little-endian. Funções puras, sem DOM, pra dar pra testar no Node.
export const TIPO = { PAD: 1, TECLA: 2, MOUSE: 3, MOUSE_REL: 4, BOTAO: 5, RODA: 6, SOLTAR: 7, VIVO: 8 };
const TAMANHO = { 1: 15, 2: 3, 3: 5, 4: 5, 5: 3, 6: 5, 7: 1, 8: 1 };

// KeyboardEvent.code -> scancode (set 1). Vale a posição da tecla, então ABNT e US se entendem.
// A tecla Windows fica de fora de propósito. +0x100 = estendida.
const linha = (inicio, nomes) => nomes.split(' ').map((nome, i) => [nome, inicio + i]);
export const SCANCODES = Object.fromEntries([
  ...linha(0x01, 'Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace Tab'),
  ...linha(0x10, 'KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Enter ControlLeft'),
  ...linha(0x1E, 'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backquote ShiftLeft Backslash'),
  ...linha(0x2C, 'KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight NumpadMultiply AltLeft Space CapsLock'),
  ...linha(0x3B, 'F1 F2 F3 F4 F5 F6 F7 F8 F9 F10'),
  ...linha(0x47, 'Numpad7 Numpad8 Numpad9 NumpadSubtract Numpad4 Numpad5 Numpad6 NumpadAdd Numpad1 Numpad2 Numpad3 Numpad0 NumpadDecimal'),
  ['ScrollLock', 0x46], ['IntlBackslash', 0x56], ['F11', 0x57], ['F12', 0x58], ['IntlRo', 0x73], ['NumpadComma', 0x7E],
  ['NumLock', 0x145], ['NumpadEnter', 0x11C], ['ControlRight', 0x11D], ['NumpadDivide', 0x135], ['PrintScreen', 0x137], ['AltRight', 0x138],
  ['Home', 0x147], ['ArrowUp', 0x148], ['PageUp', 0x149], ['ArrowLeft', 0x14B], ['ArrowRight', 0x14D], ['End', 0x14F],
  ['ArrowDown', 0x150], ['PageDown', 0x151], ['Insert', 0x152], ['Delete', 0x153]
]);

const limite = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
function pacote(tipo, escrever) {
  const dados = new DataView(new ArrayBuffer(TAMANHO[tipo]));
  dados.setUint8(0, tipo);
  escrever?.(dados);
  return new Uint8Array(dados.buffer);
}

export function pacoteTecla(code, desce) {
  const codigo = SCANCODES[code];
  if (!codigo) return null;
  return pacote(TIPO.TECLA, d => { d.setUint8(1, codigo & 0xFF); d.setUint8(2, (desce ? 1 : 0) | (codigo & 0x100 ? 2 : 0)); });
}
// x e y de 0 a 1 dentro da imagem
export const pacoteMouse = (x, y) => pacote(TIPO.MOUSE, d => { d.setUint16(1, limite(x * 65535, 0, 65535), true); d.setUint16(3, limite(y * 65535, 0, 65535), true); });
export const pacoteMouseRel = (dx, dy) => pacote(TIPO.MOUSE_REL, d => { d.setInt16(1, limite(dx, -32767, 32767), true); d.setInt16(3, limite(dy, -32767, 32767), true); });
export const pacoteBotao = (botao, desce) => botao >= 0 && botao <= 4 ? pacote(TIPO.BOTAO, d => { d.setUint8(1, botao); d.setUint8(2, desce ? 1 : 0); }) : null;
// O navegador conta a roda pra baixo como positiva; o Windows, pra cima.
export const pacoteRoda = (dy, dx) => pacote(TIPO.RODA, d => { d.setInt16(1, limite(-dy, -1200, 1200), true); d.setInt16(3, limite(dx, -1200, 1200), true); });
export const pacoteSoltar = () => pacote(TIPO.SOLTAR);
export const pacoteVivo = () => pacote(TIPO.VIVO);

// Ordem dos botões no "standard gamepad" -> bits do controle de Xbox (6 e 7 são gatilhos)
const BITS = [0x1000, 0x2000, 0x4000, 0x8000, 0x0100, 0x0200, 0, 0, 0x0020, 0x0010, 0x0040, 0x0080, 0x0001, 0x0002, 0x0004, 0x0008, 0x0400];
export function pacotePad(pad, seq) {
  return pacote(TIPO.PAD, d => {
    let botoes = 0;
    BITS.forEach((bit, i) => { if (pad?.buttons[i]?.pressed) botoes |= bit; });
    d.setUint16(1, botoes, true);
    d.setUint8(3, limite((pad?.buttons[6]?.value || 0) * 255, 0, 255));
    d.setUint8(4, limite((pad?.buttons[7]?.value || 0) * 255, 0, 255));
    [0, 1, 2, 3].forEach(i => d.setInt16(5 + i * 2, limite((pad?.axes[i] || 0) * (i % 2 ? -32767 : 32767), -32767, 32767), true)); // Y é invertido
    d.setUint16(13, seq & 0xFFFF, true);
  });
}

// Confere o que chegou do amigo antes de repetir no PC: tipo certo, tamanho certo e só o que foi liberado.
export function pacoteValido(dados, { teclado = false } = {}) {
  if (!(dados instanceof Uint8Array) || TAMANHO[dados[0]] !== dados.length) return false;
  return teclado || [TIPO.PAD, TIPO.SOLTAR, TIPO.VIVO].includes(dados[0]);
}
// O canal do controle não garante ordem: um estado velho não pode desfazer o novo.
export const seqDe = dados => dados[13] | dados[14] << 8;
export const maisNovo = (seq, anterior) => anterior === null || ((seq - anterior) & 0xFFFF) - 1 < 0x7FFF && seq !== anterior;

// Onde o mouse está na imagem, descontando as faixas pretas (object-fit: contain)
export function pontoNaImagem(x, y, caixa, largura, altura) {
  if (!largura || !altura || !caixa.width || !caixa.height) return null;
  const escala = Math.min(caixa.width / largura, caixa.height / altura), w = largura * escala, h = altura * escala;
  const px = (x - caixa.left - (caixa.width - w) / 2) / w, py = (y - caixa.top - (caixa.height - h) / 2) / h;
  return { x: Math.max(0, Math.min(1, px)), y: Math.max(0, Math.min(1, py)), dentro: px >= 0 && px <= 1 && py >= 0 && py <= 1 };
}
