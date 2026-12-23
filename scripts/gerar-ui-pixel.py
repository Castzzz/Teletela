#!/usr/bin/env python3
"""Gera o kit de UI 100% Pixel Art 9-slice (PNGs) e ícones 16x16 para o Cassino e Fazenda do Teletela.
Paleta coesa com Endesga 32 (mesma das artes do jogo), contorno escuro nítido, cantos em escadinha
de pixel e versão prensada (*-press.png) para botões físicos reais."""
from pathlib import Path
import struct, zlib

OUT = Path(__file__).resolve().parent.parent / 'public' / 'cassino' / 'ui'
OUT.mkdir(parents=True, exist_ok=True)


def save_png(path, w, h, rows):
    """Salva matriz rows[y][x] = (r, g, b, a) em PNG RGBA puro (zero dependências)."""
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
    raw = b''.join(b'\x00' + b''.join(bytes(px) for px in row) for row in rows)
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    path.write_bytes(png)


def new_grid(w, h, fill=(0, 0, 0, 0)):
    return [[fill for _ in range(w)] for _ in range(h)]


def hex_rgba(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


OUTLINE = hex_rgba('#120e16')
TRANSP = (0, 0, 0, 0)


def make_button_9slice(name, top_hi, body, body_low, lip, lip_dark, rivet=None):
    """Cria botão 24x24 9-slice (slice=6) normal e prensado (-press)."""
    for pressed in (False, True):
        w, h = 24, 24
        px = new_grid(w, h, TRANSP)
        # Quando prensado, a face desce 2px e some o lábio inferior
        y_off = 2 if pressed else 0
        for y in range(h):
            for x in range(w):
                # 1px transparente nos 4 cantos (escadinha pixel art!)
                if (x in (0, w - 1) and y in (0, h - 1)):
                    continue
                if pressed and y < 2:
                    continue
                # Contorno externo de 1px em escadinha
                on_border = (
                    y == y_off or y == h - 1 or x == 0 or x == w - 1
                    or (x in (1, w - 2) and y in (y_off + 1, h - 2))
                )
                if on_border:
                    px[y][x] = OUTLINE
                    continue
                # Dentro do botão
                inner_top = y_off + 1
                inner_bot = h - 2
                if not pressed:
                    if y >= inner_bot - 2:
                        px[y][x] = lip_dark if y == inner_bot else lip
                    elif y == inner_top:
                        px[y][x] = top_hi
                    elif y == inner_top + 1 and x in (1, 2, w - 3, w - 2):
                        px[y][x] = top_hi
                    elif x == 1:
                        px[y][x] = top_hi if y < inner_bot - 3 else lip
                    elif x == w - 2:
                        px[y][x] = lip
                    else:
                        px[y][x] = body if y < (inner_top + inner_bot) // 2 + 1 else body_low
                else:
                    if y == inner_top:
                        px[y][x] = lip_dark
                    elif x in (1, w - 2) or y == inner_bot:
                        px[y][x] = lip
                    else:
                        px[y][x] = body_low
        if rivet and not pressed:
            for rx, ry in ((3, 3), (w - 4, 3), (3, h - 6), (w - 4, h - 6)):
                px[ry][rx] = rivet
        suffix = '-press' if pressed else ''
        save_png(OUT / f'bt-{name}{suffix}.png', w, h, px)


def make_panel_9slice(name, frame_hi, frame_mid, frame_dark, bg, bg_alt=None, rivet=None, size=32):
    """Cria moldura 9-slice 32x32 (slice=8) com cantos chanfrados, borda dupla e rebites/pregos."""
    px = new_grid(size, size, TRANSP)
    for y in range(size):
        for x in range(size):
            corner_dist = min(x, size - 1 - x) + min(y, size - 1 - y)
            if corner_dist < 2:
                continue
            if corner_dist == 2 or x in (0, size - 1) or y in (0, size - 1):
                px[y][x] = OUTLINE
                continue
            d = min(x, size - 1 - x, y, size - 1 - y)
            if d == 1:
                px[y][x] = frame_hi if (y < 4 or x < 4) else frame_dark
            elif d == 2:
                px[y][x] = frame_mid
            elif d == 3:
                px[y][x] = frame_dark if (y < 5 or x < 5) else frame_hi
            elif d == 4:
                px[y][x] = OUTLINE
            else:
                if bg_alt and ((x + y) % 4 == 0 and y % 2 == 0):
                    px[y][x] = bg_alt
                else:
                    px[y][x] = bg
    if rivet:
        for rx, ry in ((3, 3), (size - 4, 3), (3, size - 4), (size - 4, size - 4)):
            px[ry][rx] = rivet
    save_png(OUT / f'painel-{name}.png', size, size, px)


def make_card_9slice(name, border_hi, border_mid, border_dark, bg):
    """Placa 24x24 (slice=6) mais fina para cards de jogos, upgrades e chips."""
    size = 24
    px = new_grid(size, size, TRANSP)
    for y in range(size):
        for x in range(size):
            if x in (0, size - 1) and y in (0, size - 1):
                continue
            if x in (0, size - 1) or y in (0, size - 1) or (x in (1, size - 2) and y in (1, size - 2)):
                px[y][x] = OUTLINE
                continue
            d = min(x, size - 1 - x, y, size - 1 - y)
            if d == 1:
                px[y][x] = border_hi if (y == 1 or x == 1) else border_dark
            elif d == 2:
                px[y][x] = border_mid
            else:
                px[y][x] = bg
    save_png(OUT / f'card-{name}.png', size, size, px)


def draw_icon(name, grid, palette, flip_x=False):
    """Desenha ícone 16x16 a partir de uma matriz ASCII 16x16."""
    px = new_grid(16, 16, TRANSP)
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if ch != '.' and ch in palette:
                tx = 15 - x if flip_x else x
                px[y][tx] = palette[ch]
    save_png(OUT / f'ic-{name}.png', 16, 16, px)


# ---- 1. Botões 9-slice ----
make_button_9slice(
    'ouro',
    top_hi=hex_rgba('#fff099'), body=hex_rgba('#f4b434'), body_low=hex_rgba('#e0961e'),
    lip=hex_rgba('#b26812'), lip_dark=hex_rgba('#6e3a09'),
)
make_button_9slice(
    'verde',
    top_hi=hex_rgba('#9ef078'), body=hex_rgba('#47a844'), body_low=hex_rgba('#358a38'),
    lip=hex_rgba('#23632b'), lip_dark=hex_rgba('#143d1c'),
)
make_button_9slice(
    'madeira',
    top_hi=hex_rgba('#c98e54'), body=hex_rgba('#945c2c'), body_low=hex_rgba('#7d4920'),
    lip=hex_rgba('#5a3214'), lip_dark=hex_rgba('#381d0a'),
    rivet=hex_rgba('#e6c278'),
)
make_button_9slice(
    'ardosia',
    top_hi=hex_rgba('#597468'), body=hex_rgba('#31473e'), body_low=hex_rgba('#263831'),
    lip=hex_rgba('#1a2822'), lip_dark=hex_rgba('#0f1915'),
)
make_button_9slice(
    'ardosia-claro',
    top_hi=hex_rgba('#ffffff'), body=hex_rgba('#e8dcc4'), body_low=hex_rgba('#d8c7a8'),
    lip=hex_rgba('#b09973'), lip_dark=hex_rgba('#7a6544'),
)
make_button_9slice(
    'azul',
    top_hi=hex_rgba('#8cb8ff'), body=hex_rgba('#426ec9'), body_low=hex_rgba('#3156ad'),
    lip=hex_rgba('#223c80'), lip_dark=hex_rgba('#152654'),
)
make_button_9slice(
    'vermelho',
    top_hi=hex_rgba('#ff8c8c'), body=hex_rgba('#d93b44'), body_low=hex_rgba('#b82834'),
    lip=hex_rgba('#851a26'), lip_dark=hex_rgba('#520d17'),
)
make_button_9slice(
    'apagado',
    top_hi=hex_rgba('#4a5450'), body=hex_rgba('#2b3330'), body_low=hex_rgba('#232a27'),
    lip=hex_rgba('#181d1b'), lip_dark=hex_rgba('#101412'),
)

# ---- 2. Painéis & Cards 9-slice ----
make_panel_9slice(
    'cassino',
    frame_hi=hex_rgba('#f0be52'), frame_mid=hex_rgba('#b57c22'), frame_dark=hex_rgba('#69410d'),
    bg=hex_rgba('#15221d'), bg_alt=hex_rgba('#192822'), rivet=hex_rgba('#fff099'),
)
make_panel_9slice(
    'cassino-claro',
    frame_hi=hex_rgba('#e8b854'), frame_mid=hex_rgba('#b88128'), frame_dark=hex_rgba('#784f12'),
    bg=hex_rgba('#f3ead6'), bg_alt=hex_rgba('#ece1c8'), rivet=hex_rgba('#fff4b8'),
)
make_panel_9slice(
    'fazenda',
    frame_hi=hex_rgba('#b87c44'), frame_mid=hex_rgba('#7a4b23'), frame_dark=hex_rgba('#45270f'),
    bg=hex_rgba('#241810'), bg_alt=hex_rgba('#2a1c13'), rivet=hex_rgba('#e0b868'),
)
make_panel_9slice(
    'fazenda-claro',
    frame_hi=hex_rgba('#d4985a'), frame_mid=hex_rgba('#965e2d'), frame_dark=hex_rgba('#5c3615'),
    bg=hex_rgba('#f7ecd4'), bg_alt=hex_rgba('#efe1c4'), rivet=hex_rgba('#ffe8a3'),
)

make_card_9slice('jogo', hex_rgba('#425e52'), hex_rgba('#2b4037'), hex_rgba('#192620'), hex_rgba('#17241f'))
make_card_9slice('jogo-pode', hex_rgba('#f5c95c'), hex_rgba('#b88022'), hex_rgba('#6e460e'), hex_rgba('#1d2e26'))
make_card_9slice('jogo-claro', hex_rgba('#ffffff'), hex_rgba('#cbb896'), hex_rgba('#9c8662'), hex_rgba('#fbf4e4'))
make_card_9slice('jogo-pode-claro', hex_rgba('#fff099'), hex_rgba('#d49524'), hex_rgba('#8a580e'), hex_rgba('#fffaf0'))
make_card_9slice('placar', hex_rgba('#6b8578'), hex_rgba('#33473e'), hex_rgba('#1b2621'), hex_rgba('#0d1411'))

# ---- 3. Ícones Pixel Art 16x16 ----
P = {
    'K': OUTLINE,
    'W': hex_rgba('#fffaf0'),
    'G': hex_rgba('#f5c23b'),
    'Y': hex_rgba('#fff099'),
    'O': hex_rgba('#b86e14'),
    'R': hex_rgba('#e43b44'),
    'D': hex_rgba('#8f1d2c'),
    'E': hex_rgba('#5ac54f'),
    'L': hex_rgba('#9ef078'),
    'F': hex_rgba('#2d7a36'),
    'B': hex_rgba('#9c6230'),
    'M': hex_rgba('#633a18'),
    'C': hex_rgba('#44e5d8'),
    'S': hex_rgba('#b8c4be'),
    'A': hex_rgba('#687872'),
}

# ic-cassino: ficha de cassino vermelha/ouro com brilho
draw_icon('cassino', [
    '....KKKKKKKK....',
    '..KKRRWWGGRRKK..',
    '.KRRYGGGGGGYRRK.',
    '.KRGGRRRRRRGGRK.',
    'KRWRRGGGGGGWRWRK',
    'KRYRGYGGGGYGRYRK',
    'KGRRGGWWWWGGRRGK',
    'KGRRGGWYYWGGRRGK',
    'KGRRGGWYYWGGRRGK',
    'KGRRGGWWWWGGRRGK',
    'KRYRGGGGGGGGRYRK',
    'KRWRRGGGGGGRRWRK',
    '.KRGGRRRRRRGGRK.',
    '.KDRRGGGGGGGRDK.',
    '..KKDDWWGGDDKK..',
    '....KKKKKKKK....',
], P)

# ic-fazenda: broto verde com terra
draw_icon('fazenda', [
    '................',
    '.........KKKK...',
    '..KKKK..KLLLEK..',
    '.KLLLEKKLEEEFK..',
    '.KLEEEFLEFFKK...',
    '..KKEEFFKKK.....',
    '....KKKEK.......',
    '.......KEK......',
    '.......KEK......',
    '.......KFK......',
    '....KKKKKKKK....',
    '..KKBBBBBBBBKK..',
    '.KBBMMBBBBMMBBK.',
    '.KBMMMMMMMMMMBK.',
    '..KKKKKKKKKKKK..',
    '................',
], P)

# ic-amigos: dois bonecos pixel art
draw_icon('amigos', [
    '................',
    '...KKKK..KKKK...',
    '..KWWWWKKYYYYK..',
    '..KWKWKWWKYKYK..',
    '..KWWWWKKYYYYK..',
    '...KKKK..KKKK...',
    '..KKKKK..KKKKK..',
    '.KEEEEEKKGGGGGK.',
    '.KELFFEKGGYOGGK.',
    '.KEEEEEKGGGGGGK.',
    '.KFFFFFKOOOOOOK.',
    '..KKKKK..KKKKK..',
    '..KBBBK..KBBBK..',
    '..KMMMK..KMMMK..',
    '..KKKKK..KKKKK..',
    '................',
], P)

# ic-loja: toldo de loja listrado vermelho/branco + balcão dourado
draw_icon('loja', [
    '................',
    '..KKKKKKKKKKKK..',
    '.KRRWWWRRWWWRRK.',
    'KRRRWWWRRWWWRRRK',
    'KDDDWWWDWWWRDDDK',
    'KKKKKKKKKKKKKKKK',
    '.KGGGGGGGGGGGGK.',
    '.KGYGGWWWWGGYGK.',
    '.KGGGGWCCWGGGGK.',
    '.KGGGGWCCWGGGGK.',
    '.KGGGGWWWWGGGGK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBMMBBBBMMBBK.',
    '.KMMMMMMMMMMMMK.',
    '.KKKKKKKKKKKKKK.',
    '................',
], P)

# ic-editar: martelo/ferramenta pixel art
draw_icon('editar', [
    '................',
    '......KKKKKK....',
    '.....KSSSSSSK...',
    '....KSWWSSSSAK..',
    '....KSSSSAASAK..',
    '.....KKKKKAAK...',
    '........KBBK....',
    '.......KBBMK....',
    '......KBBMK.....',
    '.....KBBMK......',
    '....KBBMK.......',
    '...KBBMK........',
    '..KBBMK.........',
    '..KMMK..........',
    '...KK...........',
    '................',
], P)

# ic-som: nota musical pixel art dourada
draw_icon('som', [
    '................',
    '.......KKKKKKK..',
    '......KYYYYYYYK.',
    '......KGGGGGGGK.',
    '......KGKKKKKGK.',
    '......KGK...KGK.',
    '......KGK...KGK.',
    '......KGK...KGK.',
    '......KGK..KKGK.',
    '...KKKKGK.KYYGK.',
    '..KYYGGGK.KGGOK.',
    '..KGGGGOK.KOOOK.',
    '..KOOOOOK..KKK..',
    '...KKKKK........',
    '................',
    '................',
], P)

# ic-coroa: coroa do império
draw_icon('coroa', [
    '................',
    '................',
    '.......KK.......',
    '.KK...KYYK...KK.',
    'KYYK..KGGK..KYYK',
    'KGGK.KGGGGK.KGGK',
    'KGGKKGGYYGGKKGGK',
    'KGGGGGRRRGGGGGGK',
    'KGGGGGRDRGGGGGGK',
    'KGGGGGGGGGGGGGGK',
    'KOOOOOOOOOOOOOOK',
    'KYYYYYYYYYYYYYYK',
    'KOOOOOOOOOOOOOOK',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................',
], P)

# ic-troca: setas de câmbio
draw_icon('troca', [
    '................',
    '.........KK.....',
    '.........KYK....',
    '..KKKKKKKKYYK...',
    '.KYYYYYYYYYYYK..',
    '.KGGGGGGGGGGGK..',
    '..KKKKKKKKGGK...',
    '.........KGK....',
    '....KK....KK....',
    '...KCK..........',
    '..KCCKKKKKKKK...',
    '.KCCCCCCCCCCCK..',
    '..KCCKKKKKKKK...',
    '...KCK..........',
    '....KK..........',
    '................',
], P)

# ic-seta-esq / ic-seta-dir
SETA_ESQ = [
    '................',
    '................',
    '........KK......',
    '.......KYYK.....',
    '......KYYGK.....',
    '.....KYYGGK.....',
    '....KYYGGGK.....',
    '...KYYGGGGK.....',
    '...KGGGGGGK.....',
    '....KGGGGOK.....',
    '.....KGGOK......',
    '......KGOK......',
    '.......KOK......',
    '........KK......',
    '................',
    '................',
]
draw_icon('seta-esq', SETA_ESQ, P)
draw_icon('seta-dir', SETA_ESQ, P, flip_x=True)

print(f'Gerados {len(list(OUT.glob("*.png")))} sprites pixel art em {OUT}')
