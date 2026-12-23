#!/usr/bin/env python3
"""Desenha o cenário dos Paraguaios em pixel art (public/colheita/*.png), tudo feito aqui.
Rodar: python3 scripts/paraguaios-cenario.py
O fundo sai ampliado 4x; o resto sai em tamanho de arte e o CSS amplia com image-rendering: pixelated,
usando --px (tamanho de um pixel da arte). Os rostos e as gemas não saem daqui."""
import math, os, random
from PIL import Image, ImageDraw
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'colheita')
h = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
MADEIRA = [h(x) for x in ('1f130b', '3b2516', '5a3a23', '74502f', '96693c', 'c08a50')]
LATAO = [h(x) for x in ('3a2206', '7a4a12', 'b8781f', 'e0a83a', 'ffd45c', 'fff0a8')]
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def nova(l, a, cor=(0, 0, 0, 0)): im = Image.new('RGBA', (l, a), cor); return im, im.load()
def salvar(im, nome, k=1): im.resize((im.width * k, im.height * k), 0).save(os.path.join(D, nome), optimize=True)

# ---- Fundo 480x270: fim de tarde na fazenda; no bônus, a mesma cena de noite ----
DIA = dict(ceu=('1f2a4d', '37406a', '5b4f7e', '8f5f80', 'c67774', 'ee9a62', 'ffc56e', 'ffdf93'), nuvem=('d99a9a', 'b97c8b', '8d6480'),
    astro=('fff0b8', 'ffe08a'), serra=(('8f6577', 'a9798080'[:6]), ('5d6466', '71796f'), ('4d5b45', '64734e'), ('6b6438', '857a42')),
    trigo=('6b4420', '8a5c28', 'b07c33', 'd09c43', 'ecc262'), terra=('4c301a', '5d3c20'), cerca=('2b1b12', '5a3a23', '7d5533'))
NOITE = dict(ceu=('070a1f', '0d1330', '151d45', '1f2a5c', '2c3a74', '3d4c8a', '53619c', '6d78ad'), nuvem=('4a568c', '37427a', '262f63'),
    astro=('fdf6d8', 'e8dcae'), serra=(('28305f', '35407a'), ('1c2850', '273763'), ('14233c', '1e3450'), ('1a2c38', '27404a')),
    trigo=('1f2436', '2f3448', '4a4a58', '6d6660', 'a8945e'), terra=('121829', '192136'), cerca=('0a0d1a', '1e2238', '333a56'))
def fundo(nome, C, noite):
    L, A = 480, 270; im, p = nova(L, A); r = random.Random(23); H = 196
    ceu = [h(x) for x in C['ceu']]
    for y in range(A):
        for x in range(L):
            v = min(6.99, (y / H) ** 1.15 * 7); i = int(v); p[x, y] = ceu[min(7, i + (1 if (v - i) * 16 > BAYER[y % 4][x % 4] + .5 else 0))]
    if noite:
        for _ in range(150):
            x, y = r.randrange(L), int(r.random() ** 1.4 * 150); p[x, y] = h(r.choice(('8f9bd0', 'c9d2f5', '5f6cab')))
            if r.random() < .1 and 0 < x < L - 1 and y:
                for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)): p[x + i, y + j] = h('5f6cab')
    # Sol baixo (de noite, a lua cheia da colheita), à esquerda da máquina
    cx, cy, q = (112, 118, 19) if not noite else (112, 74, 17)
    for y in range(-q - 7, q + 8):
        for x in range(-q - 7, q + 8):
            d = math.hypot(x, y)
            if d <= q: p[cx + x, cy + y] = h(C['astro'][0] if x + y < q * .5 else C['astro'][1])
            elif d <= q + 6 and (d - q) / 6 * 16 < BAYER[(cy + y) % 4][(cx + x) % 4]: p[cx + x, cy + y] = h(C['astro'][1])
    if noite:
        for a, b, s in ((-6, -4, 4), (5, 5, 3), (4, -8, 2), (-8, 7, 2)):
            for y in range(-s, s + 1):
                for x in range(-s, s + 1):
                    if x * x + y * y <= s * s: p[cx + a + x, cy + b + y] = h('d8c894')
    # Nuvens: pilhas de bolas achatadas, com a barriga reta
    for nx, ny, w in ((36, 40, 26), (150, 26, 20), (214, 60, 30), (330, 22, 32), (396, 62, 24), (452, 34, 28), (300, 92, 20), (66, 86, 18)):
        bolas = [(nx + r.uniform(-w, w) * .8, r.uniform(3, w * .28)) for _ in range(9)]
        for x in range(int(nx - w), int(nx + w) + 1):
            alto = max(max(0, b * b - (x - bx) ** 2 * .35) ** .5 for bx, b in bolas) * (1 - ((x - nx) / w) ** 4) ** .5 if abs(x - nx) < w else 0
            for y in range(int(ny - alto), ny + 1):
                if 0 <= x < L and 0 <= y < A and alto >= 1: p[x, y] = h(C['nuvem'][0 if y < ny - alto * .45 else 1 if y < ny else 2])
    # Quatro morros, do mais longe pro mais perto, com a crista iluminada
    for k, (base, alt, onda, sem) in enumerate(((156, 24, 58, 1.2), (176, 17, 44, 3.1), (192, 12, 70, 5.4), (202, 7, 52, .4))):
        cor, luz = (h(x) for x in C['serra'][k])
        for x in range(L):
            t = base - alt * (.5 + .32 * math.sin(x / onda + sem) + .18 * math.sin(x / onda * 2.3 + sem * 2))
            for y in range(int(t), A): p[x, y] = luz if y - t < 2 or ((y - t) < 9 and (y - t) / 9 * 16 < BAYER[y % 4][x % 4]) else cor
            if k in (1, 2) and math.sin(x * .11 + sem) > .1 and r.random() < .2:  # pinheiros na crista, em bosques
                a = r.randrange(5, 9) + k
                for y in range(a):
                    w = (y % 3 + y * .45) * .55
                    for i in range(-int(w), int(w) + 1):
                        if 0 <= x + i < L: p[x + i, int(t) - a + 2 + y] = luz if i < 0 and y > 1 else cor
    # Lavoura: fileiras de trigo em perspectiva
    Y0 = 204; trigo = [h(x) for x in C['trigo']]; terra = [h(x) for x in C['terra']]
    for y in range(Y0, A):
        f = (y - Y0 + 3) / (A - Y0)
        for x in range(L):
            u = (x - 240) / (.12 + f) / 34; k = u - math.floor(u)
            if k < .3: p[x, y] = terra[(x * 7 + y * 5) % 11 == 0]
            else: p[x, y] = trigo[1 if k < .42 else 2 if (x * 3 + y * 7 + int(k * 9)) % 5 else 3]
    for _ in range(2600):  # espigas soltas, maiores na frente
        y = r.randrange(Y0 + 2, A); f = (y - Y0) / (A - Y0); x = r.randrange(L); u = (x - 240) / (.12 + f + .04) / 34
        if u - math.floor(u) < .3: continue
        for k in range(1 + int(f * 5)):
            if y - k >= Y0 - 2: p[x, y - k] = trigo[4 if k >= f * 4 and r.random() < .7 else 3]
    # Cerca atrás da lavoura
    cerca = [h(x) for x in C['cerca']]
    for x in range(L):
        y = 207 + round(math.sin(x / 40) * 1.5)
        for a in (0, 5): p[x, y - a] = cerca[2]; p[x, y - a + 1] = cerca[1]; p[x, y - a + 2] = cerca[0]
        if x % 22 < 4:
            for k in range(-9, 7): p[x, y + k] = cerca[2 if x % 22 == 0 or k == -9 else 1 if x % 22 < 3 else 0]
    # Trigo alto no pé da tela, mais cheio nos cantos
    for _ in range(300):
        x = int(240 + r.choice((-1, 1)) * (60 + 180 * r.random() ** .6)); y = A - 1 + r.randrange(0, 6); alto = r.randrange(9, 26); vira = r.uniform(-.35, .35)
        for k in range(alto):
            xx, yy = round(x + vira * k * k / alto), y - k
            if 0 <= xx < L and 0 <= yy < A:
                p[xx, yy] = trigo[1 if k < alto * .4 else 2 if k < alto * .7 else 4]
                if k >= alto * .7 and k % 2 and 0 <= xx + 1 < L: p[xx + 1, yy] = trigo[3]
    if noite:  # vaga-lumes
        for _ in range(46):
            x, y = r.randrange(2, L - 2), r.randrange(178, 262); p[x, y] = h('fff6a0')
            for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)): p[x + i, y + j] = h('9aa85a')
    salvar(im, nome, 4)

# ---- Moldura de tábuas com cantoneira de latão: borda de 13, miolo de 32 que se repete ----
def tabua(p, x0, y0, l, a, r, deitada, base=2):
    for y in range(a):
        for x in range(l):
            t, c = (y, x) if deitada else (x, y); larg = a if deitada else l
            i = base + (1 if (t * 5 + int(math.sin(c * .22 + t * 1.9) * 1.6)) % 7 == 0 else 0) - (r.random() < .07)
            if t == 0: i = base + 2
            elif t == larg - 1: i = base - 2
            elif t == 1: i = base + 1
            p[x0 + x, y0 + y] = MADEIRA[max(0, min(5, i))]
def moldura():
    B, M = 13, 32; N = B * 2 + M; im, p = nova(N, N, MADEIRA[0]); r = random.Random(4)
    for y in (1, 6): tabua(p, 0, y, N, 5, r, True); tabua(p, 0, N - B + y, N, 5, r, True, 2 if y == 1 else 1)
    for x in (1, 6): tabua(p, x, B - 1, 5, M + 2, r, False); tabua(p, N - B + x, B - 1, 5, M + 2, r, False, 2 if x == 1 else 1)
    for k in range(N):  # fio de latão por dentro
        for a in (B - 1, N - B):
            if B - 1 <= k <= N - B: p[k, a] = LATAO[3 if a < B else 2]; p[a, k] = LATAO[3 if a < B else 2]
    for sx in (0, 1):
        for sy in (0, 1):
            for y in range(12):
                for x in range(12):
                    if x > 5 and y > 5: continue
                    xx, yy = (N - 1 - x if sx else x), (N - 1 - y if sy else y); fora = min(x, y) == 0; dentro = (x == 11 or y == 11 or (x == 5 and y >= 5) or (y == 5 and x >= 5))
                    p[xx, yy] = LATAO[0] if fora or dentro else LATAO[4 if (min(x, y) == 1) != bool(sx and sy) and min(x, y) == 1 else 3 if (x + y) % 5 else 2]
            for x, y in ((3, 3), (9, 3), (3, 9)): p[N - 1 - x if sx else x, N - 1 - y if sy else y] = LATAO[0]
    for y in range(B, N - B):
        for x in range(B, N - B): p[x, y] = h('150d08')
    salvar(im, 'moldura.png')

# ---- Canteiros da grade: 2x2 casas de 36, com sulcos de enxada ----
def canteiro():
    im, p = nova(72, 72); r = random.Random(6)
    for q in range(4):
        x0, y0 = q % 2 * 36, q // 2 * 36; claro = q in (0, 3)
        for y in range(36):
            for x in range(36):
                d = min(x, y, 35 - x, 35 - y); i = '1c130d'
                if d == 0: i = '0f0905'
                elif d == 1: i = '3a2719' if (x == 1 or y == 1) and x < 34 and y < 34 else '140c07'
                else:
                    s = (y + int(math.sin(x * .35 + q) * 1.2)) % 7
                    i = ('2c1d13' if claro else '271a11') if s in (0, 1) else ('1d130c' if s == 5 else '241710' if claro else '20150e')
                    if r.random() < .025: i = '3d2a1b'
                p[x0 + x, y0 + y] = h(i)
    salvar(im, 'canteiro.png')

# ---- Tábuas de 9 pedaços, 24x24 com fatia de 8 (iguais às placas do Portais, em madeira) ----
def placa(nome, c, fio=None, liso=False):
    im, p = nova(24, 24)
    for y in range(24):
        for x in range(24):
            dx, dy = min(x, 23 - x), min(y, 23 - y); d = min(dx, dy)
            if dx + dy < 1: continue
            if d == 0 or dx + dy == 2: p[x, y] = h('150d08')
            elif d == 1: p[x, y] = c[4] if y == 1 else c[0] if y >= 21 else c[3] if x == 1 else c[1]
            elif fio and d == 2: p[x, y] = fio
            elif y >= 21: p[x, y] = c[1]
            else: p[x, y] = c[2] if liso or y % 7 != 5 else c[1]
    if not fio and not liso:
        for x, y in ((4, 4), (19, 4), (4, 18), (19, 18)): p[x, y] = h('150d08'); p[x, y - 1] = LATAO[3]
    salvar(im, nome)

# ---- Quadro de avisos: moldura de madeira com uma folha pregada ----
def quadro():
    N = 64; im, p = nova(N, N); r = random.Random(9); folha = [h(x) for x in ('a98a5c', 'd8c08c', 'eddcb0', 'f6eac8')]
    for y in range(N):
        for x in range(N):
            d = min(x, y, N - 1 - x, N - 1 - y); luz = x + y < N
            if d == 0: c = MADEIRA[0]
            elif d < 7: c = MADEIRA[4 if d == 1 and luz else 1 if d in (1, 6) else 3 if (x * 3 + y * 5 + r.randrange(3)) % 9 == 0 else 2]
            elif d == 7: c = MADEIRA[0]
            elif d < 11: c = MADEIRA[1 if (x + y * 3) % 7 else 0]
            elif d == 11: c = folha[0]
            else: c = folha[3]  # lisa: a folha estica, e mancha esticada vira risco
            p[x, y] = c
    for x, y in ((14, 14), (N - 16, 14), (14, N - 16), (N - 16, N - 16)):  # percevejos
        for i, j, k in ((0, 0, 4), (1, 0, 3), (0, 1, 3), (1, 1, 1)): p[x + i, y + j] = LATAO[k]
    for sx in (0, 1):  # um rasgadinho no canto da folha
        for k in range(3): p[N - 12 - k if sx else 11 + k, N - 12] = MADEIRA[1]
    salvar(im, 'quadro.png')

# ---- Moinho: 8 quadros de 64x92 (as 8 pás dão um oitavo de volta e repetem) ----
def moinho():
    Q = 8; folha = Image.new('RGBA', (64 * Q, 92)); r = random.Random(2)
    ruido = [[r.random() for _ in range(64)] for _ in range(92)]
    for q in range(Q):
        im, p = nova(64, 92)
        for y in range(36, 92):  # torre de tábuas, mais larga no pé
            w = 7 + (y - 36) * .15
            for x in range(64):
                d = x - 31.5
                if abs(d) <= w:
                    i = 4 if d < -w * .55 else 3 if d < 0 else 2
                    if (y - 36) % 9 == 0: i = 1
                    if ruido[y][x] < .08: i -= 1
                    p[x, y] = MADEIRA[0] if abs(d) > w - 1 else MADEIRA[max(0, i)]
        for y in range(74, 92):  # porta
            for x in range(27, 37): p[x, y] = MADEIRA[0] if x in (27, 36) or y == 74 else h('8e2a1f') if x != 31 else h('5a1812')
        for y in range(54, 62):  # janela acesa
            for x in range(28, 36): p[x, y] = MADEIRA[0] if x in (28, 35) or y in (54, 61) else LATAO[4 if x != 31 else 1]
        for y in range(23, 38):  # telhado
            w = (y - 22) * .72
            for x in range(64):
                d = x - 31.5
                if abs(d) <= w: p[x, y] = MADEIRA[0] if abs(d) > w - 1 or y == 37 else h('b4402f' if d < -1 else '8e2a1f') if y % 4 else h('6a1d15')
        cx, cy = 31.5, 31
        for k in range(8):
            a = (k + q / Q) * math.pi / 4
            for t in range(40, 290):
                t /= 10
                for s in range(-10, 11):
                    s /= 3
                    lim = .5 if t < 10 else 2.9
                    if abs(s) > lim: continue
                    x, y = int(cx + math.cos(a) * t - math.sin(a) * s + .5), int(cy + math.sin(a) * t + math.cos(a) * s + .5)
                    if 0 <= x < 64 and 0 <= y < 92: p[x, y] = MADEIRA[0] if t > 28 or t < 10 or abs(s) > 2.1 or 9.9 < t < 11 else h('f0dfb4') if s < 0 else h('cdb583')
        for y in range(-3, 4):
            for x in range(-3, 4):
                if x * x + y * y <= 10: p[32 + x, 31 + y] = LATAO[0] if x * x + y * y > 5 else LATAO[4 if x + y < 0 else 2]
        folha.paste(im, (q * 64, 0))
    salvar(folha, 'moinho.png')

# ---- Celeiro 112x92 em três quartos, ao pé do quadro: frente clara, lateral na sombra, silo atrás e feno na porta ----
def celeiro():
    im, p = nova(112, 92); d = ImageDraw.Draw(im); r = random.Random(7)
    ESC, SOMBRA = h('1c0f0a'), [h(x) for x in ('4a120d', '5f1a13', '74231a')]; V = [h(x) for x in ('8a2b1f', 'a83a2b', 'c04a37')]
    B = [h('f6ead0'), h('cdb68e')]; T = [h(x) for x in ('2c2230', '43364a', '5a4a5c', '756370', '9a8488')]; S = [h(x) for x in ('3f4252', '5d6273', '838a98', 'adb3ba', 'd6d8d6')]
    FENO = [h(x) for x in ('7a4a12', 'b8781f', 'dba23a', 'f4cd6a')]
    CHAO, DX, DY = 86, 42, -7                       # a lateral corre 42 px pra direita, subindo 7
    beira, joelho, pico = (6, 50), (13, 31), (32, 17)
    direita = lambda q: (64 - q[0], q[1])
    # Silo atrás do telhado
    for x in range(86, 107):
        k = (x - 86) / 20; c = 3 if k < .18 else 4 if k < .38 else 3 if k < .55 else 2 if k < .8 else 1
        t = round(17 - 11 * math.sqrt(max(0, 1 - ((x - 96) / 10.5) ** 2)))
        for y in range(t, CHAO - 5): p[x, y] = S[max(0, c - 1)] if y < 18 and (x + y) % 5 == 0 else S[0] if y == 18 else S[c - 1] if y > 18 and y % 8 == 2 else S[c]
    d.line((96, 3, 96, 6), fill=S[4])
    # Lateral na sombra, com tábuas em pé e duas janelas acesas
    jd = direita(beira)
    for x in range(jd[0] - 4, jd[0] + DX - 3):
        sobe = round((x - jd[0]) * DY / DX)
        for y in range(beira[1] + sobe - 2, CHAO + sobe): p[x, y] = SOMBRA[0] if x % 5 == 0 else SOMBRA[2 if y > beira[1] + sobe + 6 else 1]
        for y in range(CHAO + sobe - 3, CHAO + sobe): p[x, y] = S[1 if (x // 4 + y) % 2 else 0]
    for x0 in (66, 82):
        for x in range(x0, x0 + 9):
            sobe = round((x - jd[0]) * DY / DX)
            for y in range(12): p[x, 60 + sobe + y] = B[1] if x in (x0, x0 + 8) or y in (0, 11) else SOMBRA[0] if x == x0 + 4 or y == 5 else LATAO[4] if y < 5 else LATAO[3]
    # Água da direita do telhado, em duas quedas, com telhas em fiadas
    def queda(q0, q1, tons):
        n = max(abs(q1[1] - q0[1]), abs(q1[0] - q0[0])) * 3
        for i in range(n + 1):
            v = i / n; x0 = q0[0] + (q1[0] - q0[0]) * v; y0 = q0[1] + (q1[1] - q0[1]) * v; fiada = int((y0 - q0[1]) // 3)
            for u in range(DX + 5):
                x, y = round(x0 + u), round(y0 + u * DY / DX); linha = (y0 - q0[1]) % 3 < 1
                junta = (u + fiada * 4) % 8 == 0
                if 0 <= x < 112: p[x, y] = tons[0] if linha or junta else tons[2 if (u // 8 + fiada * 3) % 5 == 0 else 1]
    jo, be = direita(joelho), (direita(beira)[0] + 3, beira[1] + 3)
    queda(pico, jo, (T[2], T[3], T[4])); queda(jo, be, (T[0], T[1], T[2]))
    d.line((*pico, pico[0] + DX + 4, pico[1] + DY), fill=T[4]); d.line((be[0], be[1] + 1, be[0] + DX + 4, be[1] + 1 + DY), fill=ESC)
    # Frente: tábuas claras, sapata de pedra
    frente = Image.new('1', im.size); ImageDraw.Draw(frente).polygon([(9, CHAO - 1), (9, 47), joelho, pico, jo, (55, 47), (55, CHAO - 1)], fill=1); f = frente.load()
    for y in range(92):
        for x in range(112):
            if f[x, y]: p[x, y] = S[2 if (x // 5 + y // 2) % 2 else 1] if y > CHAO - 4 else V[0] if (x - 9) % 5 == 0 or y < 24 else V[2] if x < 22 else V[1]
    # Friso branco do beiral
    for q0, q1 in ((pico, joelho), (joelho, (beira[0] - 2, beira[1] + 3)), (pico, jo), (jo, be)):
        ingreme = abs(q1[1] - q0[1]) > abs(q1[0] - q0[0]); fora = (1 if q1[0] > q0[0] else -1, 0) if ingreme else (0, -1)
        for k, cor in ((2, T[4]), (-2, V[0]), (-1, B[1]), (0, B[0]), (1, B[0])): d.line((q0[0] + fora[0] * k, q0[1] + fora[1] * k, q1[0] + fora[0] * k, q1[1] + fora[1] * k), fill=cor)
    def folha(x0, y0, l, a):
        d.rectangle((x0, y0, x0 + l - 1, y0 + a - 1), fill=V[0], outline=B[0])
        d.line((x0 + 1, y0 + 1, x0 + l - 2, y0 + a - 2), fill=B[1]); d.line((x0 + l - 2, y0 + 1, x0 + 1, y0 + a - 2), fill=B[0]); d.line((x0, y0 + a // 2, x0 + l - 1, y0 + a // 2), fill=B[0])
    folha(19, 57, 13, CHAO - 57); folha(32, 57, 13, CHAO - 57); d.line((17, 55, 46, 55), fill=ESC); d.line((17, 54, 46, 54), fill=S[2])
    # Porta do palheiro aberta, com feno saindo e a viga da roldana
    d.rectangle((25, 32, 39, 46), fill=ESC, outline=B[0]); d.rectangle((32, 23, 33, 28), fill=MADEIRA[1]); p[32, 29] = p[33, 29] = LATAO[4]
    for x in range(26, 39):
        for y in range(39 + abs(x - 32) // 3 + r.randrange(2), 46): p[x, y] = FENO[r.choice((1, 2, 2, 3))]
    for x in (28, 31, 35): d.line((x, 46, x, 48 + x % 3), fill=FENO[2])
    # Contorno escuro na silhueta, como o do moinho
    a = im.getchannel('A').load()
    for x, y in [(x, y) for y in range(92) for x in range(112) if not a[x, y] and any(0 <= x + i < 112 and 0 <= y + j < 92 and a[x + i, y + j] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]: p[x, y] = ESC
    # Fardos na frente e o trigo subindo na base, pra ele não ficar colado por cima do campo
    def fardo(x0, y0, l, a):
        d.rectangle((x0, y0, x0 + l - 1, y0 + a - 1), fill=FENO[2], outline=ESC); d.line((x0 + 1, y0 + 1, x0 + l - 2, y0 + 1), fill=FENO[3])
        for _ in range(l * a // 5): p[x0 + 1 + r.randrange(l - 2), y0 + 2 + r.randrange(a - 3)] = FENO[r.choice((1, 3))]
        for k in (l // 4, l - 1 - l // 4): d.line((x0 + k, y0 + 1, x0 + k, y0 + a - 2), fill=FENO[0])
    fardo(48, 78, 16, 10); fardo(62, 79, 16, 10); fardo(55, 69, 16, 10)
    for x in range(2, 110):
        base = CHAO + 1 + (round((x - 58) * DY / DX) if 78 < x < 100 else -3 if x >= 100 else 0)
        if 18 < x < 46: base += 3                   # caminho livre na porta
        for y in range(base - r.randrange(1, 6), 92):
            if (x + y * 2) % 3 or y > base: p[x, y] = FENO[r.choice((0, 1, 1, 2, 2, 3))]
    salvar(im, 'celeiro.png')

fundo('fundo.png', DIA, False); fundo('fundo-bonus.png', NOITE, True); moldura(); canteiro(); quadro(); moinho(); celeiro()
placa('tabua.png', [MADEIRA[0], MADEIRA[1], MADEIRA[2], MADEIRA[3], MADEIRA[4]])
placa('tabua-funda.png', [h('150d08'), h('150d08'), h('20140c'), h('0d0805'), h('0d0805')], liso=True)
placa('tabua-vermelha.png', [h('3c0e09'), h('6a1d15'), h('8e2a1f'), h('a83a2b'), h('d2604a')], LATAO[3])
placa('tabua-latao.png', [LATAO[1], LATAO[2], LATAO[3], LATAO[4], LATAO[5]], liso=True)
