"""Gera barraquinha.png (64×56, 8×7 células de 8 px) pra cena da fazenda.
Combina o toldo listrado vermelho-e-creme do pacote Slates v.2 (Ivan Voirol, CC BY 4.0)
com estrutura/balcão de madeira na paleta da VectoRaith e itens em cima do balcão
(pão, ovo e queijo de public/cassino, Alex Kovacs, CC BY 4.0).
Uso: python3 -I scripts/barraquinha-fazenda.py <slates.png> public/cassino-local/fazenda public/cassino"""
import sys
from PIL import Image

slates_path = sys.argv[1]
pasta_faz = sys.argv[2]
pasta_cas = sys.argv[3] if len(sys.argv) > 3 else 'public/cassino'

sl = Image.open(slates_path).convert('RGBA')

# Paleta de contorno e madeira da VectoRaith (mesmo tom de celeiro/padaria/caixa-venda)
OUT = (61, 58, 58, 255)
OUT_TOLDO = (54, 46, 44, 255)
WOOD_DARK = (104, 68, 43, 255)
WOOD_MID = (146, 98, 59, 255)
WOOD_LIGHT = (183, 130, 81, 255)
WOOD_HI = (209, 161, 108, 255)
WOOD_PLANK = (164, 114, 69, 255)
WOOD_LINE = (118, 78, 48, 255)
BACK_DARK = (74, 52, 38, 255)
BACK_MID = (92, 65, 47, 255)

n_listras = 15  # 8 vermelhas + 7 creme, simétrico
tw = n_listras * 4 + 1  # 61 px
W, H = 64, 56
im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
px = im.load()

ox = (W - tw) // 2  # 1 px de respiro de cada lado
bx0, bx1 = ox + 4, ox + tw - 5
by_top = 15
by_balcao = H - 22  # y = 34
by_bot = H - 3      # y = 53

# 1) Sombra suave sob a base
for x in range(bx0 - 1, bx1 + 2):
    for y in range(H - 3, H):
        px[x, y] = (0, 0, 0, 52)

# 2) Parede traseira em ripas sombreadas dentro da barraca
for y in range(by_top, by_balcao):
    for x in range(bx0 + 3, bx1 - 2):
        cor = BACK_DARK if (x - bx0) % 6 == 0 else BACK_MID
        if y < by_top + 6:
            cor = (cor[0] - 14, cor[1] - 11, cor[2] - 9, 255)
        px[x, y] = cor

# 3) Postes laterais de madeira
for post_x in (bx0, bx1 - 4):
    for y in range(by_top, by_bot):
        px[post_x, y] = OUT
        px[post_x + 1, y] = WOOD_LIGHT
        px[post_x + 2, y] = WOOD_MID
        px[post_x + 3, y] = WOOD_DARK
        px[post_x + 4, y] = OUT
    for dx in (1, 2, 3):
        px[post_x + dx, by_bot] = OUT

# 4) Tampo do balcão
for x in range(bx0 - 1, bx1 + 2):
    px[x, by_balcao] = OUT
    px[x, by_balcao + 1] = WOOD_HI
    px[x, by_balcao + 2] = WOOD_LIGHT
    px[x, by_balcao + 3] = WOOD_PLANK
    px[x, by_balcao + 4] = OUT
for y in range(by_balcao, by_balcao + 5):
    px[bx0 - 1, y] = OUT
    px[bx1 + 1, y] = OUT

# 5) Frente do balcão em tábuas horizontais
for y in range(by_balcao + 5, by_bot):
    for x in range(bx0, bx1 + 1):
        if x == bx0 or x == bx1:
            px[x, y] = OUT
        elif x == bx0 + 1 or x == bx1 - 1:
            px[x, y] = WOOD_DARK
        elif x == bx0 + 2 or x == bx1 - 2:
            px[x, y] = WOOD_MID
        else:
            rel = y - (by_balcao + 5)
            if rel == 0:
                px[x, y] = WOOD_DARK
            elif rel % 4 == 3:
                px[x, y] = WOOD_LINE
            elif rel % 4 == 0:
                px[x, y] = WOOD_LIGHT
            else:
                px[x, y] = WOOD_PLANK
for x in range(bx0, bx1 + 1):
    px[x, by_bot] = OUT

# 6) Plaquinha de preço com moeda dourada na frente do balcão
pl_w, pl_h = 16, 9
pl_x = W // 2 - pl_w // 2
pl_y = by_balcao + 7
for y in range(pl_y, pl_y + pl_h):
    for x in range(pl_x, pl_x + pl_w):
        if x in (pl_x, pl_x + pl_w - 1) or y in (pl_y, pl_y + pl_h - 1):
            px[x, y] = OUT
        elif y == pl_y + 1:
            px[x, y] = (242, 232, 206, 255)
        else:
            px[x, y] = (224, 208, 174, 255)
for dx, dy in ((0, 1), (1, 0), (2, 0), (3, 1), (3, 2), (2, 3), (1, 3), (0, 2)):
    px[pl_x + 3 + dx, pl_y + 2 + dy] = (176, 114, 24, 255)
for dx in (1, 2):
    for dy in (1, 2):
        px[pl_x + 3 + dx, pl_y + 2 + dy] = (245, 197, 66, 255)
for dx in range(4):
    px[pl_x + 9 + dx, pl_y + 3] = (112, 82, 54, 255)
for dx in range(3):
    px[pl_x + 9 + dx, pl_y + 5] = (112, 82, 54, 255)

# 7) Mercadorias pousadas sobre o tampo (pão, ovo e queijo)
itens = [
    (f'{pasta_cas}/pastry_bread.png', bx0 + 6, by_balcao - 9, (12, 12)),
    (f'{pasta_cas}/eggs_brown.png', W // 2 - 6, by_balcao - 9, (12, 12)),
    (f'{pasta_cas}/cheese_gouda.png', bx1 - 17, by_balcao - 9, (12, 12)),
]
for caminho, ix, iy, sz in itens:
    ic = Image.open(caminho).convert('RGBA').resize(sz, Image.Resampling.BOX)
    ic.putalpha(ic.getchannel('A').point(lambda a: 255 if a >= 110 else 0))
    # sombrinha sutil de apoio no tampo
    for sx in range(ix + 2, ix + sz[0] - 2):
        px[sx, by_balcao + 1] = WOOD_MID
    im.alpha_composite(ic, (ix, iy))

# 8) Toldo listrado vermelho-e-creme do Slates (linha 7, cols 44.., 15 listras = 60 px)
toldo = sl.crop((44 * 32, 7 * 32, 44 * 32 + n_listras * 4, 7 * 32 + 17)).copy()
tpx = toldo.load()
for y in range(toldo.height):
    for x in range(toldo.width):
        r, g, b, a = tpx[x, y]
        if a == 0:
            continue
        if r < 28 and g < 28 and b < 28:
            tpx[x, y] = OUT_TOLDO
# limpa só o palito vertical preto da coluna 0 no recorte original do Slates
if toldo.height > 16 and tpx[0, 16] == OUT_TOLDO:
    tpx[0, 16] = (0, 0, 0, 0)
# fecha o contorno na extremidade direita (espelhando o lado esquerdo)
toldo_fechado = Image.new('RGBA', (tw, 18), (0, 0, 0, 0))
toldo_fechado.alpha_composite(toldo, (1, 1))
tf = toldo_fechado.load()
for y in range(1, 16):
    if tf[1, y][3] > 0:
        tf[0, y] = OUT_TOLDO
    if tf[tw - 2, y][3] > 0:
        tf[tw - 1, y] = OUT_TOLDO
for x in range(1, tw - 1):
    tf[x, 0] = OUT_TOLDO

# Sombra projetada pelo toldo nos postes/fundo
for x in range(bx0, bx1 + 1):
    for y in range(18, 21):
        r, g, b, a = px[x, y]
        if a > 0:
            px[x, y] = (max(0, r - 20), max(0, g - 18), max(0, b - 16), a)

im.alpha_composite(toldo_fechado, (ox, 2))
saida = f'{pasta_faz}/barraquinha.png'
im.save(saida)
print('Salvo:', saida, im.size)
