#!/usr/bin/env python3
"""Gera sprites Pixel Art 16-bit (64x64) para as novas features do Paraguaios:
- public/colheita/chave.png   (Chave dourada da gaiola do Urubu)
- public/colheita/urubu.png   (Urubu bandido com chapéu/bandana)
- public/colheita/gaiola.png  (Gaiola de ferro com o Urubu dentro)
- public/colheita/trem.png    (Locomotiva a vapor estilo faroeste)
Usa apenas stdlib do Python (struct + zlib).
"""
import os, struct, zlib

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'colheita')
os.makedirs(OUT, exist_ok=True)


def write_png(path, w, h, pixels):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        row = pixels[y]
        for r, g, b, a in row:
            raw.extend((r, g, b, a))
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(data)


def canvas(n=32):
    return [[(0, 0, 0, 0) for _ in range(n)] for _ in range(n)]


def upscale(grid, k=2):
    h, w = len(grid), len(grid[0])
    out = []
    for y in range(h):
        row = []
        for x in range(w):
            row.extend([grid[y][x]] * k)
        for _ in range(k):
            out.append(list(row))
    return out


def rect(g, x0, y0, x1, y1, c):
    h, w = len(g), len(g[0])
    for y in range(max(0, y0), min(h, y1 + 1)):
        for x in range(max(0, x0), min(w, x1 + 1)):
            g[y][x] = c


def circle(g, cx, cy, r, c):
    h, w = len(g), len(g[0])
    for y in range(h):
        for x in range(w):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                g[y][x] = c


def outline(g, col=(20, 14, 24, 255)):
    h, w = len(g), len(g[0])
    pts = []
    for y in range(h):
        for x in range(w):
            if g[y][x][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and g[ny][nx][3] > 0:
                        pts.append((x, y))
                        break
    for x, y in pts:
        g[y][x] = col


def make_chave():
    g = canvas(32)
    ouro = (254, 198, 48, 255)
    ouro_c = (255, 244, 152, 255)
    ouro_e = (182, 102, 20, 255)
    # Argola da chave (topo esquerdo)
    circle(g, 10, 10, 6.2, ouro_e)
    circle(g, 10, 10, 5.2, ouro)
    circle(g, 9, 9, 3.0, ouro_c)
    circle(g, 10, 10, 2.3, (0, 0, 0, 0))
    # Haste diagonal
    for i in range(13):
        x, y = 13 + i, 13 + i
        rect(g, x - 1, y - 1, x + 1, y + 1, ouro_e)
        g[y][x] = ouro
        if i % 2 == 0:
            g[y - 1][x] = ouro_c
    # Dentes da chave
    rect(g, 20, 22, 22, 26, ouro_e)
    rect(g, 20, 22, 21, 25, ouro)
    rect(g, 24, 25, 26, 28, ouro_e)
    rect(g, 24, 25, 25, 27, ouro)
    # Brilhinho
    g[5][22] = g[6][21] = g[6][22] = g[6][23] = g[7][22] = (255, 255, 230, 255)
    outline(g)
    write_png(os.path.join(OUT, 'chave.png'), 64, 64, upscale(g, 2))


def make_urubu():
    g = canvas(32)
    pena = (44, 38, 56, 255)
    pena_c = (78, 68, 98, 255)
    pena_e = (24, 18, 32, 255)
    cabeca = (188, 72, 92, 255)
    bico = (242, 198, 72, 255)
    bandana = (218, 42, 54, 255)
    chapeu = (74, 44, 26, 255)
    chapeu_c = (118, 74, 42, 255)
    # Corpo e asas
    circle(g, 16, 20, 8.2, pena_e)
    circle(g, 16, 19, 7.2, pena)
    rect(g, 9, 17, 13, 24, pena_c)
    rect(g, 19, 17, 23, 24, pena_c)
    # Bandana de bandido no pescoço
    rect(g, 10, 15, 22, 18, bandana)
    rect(g, 12, 18, 20, 20, (172, 26, 38, 255))
    # Cabeça calva de urubu
    circle(g, 16, 11, 4.8, cabeca)
    # Olhos bravos
    rect(g, 12, 10, 14, 11, (255, 244, 130, 255))
    rect(g, 18, 10, 20, 11, (255, 244, 130, 255))
    g[11][13] = g[11][19] = (20, 14, 24, 255)
    # Bico curvo
    rect(g, 15, 12, 17, 15, bico)
    g[15][16] = (188, 128, 32, 255)
    # Chapéu de bandido faroeste
    rect(g, 6, 7, 26, 8, chapeu)
    rect(g, 10, 3, 22, 7, chapeu)
    rect(g, 11, 4, 20, 5, chapeu_c)
    rect(g, 10, 6, 22, 6, bandana)
    # Garras
    rect(g, 12, 27, 14, 29, bico)
    rect(g, 18, 27, 20, 29, bico)
    outline(g)
    write_png(os.path.join(OUT, 'urubu.png'), 64, 64, upscale(g, 2))


def make_gaiola():
    g = canvas(32)
    ferro = (118, 132, 154, 255)
    ferro_c = (182, 198, 220, 255)
    ferro_e = (58, 66, 82, 255)
    # Fundo escuro interno com olhinhos do urubu espiando
    rect(g, 6, 7, 25, 27, (28, 20, 36, 235))
    # Silhueta do urubu preso
    circle(g, 16, 19, 6.0, (44, 38, 56, 255))
    rect(g, 12, 14, 14, 15, (255, 238, 100, 255))
    rect(g, 18, 14, 20, 15, (255, 238, 100, 255))
    # Aro do topo
    rect(g, 13, 2, 18, 5, ferro)
    rect(g, 14, 3, 17, 4, (0, 0, 0, 0))
    # Teto e base da gaiola
    rect(g, 5, 5, 26, 8, ferro)
    rect(g, 6, 6, 25, 6, ferro_c)
    rect(g, 4, 26, 27, 29, ferro_e)
    rect(g, 5, 26, 26, 27, ferro)
    # Grades verticais
    for x in (6, 11, 16, 21, 25):
        rect(g, x, 8, x + 1, 26, ferro)
        rect(g, x, 8, x, 26, ferro_c)
    # Cadeado dourado
    rect(g, 14, 19, 18, 23, (254, 198, 48, 255))
    g[21][16] = (40, 24, 12, 255)
    outline(g)
    write_png(os.path.join(OUT, 'gaiola.png'), 64, 64, upscale(g, 2))


def make_trem():
    g = canvas(32)
    vermelho = (206, 44, 52, 255)
    vermelho_c = (244, 96, 92, 255)
    escuro = (44, 48, 64, 255)
    cinza = (92, 102, 124, 255)
    ouro = (254, 202, 56, 255)
    vidro = (138, 228, 255, 255)
    # Fumaça da chaminé
    circle(g, 24, 5, 2.6, (235, 240, 248, 220))
    circle(g, 20, 4, 2.0, (215, 222, 235, 180))
    # Cabine (esquerda)
    rect(g, 3, 8, 13, 22, vermelho)
    rect(g, 4, 9, 12, 10, vermelho_c)
    rect(g, 2, 7, 14, 8, escuro)
    rect(g, 5, 11, 11, 16, vidro)
    # Caldeira (direita)
    rect(g, 13, 13, 27, 22, escuro)
    rect(g, 14, 14, 26, 15, cinza)
    rect(g, 17, 13, 18, 22, ouro)
    rect(g, 23, 13, 24, 22, ouro)
    # Chaminé + farol
    rect(g, 22, 8, 26, 13, escuro)
    rect(g, 21, 7, 27, 9, ouro)
    rect(g, 27, 15, 29, 18, ouro)
    # Limpa-trilhos (frente)
    rect(g, 26, 21, 30, 25, vermelho)
    # Base e rodas
    rect(g, 3, 22, 28, 24, escuro)
    for rx in (7, 15, 22):
        circle(g, rx, 26, 3.2, ouro)
        circle(g, rx, 26, 2.0, escuro)
        g[26][rx] = ouro
    outline(g)
    write_png(os.path.join(OUT, 'trem.png'), 64, 64, upscale(g, 2))


def make_trilho():
    """Fundo de trilhos pixel art 64x64 sutil e nativo (combina com a madeira escura da grade)."""
    g = canvas(32)
    madeira = (94, 58, 28, 210)
    madeira_c = (132, 86, 42, 220)
    madeira_e = (54, 30, 14, 220)
    ferro = (158, 172, 192, 235)
    ferro_c = (218, 228, 242, 240)
    ferro_e = (72, 82, 98, 235)
    # Dormentes verticais bem espaçados
    for x in (2, 9, 16, 23, 29):
        rect(g, x, 4, x + 2, 27, madeira)
        rect(g, x, 4, x, 27, madeira_c)
        rect(g, x + 2, 4, x + 2, 27, madeira_e)
    # Dois trilhos horizontais de ferro (topo e base) deixando o centro limpo pra pedra!
    for ry in (6, 23):
        rect(g, 0, ry, 31, ry + 2, ferro_e)
        rect(g, 0, ry, 31, ry + 1, ferro)
        rect(g, 0, ry, 31, ry, ferro_c)
    # Rebites dourados nos trilhos
    for x in (3, 10, 17, 24):
        g[7][x] = (232, 186, 72, 240)
        g[24][x] = (232, 186, 72, 240)
    write_png(os.path.join(OUT, 'trilho.png'), 64, 64, upscale(g, 2))


if __name__ == '__main__':
    make_chave()
    make_urubu()
    make_gaiola()
    make_trem()
    make_trilho()
    print('Sprites gerados em', OUT)
