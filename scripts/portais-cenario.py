#!/usr/bin/env python3
"""Desenha o cenário do Portais em pixel art (public/portais/*.png), tudo feito aqui.
Rodar: python3 scripts/portais-cenario.py
O fundo sai ampliado 4x; as peças de 9 pedaços (moldura, placas, grimório) saem em tamanho de arte
e o CSS amplia com image-rendering: pixelated, usando --px (tamanho de um pixel da arte)."""
import math, os, random
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'portais')
h = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
PEDRA = [h(x) for x in ('0b1120', '16223a', '22354f', '32506a', '4b7289', '7fa9b5')]
RUNA = [h(x) for x in ('0f4f66', '1f9db3', '62e6e8', 'd8fffa')]
FOGO = [h(x) for x in ('5e0f22', 'a31f24', 'e0471f', 'ff8a1f', 'ffc93c', 'fff3b0')]
OURO = [h(x) for x in ('3b1a0c', '7a3f12', 'b8701c', 'e8a52e', 'ffd45c', 'fff3b0')]
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def nova(l, a, cor=(0, 0, 0, 0)): im = Image.new('RGBA', (l, a), cor); return im, im.load()
def salvar(im, nome, k=1): im.resize((im.width * k, im.height * k), 0).save(os.path.join(D, nome), optimize=True)

# Runas 5x7 pra moldura e pro círculo
RUNAS = ['..#.. .#.#. #...# ..#.. ..#.. ..#.. ..#..', '#...# #...# .#.#. ..#.. .#.#. #...# #...#', '..#.. .###. #.#.# ..#.. ..#.. .#.#. #...#', '#...# ##.## #.#.# ..#.. ..#.. ..#.. ..#..',
         '..#.. .#.#. #...# .#.#. ..#.. ..#.. .###.', '#.... ##... #.#.. #..#. #.#.. ##... #....', '..#.. ..#.. #.#.# .###. ..#.. ..#.. ..#..', '.###. #...# #.#.# #...# .###. ..#.. ..#..']
RUNAS = [r.split() for r in RUNAS]
def runa(p, i, x0, y0, claro=2, brilho=True):
    m = RUNAS[i % len(RUNAS)]
    for y, l in enumerate(m):
        for x, c in enumerate(l):
            if c == '#': p[x0 + x, y0 + y] = RUNA[claro if (y + x) % 3 else min(3, claro + 1)]
    if brilho:
        for y in range(-1, 8):
            for x in range(-1, 6):
                if not (0 <= y < 7 and 0 <= x < 5 and m[y][x] == '#') and any(0 <= y + j < 7 and 0 <= x + i2 < 5 and m[y + j][x + i2] == '#' for i2, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): p[x0 + x, y0 + y] = RUNA[0]

# ---- Fundo 480x270: vale à noite, montanhas, ruínas, plantas acesas ----
def fundo():
    L, A = 480, 270; im, p = nova(L, A); r = random.Random(11)
    ceu = [h(x) for x in ('060914', '08101f', '0a192d', '0c263d', '10374d', '174c5e', '22646e')]
    for y in range(A):
        for x in range(L):
            perto = 1 - min(1, math.hypot((x - 240) / 300, (y - 150) / 170))
            v = min(5.99, y / 165 * 4.2 + perto * 2.1); i = int(v); p[x, y] = ceu[min(6, i + (1 if (v - i) * 16 > BAYER[y % 4][x % 4] + .5 else 0))]
    for _ in range(170):
        x, y = r.randrange(L), int(r.random() ** 1.5 * 140); c = r.choice(('3c6f86', '6fb3bd', 'b9f0ee')); p[x, y] = h(c)
        if r.random() < .09 and 0 < x < L - 1 and y:
            for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)): p[x + i, y + j] = h('2c5b72')
    # Lua com crateras
    for y in range(-13, 14):
        for x in range(-13, 14):
            if x * x + y * y <= 170: p[66 + x, 40 + y] = h('cfeee6' if x * -1 - y > -3 else '8fc4c6' if (x + 5) ** 2 + (y + 5) ** 2 < 260 else '5b98a4')
    for cx, cy, q in ((61, 36, 2), (69, 45, 3), (72, 34, 1)):
        for y in range(-q, q + 1):
            for x in range(-q, q + 1):
                if x * x + y * y <= q * q: p[cx + x, cy + y] = h('8fc4c6')
    # Círculo mágico atrás da máquina
    for raio, cor in ((152, RUNA[1]), (149, RUNA[0]), (132, RUNA[0]), (130, RUNA[1])):
        for a in range(6000):
            t = a * math.pi / 3000; x, y = round(240 + math.cos(t) * raio), round(128 + math.sin(t) * raio)
            if 0 <= x < L and 0 <= y < A: p[x, y] = cor
    for k in range(28):
        t = k * math.pi / 14; x, y = round(240 + math.cos(t) * 141) - 2, round(128 + math.sin(t) * 141) - 3
        if 2 < x < L - 8 and 2 < y < A - 10: runa(p, k * 3 + 1, x, y, 1, False)
    # Montanhas em 3 planos, com a face da esquerda iluminada
    def serra(base, alt, passo, cor, luz, nevoa, sem):
        q = random.Random(sem); pts = [(-passo, base - q.random() * alt)]
        while pts[-1][0] < L + passo: pts.append((pts[-1][0] + passo * (.6 + q.random() * .8), base - (.25 + .75 * q.random()) * alt * (.45 + .85 * abs(pts[-1][0] - 240) / 240)))
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
            for x in range(max(0, int(x1)), min(L, int(x2) + 1)):
                k = (x - x1) / (x2 - x1); topo = y1 + (y2 - y1) * k + math.sin(x * .9) * .8 + math.sin(x * .37 + sem) * 1.6
                for y in range(max(0, int(topo)), A):
                    claro = (y - topo) < 2 or (y2 < y1 and (y - topo) < 26 * k + 3 and (x * 2 + y + int(math.sin(y * .5) * 3)) % 7 < 3)
                    m = (y - base + 34) / 60
                    p[x, y] = luz if claro and m * 16 < 12 else nevoa if m * 16 > BAYER[y % 4][x % 4] + 2 else cor
    serra(176, 96, 44, h('12384b'), h('1d5765'), h('1b5160'), 5)
    serra(206, 84, 38, h('0d2a3b'), h('164453'), h('123c4c'), 9)
    serra(236, 62, 30, h('091d2b'), h('10333f'), h('0c2a37'), 21)
    # Chão de laje em perspectiva
    for y in range(228, A):
        f = (y - 226) / 44
        for x in range(L):
            u = (x - 240) / (.35 + f); fileira = int(math.log(1 + (y - 226) * .35) * 3.1); borda = int(math.log(1 + (y - 227) * .35) * 3.1) != fileira
            junta = int((u + (fileira % 2) * 27 + 5400) / 54) != int((u + 1.6 / (.35 + f) + (fileira % 2) * 27 + 5400) / 54)
            i = 1 if borda or junta else 2 if (x * 7 + y * 13) % 23 else 3
            p[x, y] = [h('070d18'), h('0a1524'), h('10212f'), h('173140')][0 if y == 228 else i]
    # Colunas quebradas com runa, uma de cada lado, e outra menor atrás
    def coluna(cx, topo, larg, base, seme):
        q = random.Random(seme)
        for y in range(topo, base):
            for x in range(-larg, larg + 1):
                if y < topo + 7 and (y - topo) < 3.5 + 3.5 * math.sin(x * .8 + seme): continue
                k = (x + larg) / (2 * larg); i = 4 if k < .12 else 3 if k < .4 else 2 if k < .75 else 1
                if (x + larg) % 5 == 0: i = max(0, i - 1)
                if (y - topo) % 26 == 0: i = 0
                elif (y - topo) % 26 == 1: i = min(5, i + 1)
                if q.random() < .05: i = max(0, i - 1)
                p[cx + x, y] = PEDRA[i]
        for b, e in ((0, 5), (5, 3)):
            for y in range(base - 8 + b, base - 8 + b + 5):
                for x in range(-larg - e, larg + e + 1): p[cx + x, y] = PEDRA[4 if y == base - 8 + b else 2 if x < larg * .4 else 1]
        for k in range((base - topo) // 26 - 1): runa(p, k * 5 + seme, cx - 2, topo + 35 + k * 26, 2)
    coluna(20, 92, 9, 246, 1); coluna(462, 74, 9, 246, 4); coluna(82, 150, 6, 236, 2); coluna(404, 160, 6, 236, 3)
    # Pedras flutuando
    for cx, cy, q in ((118, 84, 9), (372, 58, 11), (430, 34, 6), (28, 66, 7), (348, 104, 5)):
        for y in range(-q // 2, q + 1):
            w = q if y < 0 else q * (1 - (y / (q + .01)) ** 1.4)
            for x in range(-int(w), int(w) + 1):
                p[cx + x, cy + y] = h('3f8a6c') if y == -q // 2 else h('2a5f55') if y == -q // 2 + 1 else PEDRA[3 if x < -w * .3 else 2 if x < w * .4 else 1]
        p[cx, cy + 2] = RUNA[2]; p[cx, cy + 1] = RUNA[1]; p[cx, cy + 3] = RUNA[1]
    # Mato aceso no pé da tela
    for _ in range(64):
        x = r.choice((r.randrange(0, 130), r.randrange(350, L))); y = r.randrange(236, A); alto = r.randrange(6, 20); vira = r.choice((-1, 1)) * r.uniform(.15, .6)
        for k in range(alto):
            xx, yy = round(x + vira * k * k / alto), y - k
            if 0 <= xx < L and 0 <= yy < A: p[xx, yy] = h('0d3b40' if k < alto * .45 else '17666a' if k < alto * .85 else '4bd0c6')
    salvar(im, 'fundo.png', 4)
    # Nos giros grátis a mesma cena pega fogo: o azul vira vermelho e roxo
    q = im.copy(); w = q.load()
    for y in range(A):
        for x in range(L):
            a, b, c, _ = w[x, y]; w[x, y] = (min(255, int(c * 1.12 + a * .12)), int(a * .72 + b * .16), min(255, int(b * .72 + a * .1)), 255)
    salvar(q, 'fundo-bonus.png', 4)

# ---- Pedra em blocos, pra moldura ----
def bloco(p, x0, y0, l, a, r, base=2):
    for y in range(a):
        for x in range(l):
            i = base + (r.random() < .10) - (r.random() < .12)
            if y == 0 or x == 0: i = base + 2
            if y == a - 1 or x == l - 1: i = base - 1
            if (x, y) in ((0, 0), (l - 1, 0), (0, a - 1), (l - 1, a - 1)): i = 0
            p[x0 + x, y0 + y] = PEDRA[max(0, min(5, i))]
def moldura():
    # topo 26, lados 13, base 13; o miolo do lado se repete (32 px)
    T, B, V, M = 26, 13, 13, 64; L, A = V * 2 + M, T + M + B; im, p = nova(L, A, PEDRA[0]); r = random.Random(3)
    for x in range(V, V + M, 16): bloco(p, x, 1, 16, 12, r); 
    for x in range(V, V + M, 32): bloco(p, x, 13, 32, 11, r, 1)
    for y in range(T, T + M, 16): bloco(p, 1, y, V - 2, 16, r); bloco(p, V + M + 1, y, V - 2, 16, r)
    for x in range(V, V + M, 16): bloco(p, x, T + M + 1, 16, B - 2, r)
    for cx in (1, V + M + 1):
        bloco(p, cx, 1, V - 2, 24, r, 3); bloco(p, cx, T + M + 1, V - 2, B - 2, r, 3)
        for y in range(3):
            for x in range(3): p[cx + 4 + x, T + M + 5 + y] = RUNA[(2, 3, 1)[(x + y) % 3]]
        runa(p, 6, cx + 3, 9)
    runa(p, 0, 3, T + 5); runa(p, 2, 3, T + 37); runa(p, 3, V + M + 4, T + 21); runa(p, 7, V + M + 4, T + 53)
    for i, x in enumerate((V + 5, V + 37)): runa(p, i * 3 + 1, x, T + M + 3)
    # Vão de dentro: fio escuro e brilho de fogo escapando
    for y in range(T, T + M):
        for x in range(V, V + M): p[x, y] = h('070b16')
    for x in range(V - 1, V + M + 1): p[x, T - 1] = PEDRA[0]; p[x, T + M] = PEDRA[0]
    for y in range(T - 1, T + M + 1): p[V - 1, y] = PEDRA[0]; p[V + M, y] = PEDRA[0]
    salvar(im, 'moldura.png')

# ---- Casas da grade: 4 lajes 36x36 lado a lado ----
def lajes():
    im, p = nova(36 * 4, 36)
    for v in range(4):
        r = random.Random(v + 40)
        for y in range(36):
            for x in range(36):
                d = min(x, y, 35 - x, 35 - y); i = '0a1222'
                if d == 0: i = '05080f'
                elif d == 1: i = '1c2f49' if (x == 1 or y == 1) and x < 34 and y < 34 else '0a1120'
                elif d == 2: i = '12203a'
                else: i = '101b31' if r.random() < .93 else '14233d'
                p[v * 36 + x, y] = h(i)
        for x, y in ((2, 2), (33, 2), (2, 33), (33, 33)): p[v * 36 + x, y] = h('28456280'[:6])
        if v:  # trinca ou musgo
            x, y = r.randrange(5, 28), r.choice((3, 30))
            for _ in range(9): p[v * 36 + x, y] = h('070c18'); x = max(3, min(32, x + r.choice((0, 1, 1)))); y = max(3, min(32, y + r.choice((-1, 0, 1))))
    salvar(im, 'lajes.png')

# ---- Placas de 9 pedaços, 24x24 com fatia de 8 ----
def placa(nome, cores, brilho=None):
    im, p = nova(24, 24); K = h('05080f')
    for y in range(24):
        for x in range(24):
            dx, dy = min(x, 23 - x), min(y, 23 - y)
            if dx + dy < 2: continue
            d = min(dx, dy, (dx + dy + 1) // 2 if dx + dy < 5 else 99)
            if d == 0 or dx + dy == 2: p[x, y] = K
            elif d == 1: p[x, y] = cores[4] if y < 12 and (y <= 2 or x == 1) else cores[0] if y >= 20 else cores[2]
            elif d == 2: p[x, y] = brilho if brilho else cores[3] if y <= 2 else cores[1] if y >= 20 else cores[2]
            else: p[x, y] = cores[2]
    if not brilho:
        for x, y in ((4, 4), (19, 4), (4, 19), (19, 19)): p[x, y] = cores[0]; p[x, y - 1] = cores[4]
    salvar(im, nome)

# ---- Grimório: capa de couro, cantoneiras de ouro e página ----
def grimorio():
    N, F = 64, 20; im, p = nova(N, N); r = random.Random(8); K = h('140806')
    couro = [h(x) for x in ('2a100c', '4a1d14', '6b2d1c', '8a4226')]; pag = [h(x) for x in ('a87b48', 'c9a067', 'dfc088', 'ecd6a6')]
    for y in range(N):
        for x in range(N):
            d = min(x, y, N - 1 - x, N - 1 - y); luz = x + y < N
            if d == 0: c = K
            elif d < 7: c = couro[3 if d == 1 and luz else 0 if d in (1, 6) else 1 if (x * 3 + y * 5 + r.randrange(3)) % 9 == 0 else 2]
            elif d == 7: c = K
            elif d < 10: c = pag[0 if (d == 8) else 1]
            elif d < 14 and r.random() < .5 - (d - 10) * .11: c = pag[2]
            else: c = pag[3]
            p[x, y] = c
    for sx in (0, 1):
        for sy in (0, 1):
            for y in range(12):
                for x in range(12 - y):
                    xx, yy = (N - 1 - x if sx else x), (N - 1 - y if sy else y)
                    if x + y == 0: p[xx, yy] = (0, 0, 0, 0); continue
                    p[xx, yy] = K if min(x, y) == 0 or x + y == 11 else OURO[4] if min(x, y) == 1 and not (sx and sy) else OURO[3 if (x + y) % 4 else 2]
            xx, yy = (N - 4 if sx else 3), (N - 4 if sy else 3); p[xx, yy] = RUNA[3]; p[xx + (-1 if sx else 1), yy] = RUNA[2]; p[xx, yy + (-1 if sy else 1)] = RUNA[1]
    salvar(im, 'grimorio.png')

# ---- Braseiro: 8 quadros de 28x46 ----
def braseiro():
    N = 8; folha = Image.new('RGBA', (28 * N, 46))
    for q in range(N):
        im, p = nova(28, 46); f = 2 * math.pi * q / N
        for y in range(2, 33):
            alto = (33 - y) / 31
            for x in range(28):
                onda = math.sin(y * .42 + f) * 2.1 * alto + math.sin(y * .23 + 2 * f + 1) * 1.6 * alto
                larg = 8.2 * (1 - alto) ** .62 * (1 + .16 * math.sin(3 * alto * 5 + f * 2)) + .2
                k = abs(x - 13.5 - onda) / larg
                if k < 1:
                    v = (1 - k) * 1.5 + (1 - alto) * 2.9 - alto * .8; p[x, y] = FOGO[max(0, min(5, int(v + 1.2)))]
        for k in range(3):  # fagulhas
            t = ((q / N) + k / 3) % 1; x = int(13 + math.sin(k * 5 + t * 5) * 7); y = int(20 - t * 19)
            if p[x, y][3] == 0: p[x, y] = FOGO[4 if t < .5 else 2]
        for y in range(31, 46):  # bacia de pedra com pé
            w = 12 - max(0, y - 34) * 1.35 if y < 41 else 5 if y < 44 else 8
            for x in range(28):
                d = abs(x - 13.5)
                if d <= w: p[x, y] = PEDRA[0] if d > w - 1 or y in (31, 45) else OURO[3] if y == 33 and int(x) % 3 else PEDRA[5 if y == 32 else 4 if x < 9 else 3 if x < 16 else 2]
        folha.paste(im, (q * 28, 0))
    salvar(folha, 'braseiro.png')

os.makedirs(D, exist_ok=True)
fundo(); moldura(); lajes(); grimorio(); braseiro()
placa('placa.png', PEDRA)
placa('placa-funda.png', [PEDRA[1], PEDRA[1], h('0a1222'), h('0a1222'), PEDRA[0], PEDRA[2]])
placa('placa-acesa.png', [h('4a1420'), h('6b1d22'), h('8f2c20'), h('b8421f'), h('ff8a1f')], h('ffc93c'))
placa('placa-ouro.png', [OURO[1], OURO[2], OURO[3], OURO[4], OURO[5]])
