#!/usr/bin/env python3
"""Gera os 16-bit pixel art assets artesanais do Catálogo/Jornal 'Folha da Roça'.
Saída: public/cassino/jornal/*.png (estilo Stardew Valley × Club Penguin × Hay Day, zero dependências)."""

from pathlib import Path
import random
import struct
import zlib

OUT = Path(__file__).resolve().parent.parent / 'public' / 'cassino' / 'jornal'
OUT.mkdir(parents=True, exist_ok=True)


class Canvas:
    def __init__(self, w, h, fill=(0, 0, 0, 0)):
        self.w = w
        self.h = h
        self.rows = [[fill for _ in range(w)] for _ in range(h)]

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rows[y][x] = c

    def rect(self, x0, y0, x1, y1, fill=None, outline=None):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                eh_borda = x in (x0, x1) or y in (y0, y1)
                if eh_borda and outline is not None:
                    self.px(x, y, outline)
                elif fill is not None:
                    self.px(x, y, fill)

    def line(self, x0, y0, x1, y1, c, esp=1):
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(steps + 1):
            x = round(x0 + (x1 - x0) * i / steps)
            y = round(y0 + (y1 - y0) * i / steps)
            for dy in range(esp):
                for dx in range(esp):
                    self.px(x + dx, y + dy, c)

    def ellipse(self, x0, y0, x1, y1, fill=None, outline=None):
        cx = (x0 + x1) / 2
        cy = (y0 + y1) / 2
        rx = max(0.5, (x1 - x0) / 2)
        ry = max(0.5, (y1 - y0) / 2)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d <= 1.05:
                    if outline is not None and d >= 0.68:
                        self.px(x, y, outline)
                    elif fill is not None:
                        self.px(x, y, fill)

    def flip_x(self):
        c = Canvas(self.w, self.h)
        c.rows = [list(reversed(r)) for r in self.rows]
        return c

    def save(self, nome):
        def chunk(tag, data):
            return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
        raw = b''.join(b'\x00' + b''.join(bytes(p) for p in row) for row in self.rows)
        ihdr = struct.pack('>IIBBBBB', self.w, self.h, 8, 6, 0, 0, 0)
        png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
        (OUT / nome).write_bytes(png)
        print(f'  OK {nome} ({self.w}x{self.h})')


# 1) Capa dura de couro envelhecido 9-slice (48x48, recorte 16px) com cantoneiras de latão
def gerar_capa():
    W = H = 48
    img = Canvas(W, H)
    rng = random.Random(101)

    borda = (42, 24, 13, 255)
    couro_esc = (74, 45, 25, 255)
    couro = (94, 59, 34, 255)
    couro_clr = (112, 72, 43, 255)
    costura = (168, 125, 74, 255)

    for y in range(H):
        for x in range(W):
            if (x in (0, W - 1) and y in (0, 1, H - 2, H - 1)) or (y in (0, H - 1) and x in (1, W - 2)):
                continue
            if x in (0, W - 1) or y in (0, H - 1):
                img.px(x, y, borda)
            elif x in (1, W - 2) or y in (1, H - 2):
                img.px(x, y, couro_clr if (x == 1 or y == 1) else couro_esc)
            else:
                r = rng.random()
                img.px(x, y, couro_clr if r < 0.14 else (couro_esc if r < 0.32 else couro))

    # Pesponto de couro a 4px da borda
    for i in range(11, W - 11):
        if i % 3 != 0:
            img.px(i, 4, costura)
            img.px(i, H - 5, costura)
            img.px(4, i, costura)
            img.px(W - 5, i, costura)

    # Cantoneiras de latão dourado nos 4 cantos com rebite
    latao_out = (66, 42, 14, 255)
    latao_esc = (158, 112, 34, 255)
    latao = (214, 165, 58, 255)
    latao_clr = (250, 224, 128, 255)

    def cantoneira(ox, oy, dx, dy):
        for a in range(11):
            for b in range(11):
                if a + b > 12 or (a >= 5 and b >= 5):
                    continue
                x, y = ox + a * dx, oy + b * dy
                if (x in (0, W - 1) and y in (0, 1, H - 2, H - 1)) or (y in (0, H - 1) and x in (1, W - 2)):
                    continue
                if a == 0 or b == 0 or a + b == 12 or (a == 4 and b >= 4) or (b == 4 and a >= 4):
                    img.px(x, y, latao_out)
                elif a == 1 or b == 1:
                    img.px(x, y, latao_clr)
                elif a + b >= 10:
                    img.px(x, y, latao_esc)
                else:
                    img.px(x, y, latao)
        rx, ry = ox + 2 * dx, oy + 2 * dy
        img.px(rx, ry, latao_clr)
        img.px(rx + dx, ry + dy, latao_out)

    cantoneira(1, 1, 1, 1)
    cantoneira(W - 2, 1, -1, 1)
    cantoneira(1, H - 2, 1, -1)
    cantoneira(W - 2, H - 2, -1, -1)
    img.save('capa-9slice.png')


# 2) Texturas de papel artesanal (128x128 tile contínuo)
def gerar_papel(nome, base, claro, escuro, fibra, seed):
    W = H = 128
    img = Canvas(W, H, base)
    rng = random.Random(seed)
    for y in range(H):
        for x in range(W):
            r = rng.random()
            if r < 0.06:
                img.px(x, y, claro)
            elif r < 0.12:
                img.px(x, y, escuro)
    for _ in range(55):
        fx, fy = rng.randrange(W), rng.randrange(H)
        flen = rng.randint(3, 9)
        horiz = rng.random() < 0.75
        for k in range(flen):
            img.px((fx + (k if horiz else 0)) % W, (fy + (0 if horiz else k)) % H, fibra)
    for _ in range(18):
        mx, my = rng.randrange(W), rng.randrange(H)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                if (dx + dy) % 2 == 0 and dx * dx + dy * dy <= 5:
                    img.px((mx + dx) % W, (my + dy) % H, escuro)
    img.save(nome)


# 3) Lombada costurada em dithering (24x128 tile vertical)
def gerar_lombada():
    W, H = 24, 128
    img = Canvas(W, H)
    for y in range(H):
        for x in range(W):
            dist = abs(x - 11.5)
            if dist < 1.8:
                a = 140
            elif dist < 4.5:
                a = 82 if (x + y) % 2 == 0 else 54
            elif dist < 8.5:
                a = 38 if (x + y) % 2 == 0 else 18
            else:
                a = 14 if (x + y) % 4 == 0 else 0
            if a:
                img.px(x, y, (28, 16, 8, a))
            if x in (13, 14) and y % 2 == 0:
                img.px(x, y, (255, 240, 200, 28))
    for gy in (24, 92):
        for dy in range(14):
            y = gy + dy
            img.px(10, y, (48, 34, 24, 255))
            img.px(11, y, (196, 182, 158, 255))
            img.px(12, y, (238, 228, 208, 255))
            img.px(13, y, (108, 92, 74, 255))
        for fy in (gy - 1, gy + 14):
            for fx in (10, 11, 12, 13):
                img.px(fx, fy, (32, 18, 10, 230))
    img.save('lombada.png')


# 4) Fita vermelha saindo pelo pé da lombada (18x44)
def gerar_fita_lombada():
    W, H = 18, 44
    img = Canvas(W, H)
    out = (64, 16, 14, 255)
    esc = (146, 36, 32, 255)
    mid = (196, 52, 44, 255)
    clr = (232, 92, 78, 255)
    ouro = (242, 198, 86, 255)
    for y in range(H):
        for x in range(2, W - 2):
            prof = H - 1 - y
            dc = abs(x - 8.5)
            if y > H - 11 and dc < (10 - prof) * 0.72:
                continue
            if x in (2, W - 3) or y == H - 1 or (y > H - 12 and dc < (11 - prof) * 0.72):
                img.px(x, y, out)
            elif x in (4, W - 5):
                img.px(x, y, ouro if y % 2 == 0 else mid)
            elif x <= 6:
                img.px(x, y, clr)
            elif x >= W - 6:
                img.px(x, y, esc)
            else:
                img.px(x, y, mid)
    img.save('fita-lombada.png')


# 5) Cantos dobrados (Dog-Ear Corners) em pixel art de alto contraste (32x32)
def gerar_cantos():
    W = H = 32
    out = (58, 38, 18, 255)
    sombra = (24, 14, 6, 120)
    verso_clr = (252, 242, 214, 255)
    verso = (236, 218, 178, 255)
    verso_esc = (196, 170, 126, 255)
    seta = (112, 62, 22, 255)

    dir_img = Canvas(W, H)
    for y in range(H):
        for x in range(W):
            s = x + y
            if s < W - 5:
                continue
            if s < W - 2:
                dir_img.px(x, y, sombra)
                continue
            if s == W - 2 or x == W - 1 or y == H - 1:
                dir_img.px(x, y, out)
            elif s <= W + 2:
                dir_img.px(x, y, verso_clr)
            elif s >= W + 16:
                dir_img.px(x, y, verso_esc)
            else:
                dir_img.px(x, y, verso)
    for x in range(17, 26):
        dir_img.px(x, 22, seta)
        dir_img.px(x, 23, seta)
    for k in range(1, 4):
        dir_img.px(25 - k, 22 - k, seta)
        dir_img.px(25 - k, 23 + k, seta)
    dir_img.save('canto-dir.png')
    dir_img.flip_x().save('canto-esq.png')


# 6) Selo de cera vermelha para fechar o catálogo (32x32)
def gerar_selo_fechar():
    W = H = 32
    img = Canvas(W, H)
    rng = random.Random(77)
    out = (72, 16, 14, 255)
    esc = (138, 30, 26, 255)
    mid = (192, 46, 38, 255)
    clr = (236, 94, 78, 255)
    brilho = (255, 184, 162, 255)
    cruz_esc = (106, 20, 18, 255)
    cruz_clr = (248, 178, 156, 255)

    cx, cy = 15.5, 15.5
    for y in range(H):
        for x in range(W):
            dx, dy = x - cx, y - cy
            d = (dx * dx + dy * dy) ** 0.5
            ond = 0.9 * ((x * 3 + y * 5) % 3 - 1) * 0.45
            r_ext = 13.6 + ond
            if d > r_ext + 1.1:
                continue
            if d > r_ext:
                img.px(x, y, out)
            elif d > 10.6:
                img.px(x, y, clr if (dx + dy < -2) else (esc if (dx + dy > 4) else mid))
            elif d > 9.4:
                img.px(x, y, esc if (dx + dy < 0) else clr)
            else:
                img.px(x, y, mid if rng.random() > 0.15 else esc)
    for bx, by in [(10, 8), (11, 7), (12, 7), (9, 9)]:
        img.px(bx, by, brilho)
    for i in range(-4, 5):
        for o in (0, 1):
            img.px(15 + i, 15 + i + o, cruz_clr if o == 1 else cruz_esc)
            img.px(15 + i, 16 - i + o, cruz_clr if o == 1 else cruz_esc)
    img.save('selo-fechar.png')


# 7) 4 Marcadores de tecido costurados saindo da lateral direita (64x28)
def gerar_marcadores():
    paletas = {
        'verde': ((32, 68, 38, 255), (48, 118, 62, 255), (66, 152, 82, 255), (104, 192, 114, 255), (192, 236, 186, 255)),
        'ouro':  ((78, 48, 12, 255), (168, 110, 22, 255), (212, 148, 36, 255), (242, 188, 72, 255), (255, 232, 154, 255)),
        'terra': ((72, 28, 20, 255), (148, 62, 44, 255), (186, 84, 58, 255), (218, 116, 86, 255), (248, 188, 162, 255)),
        'roxo':  ((46, 26, 68, 255), (96, 62, 138, 255), (126, 84, 174, 255), (162, 118, 206, 255), (218, 194, 242, 255)),
    }
    W, H = 64, 28
    for nome, (out, esc, mid, clr, ponto) in paletas.items():
        img = Canvas(W, H)
        for y in range(H):
            d = abs(y - (H - 1) / 2)
            limite_x = W - 1 - int(d * 0.45)
            for x in range(W):
                if x > limite_x:
                    continue
                if y in (0, H - 1) or x == limite_x:
                    img.px(x, y, out)
                elif y == 1:
                    img.px(x, y, clr)
                elif y == H - 2:
                    img.px(x, y, esc)
                elif x < 4:
                    img.px(x, y, esc)
                else:
                    img.px(x, y, mid)
        for x in range(5, W - 9):
            if x % 3 != 0:
                img.px(x, 3, ponto)
                img.px(x, H - 4, ponto)
        img.save(f'marcador-{nome}.png')


# 8) Ornamento tipográfico de jornal (96x12)
def gerar_ornamento():
    W, H = 96, 12
    img = Canvas(W, H)
    ouro = (186, 138, 62, 255)
    clr = (238, 198, 122, 255)
    esc = (118, 82, 36, 255)
    for x in range(8, W - 8):
        if 40 <= x <= 55:
            continue
        img.px(x, 5, ouro)
        img.px(x, 7, esc)
    cx, cy = 48, 6
    for dy in range(-4, 5):
        for dx in range(-5, 6):
            m = abs(dx) + abs(dy)
            if m == 4:
                img.px(cx + dx, cy + dy, esc)
            elif m == 3:
                img.px(cx + dx, cy + dy, ouro)
            elif m <= 2:
                img.px(cx + dx, cy + dy, clr)
    for sx in (4, W - 5):
        for dx, dy in [(0, 0), (-2, 0), (2, 0), (0, -2), (0, 2), (-1, 0), (1, 0), (0, -1), (0, 1)]:
            img.px(sx + dx, 6 + dy, clr if (dx == 0 and dy == 0) else ouro)
    img.save('ornamento-cabeca.png')


# 9) Vinhetas ilustradas estilo gravura sépia para páginas vazias (64x48)
def gerar_vinhetas():
    tinta = (138, 102, 62, 225)
    tinta_esc = (88, 62, 34, 240)
    tinta_clr = (188, 152, 102, 195)
    dest = (212, 148, 48, 235)

    # A) Barraquinha da Feira descansando
    im = Canvas(64, 48)
    for x in range(8, 56, 2):
        im.px(x, 42, tinta_clr)
    im.rect(14, 18, 17, 41, fill=tinta_esc)
    im.rect(46, 18, 49, 41, fill=tinta_esc)
    im.rect(12, 30, 51, 41, fill=tinta, outline=tinta_esc)
    im.rect(15, 33, 48, 38, fill=tinta_clr)
    for i in range(6):
        x0 = 10 + i * 7
        cor = dest if i % 2 == 0 else tinta_clr
        im.rect(x0, 10, x0 + 6, 19, fill=cor, outline=tinta_esc)
        im.rect(x0 + 1, 20, x0 + 5, 21, fill=cor)
    im.rect(26, 24, 37, 29, fill=tinta_clr, outline=tinta_esc)
    im.save('vinheta-feira.png')

    # B) Balança de Escambo equilibrada
    im = Canvas(64, 48)
    im.rect(22, 40, 42, 43, fill=tinta_esc)
    im.rect(30, 12, 33, 40, fill=tinta_esc)
    im.rect(14, 14, 49, 16, fill=dest, outline=tinta_esc)
    im.ellipse(29, 9, 34, 14, fill=dest, outline=tinta_esc)
    for cx in (17, 46):
        im.line(cx, 16, cx - 5, 29, tinta)
        im.line(cx, 16, cx + 5, 29, tinta)
        im.rect(cx - 7, 29, cx + 7, 32, fill=tinta_clr, outline=tinta_esc)
        im.rect(cx - 5, 32, cx + 5, 34, fill=tinta)
    im.save('vinheta-troca.png')

    # C) Regador + brotinho esperando ajuda
    im = Canvas(64, 48)
    for x in range(10, 54, 2):
        im.px(x, 42, tinta_clr)
    im.rect(14, 22, 30, 38, fill=tinta, outline=tinta_esc)
    im.rect(17, 25, 27, 35, fill=tinta_clr)
    im.rect(9, 25, 13, 35, outline=tinta_esc)
    im.line(30, 32, 40, 22, tinta_esc, esp=2)
    im.rect(39, 19, 43, 24, fill=dest, outline=tinta_esc)
    for gx, gy in [(44, 27), (46, 31), (43, 33)]:
        im.px(gx, gy, dest)
        im.px(gx, gy + 1, dest)
    im.rect(46, 34, 48, 41, fill=tinta_esc)
    im.ellipse(41, 31, 47, 36, fill=dest, outline=tinta_esc)
    im.ellipse(47, 30, 53, 35, fill=dest, outline=tinta_esc)
    im.save('vinheta-ajuda.png')


# 10) Caixa/Lacre Misterioso 16-bit para dias futuros do Calendário Diário (32x32)
def gerar_misterio_dia():
    W = H = 32
    img = Canvas(W, H)
    out = (58, 34, 12, 255)
    mad_esc = (128, 76, 30, 255)
    mad = (168, 104, 44, 255)
    mad_clr = (206, 138, 66, 255)
    fita_esc = (158, 36, 32, 255)
    fita = (212, 56, 48, 255)
    fita_clr = (244, 108, 92, 255)
    ouro = (246, 202, 74, 255)
    ouro_clr = (255, 238, 162, 255)
    ouro_esc = (168, 114, 22, 255)

    # Caixinha de madeira amarrada com fita vermelha + laço no topo
    img.rect(5, 10, 26, 28, fill=mad, outline=out)
    img.rect(6, 11, 25, 13, fill=mad_clr)
    img.rect(6, 25, 25, 27, fill=mad_esc)
    # Tampa mais larga
    img.rect(3, 7, 28, 12, fill=mad_clr, outline=out)
    img.rect(4, 11, 27, 11, fill=mad_esc)
    # Fita vertical e horizontal
    img.rect(14, 8, 17, 27, fill=fita, outline=fita_esc)
    img.rect(15, 8, 15, 27, fill=fita_clr)
    img.rect(6, 17, 25, 20, fill=fita, outline=fita_esc)
    # Laço no topo
    img.ellipse(9, 2, 15, 7, fill=fita, outline=out)
    img.ellipse(16, 2, 22, 7, fill=fita, outline=out)
    img.rect(14, 4, 17, 7, fill=fita_clr, outline=out)
    # Medalhão dourado com "?" no centro
    img.ellipse(11, 14, 20, 23, fill=ouro, outline=out)
    img.px(13, 16, ouro_clr)
    img.px(14, 15, ouro_clr)
    # Desenho do "?" em marrom-escuro
    for qx, qy in [(14, 16), (15, 16), (16, 16), (17, 17), (16, 18), (15, 19), (15, 21)]:
        img.px(qx, qy, out)
        if qy < 20:
            img.px(qx, qy + 1, ouro_esc) if (qx, qy + 1) not in [(15, 19), (15, 21)] else None
    img.save('misterio-dia.png')


if __name__ == '__main__':
    print('Gerando assets pixel art 16-bit do Catálogo Folha da Roça...')
    gerar_capa()
    gerar_papel('papel-creme.png',   (244, 233, 206, 255), (252, 244, 224, 255), (229, 214, 180, 255), (212, 194, 158, 255), 202)
    gerar_papel('papel-noturno.png', (56, 45, 32, 255),    (68, 55, 39, 255),    (46, 36, 26, 255),    (80, 64, 45, 255),    303)
    gerar_lombada()
    gerar_fita_lombada()
    gerar_cantos()
    gerar_selo_fechar()
    gerar_marcadores()
    gerar_ornamento()
    gerar_vinhetas()
    gerar_misterio_dia()
    print('Pronto! Todos os assets salvos em public/cassino/jornal/')
