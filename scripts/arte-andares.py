#!/usr/bin/env python3
"""Desenha as mesas do Grande Salão e da Sala VIP, o piso, a parede e os enfeites dos andares de cima
em public/cassino/andares/. Feita pra Teletela, no mesmo traço do boteco (arte-boteco.py): vista de cima
inclinada, contorno escuro e a frente do móvel aparecendo. Cada mesa sai em 5 materiais: 0 gasta, 1 bronze,
2 prata, 3 ouro, 4 diamante. Uso: python3 scripts/arte-andares.py   (precisa do Pillow)"""
import importlib.util, math, os
from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
esp = importlib.util.spec_from_file_location('boteco', os.path.join(RAIZ, 'scripts/arte-boteco.py'))
B = importlib.util.module_from_spec(esp); esp.loader.exec_module(B)
SAI = os.path.join(RAIZ, 'public/cassino/andares')
K, AROS, nova, cx = B.K, B.AROS, B.nova, B.cx
def salvar(i, n): i.save(os.path.join(SAI, n + '.png'), optimize=True)

# madeira da saia: base, luz, sombra
MOGNO = [('#6b4a3a', '#86624e', '#4a3128'), ('#7a4028', '#a05a3a', '#522818'), ('#743629', '#9a4c3a', '#4c2019'), ('#6a2a24', '#93403a', '#431815'), ('#4f2530', '#74394a', '#32151e')]
EBANO = [('#3b3340', '#544a5c', '#262029'), ('#3a2a2e', '#553e42', '#241a1d'), ('#2f2c3c', '#4a465e', '#1d1b27'), ('#33243a', '#4f3a59', '#1f1525'), ('#252a45', '#3d4569', '#161a2d')]
CORES = {'r': '#d63a45', 'k': '#241f2e', 'w': '#f4efe2', 'y': '#fee761', 'b': '#2b7fd0', 'g': '#4fae57', 'p': '#a35bc4', 'o': '#f08a35'}
NUM = {'0': '7 5 5 5 7', '1': '2 6 2 2 7', '2': '7 1 7 4 7', '4': '5 5 7 1 1', '5': '7 4 7 1 7', '6': '7 4 7 5 7', '8': '7 5 7 5 7', '9': '7 5 7 1 7'}
def numero(d, x, y, n, c):
    for ch in str(n):
        for ly, v in enumerate(NUM[ch].split()):
            for lx in range(3):
                if int(v) >> (2 - lx) & 1: d.point((x + lx, y + ly), c)
        x += 4

def movel(w, h, forma, altura, madeira, pe=None):
    """Sobe um móvel a partir do contorno do tampo: a saia de ripas embaixo e o contorno escuro em volta."""
    b, l, s = madeira; m = Image.new('1', (w, h)); forma(ImageDraw.Draw(m)); topo = m.load()
    dentro = lambda x, y: 0 <= x < w and 0 <= y < h and topo[x, y]
    corpo = {}
    for x in range(w):
        fundo = max((y for y in range(h) if topo[x, y]), default=None)
        if fundo is None: continue
        for y in range(h):
            if topo[x, y]: corpo[x, y] = b
        for k in range(1, altura + 1): corpo[x, fundo + k] = s if k in (1, altura) or x % 6 == 0 else l if x % 6 == 1 else b
    i, d = nova(w, h)
    for (x, y) in corpo:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in corpo and 0 <= q[0] < w and 0 <= q[1] < h: i.putpixel(q, (24, 20, 37, 255))
    for (x, y), c in corpo.items():
        if 0 <= y < h: d.point((x, y), c)
    # filete escuro separando o tampo da saia
    for x in range(w):
        for y in range(h):
            if topo[x, y] and not dentro(x, y + 1): d.point((x, y), K)
    return i, d

def rr(d, x0, y0, x1, y1, r, c, borda=None): d.rounded_rectangle([x0, y0, x1, y1], r, fill=c, outline=borda)
def fichas(d, x, y, c, n):
    """Pilha de fichas vista de cima, 5 px de largura."""
    for k in range(n):
        yy = y - k * 2; cx(d, x, yy, 5, 3, K); cx(d, x, yy, 5, 2, c); d.point((x + 2, yy), '#ffffff'); d.point((x, yy + 1), '#ffffff')
    cx(d, x + 1, y - n * 2 + 1, 3, 1, c); d.point((x + 2, y - n * 2 + 1), '#ffffff')
def carta(d, x, y, c, verso=False):
    cx(d, x - 1, y - 1, 7, 9, '#00000055'); cx(d, x, y, 5, 7, '#fbf6e6'); cx(d, x, y + 6, 5, 1, '#a89f8c')
    if verso: cx(d, x + 1, y + 1, 3, 4, c)
    else: d.point((x + 1, y + 1), c); cx(d, x + 2, y + 2, 1, 3, c); d.point((x + 3, y + 3), c); d.point((x + 1, y + 3), c)
def dado(d, x, y, c='#d63a45'):
    cx(d, x - 1, y - 1, 7, 8, K); cx(d, x, y, 5, 4, c); cx(d, x, y, 5, 1, '#ff8a86'); cx(d, x, y + 4, 5, 2, '#8e1f2c')
    d.point((x + 1, y + 1), '#fff'); d.point((x + 3, y + 3), '#fff'); d.point((x + 2, y + 5), '#fff')

# ---- Mesa de dados: a "banheira" comprida, com a parede alta de borracha ----
def mesadados(nv):
    mb, ml, ms = AROS[nv]
    p, pl, ps = [('#5a7d74', '#6d9086', '#456259'), ('#2a6f8f', '#3b88aa', '#1e546d'), ('#28628f', '#3a7dad', '#1c486b'), ('#8c2f43', '#a94559', '#661f30'), ('#3b3f98', '#5258b4', '#2a2d70')][nv]
    i, d = movel(96, 50, lambda q: rr(q, 1, 1, 94, 36, 14, 1), 12, MOGNO[nv])
    b, l, s = MOGNO[nv]
    rr(d, 1, 1, 94, 36, 14, b); rr(d, 1, 1, 94, 35, 14, None, l)
    rr(d, 3, 3, 92, 34, 12, None, mb); rr(d, 3, 3, 92, 33, 12, None, ml if nv else mb); d.line([14, 34, 81, 34], fill=ms)
    rr(d, 5, 5, 90, 32, 10, K); rr(d, 6, 6, 89, 31, 9, p)
    # parede de trás (borracha em losangos), que dá a fundura
    m = Image.new('1', (96, 50)); rr(ImageDraw.Draw(m), 6, 6, 89, 31, 9, 1)
    for x in range(6, 90):
        for y in range(6, 12):
            if m.getpixel((x, y)): d.point((x, y), ps if (x + y) % 4 and (x - y) % 4 else p)
        for y in (12,):
            if m.getpixel((x, y)): d.point((x, y), K)
    br, am = '#e9efe9', '#fee761'
    for k, n in enumerate((4, 5, 6, 8, 9, 10)):
        x, larg = 22 + k * 9, 10 if n < 10 else 13; cx(d, x, 13, larg, 9, br); cx(d, x + 1, 14, larg - 2, 7, pl if k % 2 else p)
        numero(d, x + 3, 15, n, am if n in (6, 8) else br)
    d.line([23, 24, 77, 24], fill=br); d.line([18, 27, 78, 27], fill=br); d.arc([12, 14, 24, 27], 90, 180, fill=br); d.line([12, 15, 12, 20], fill=br)
    d.line([78, 27, 82, 23], fill=br); d.line([82, 23, 82, 15], fill=br); cx(d, 30, 25, 40, 2, '#c8404a'); d.line([14, 29, 82, 29], fill=ps)
    dado(d, 63, 21); dado(d, 71, 23)
    fichas(d, 13, 24, CORES['y'], 2); fichas(d, 34, 27, CORES['b'], 3); fichas(d, 41, 27, CORES['r'], 2); fichas(d, 83, 18, CORES['g'], 2)
    for x, c in ((26, 'r'), (31, 'b'), (36, 'y'), (56, 'g'), (61, 'k'), (66, 'r')): cx(d, x, 3, 4, 2, CORES[c]); d.point((x + 1, 3), '#fff')  # canaleta de fichas
    d.line([44, 31, 58, 22], fill='#e8b796'); d.line([57, 21, 60, 22], fill='#e8b796')  # rodo do crupiê
    if nv == 0: cx(d, 18, 5, 6, 1, s); cx(d, 80, 40, 7, 3, '#8b9bb4'); cx(d, 81, 40, 5, 1, '#c0cbdc')
    placa(d, nv, 48, 41); salvar(i, f'mesadados-{nv}')

def placa(d, nv, x, y, r=7):
    """Plaquinha do material na frente do móvel."""
    if not nv: return
    b, l, s = AROS[nv]; cx(d, x - r, y - 1, r * 2, 6, K); cx(d, x - r + 1, y, r * 2 - 2, 4, b); cx(d, x - r + 1, y, r * 2 - 2, 1, l); cx(d, x - r + 1, y + 3, r * 2 - 2, 1, s)
    if nv > 2: cx(d, x - 1, y + 1, 2, 2, '#ffffff')

# ---- Corrida de cavalos: a pista em miniatura, com o balcão de apostas em volta ----
CAVALO = ['......oo.', '...jj.ooo', 'o..jjoo..', '.ooooooo.', '.oooooo..', '.o.o.o.o.', 'o..o..o..']
def cavalo(d, x, y, pelo, camisa, vira=False):
    for ly, linha in enumerate(CAVALO):
        for lx, ch in enumerate(linha):
            if ch != '.': d.point((x + (8 - lx if vira else lx), y + ly), pelo if ch == 'o' else camisa)
def cavalos(nv):
    b, l, s = MOGNO[nv]; mb, ml, ms = AROS[nv]
    i, d = movel(118, 54, lambda q: rr(q, 1, 1, 116, 40, 7, 1), 12, MOGNO[nv])
    rr(d, 1, 1, 116, 40, 7, b); rr(d, 1, 1, 116, 39, 7, None, l); rr(d, 3, 3, 114, 37, 6, None, mb)
    if nv: d.line([9, 3, 108, 3], fill=ml); d.line([9, 37, 108, 37], fill=ms)
    rr(d, 5, 5, 112, 35, 5, K); g, gl = [('#6f8a55', '#7d9a60'), ('#4f9a4c', '#5dab56')][min(nv, 1)]
    rr(d, 6, 6, 111, 34, 4, g)
    for x in range(6, 112, 12): cx(d, x, 7, 6, 27, gl)
    terra, tl, ts = '#d9a673', '#e8bd8c', '#b98350'
    rr(d, 9, 7, 108, 33, 13, terra, '#f4efe2'); rr(d, 11, 9, 106, 31, 11, None, tl)
    rr(d, 28, 15, 89, 25, 5, g, '#f4efe2')
    for x in range(32, 88, 10): cx(d, x, 16, 5, 9, gl)
    for x in range(20, 100, 9): d.point((x, 11), ts); d.point((x + 4, 29), ts)
    rr(d, 34, 18, 50, 23, 3, '#3f9fd0', '#bfe6f5'); cx(d, 38, 20, 5, 1, '#8fd6f5')  # lago
    for x, y in ((54, 18), (82, 20)): cx(d, x, y, 5, 4, '#2f6b3a'); cx(d, x + 1, y - 1, 3, 2, '#4fae57'); cx(d, x + 2, y + 4, 1, 1, '#6b3f26')
    cx(d, 63, 17, 15, 7, K); numero(d, 65, 18, 1, '#fee761'); numero(d, 69, 18, 4, '#fee761'); numero(d, 73, 18, 2, '#fee761')  # placar
    for y in range(26, 33):
        for x in range(3): d.point((84 + x, y), '#ffffff' if (x + y) % 2 else K)  # chegada
    cavalo(d, 70, 25, '#4a2a1c', CORES['r']); cavalo(d, 57, 26, '#fbf8f0', CORES['b']); cavalo(d, 42, 25, '#241f2e', CORES['y'])
    cavalo(d, 33, 8, '#2b2330', CORES['g'], True); cavalo(d, 47, 8, '#7a4028', CORES['p'], True)
    cx(d, 58, 3, 2, 3, ml if nv else '#8b9bb4')
    # terminais de aposta na frente
    for k in range(6):
        x = 8 + k * 18; cx(d, x, 42, 12, 8, K); cx(d, x + 1, 43, 10, 4, '#123a4a'); cx(d, x + 1, 43, 10, 1, '#2f8aa0'); cx(d, x + 2, 45, 3 + k % 3 * 2, 1, '#7ff0c0')
        for j, c in enumerate('ryg'): cx(d, x + 2 + j * 3, 48, 2, 1, CORES[c])
        if nv: cx(d, x, 41, 12, 1, mb)
    if nv == 0: cx(d, 96, 6, 8, 2, '#8b9bb4'); cx(d, 44, 43, 10, 4, '#1d1a24'); d.line([46, 43, 51, 46], fill='#566379')
    salvar(i, f'cavalos-{nv}')

# ---- Bacará: mesa comprida de pontas redondas, com o recorte do crupiê atrás ----
def bacara(nv):
    b, l, s = EBANO[nv]; mb, ml, ms = AROS[nv]
    p, pl, ps = [('#77505a', '#8b626c', '#5a3a43'), ('#8a2438', '#a5364c', '#641627'), ('#1f6a55', '#2e8369', '#154c3c'), ('#7c1c34', '#9b2d47', '#571024'), ('#2c3480', '#424b9f', '#1d2359')][nv]
    def forma(q):
        rr(q, 1, 2, 94, 38, 17, 1); q.ellipse([36, -8, 59, 6], fill=0)
    i, d = movel(96, 50, forma, 10, EBANO[nv])
    couro, cl = [('#5d5560', '#776d7a'), ('#5b2c22', '#7e4434'), ('#363a4c', '#525873'), ('#2b2030', '#4a3a52'), ('#1c2140', '#364078')][nv]
    m = Image.new('1', (96, 50)); forma(ImageDraw.Draw(m)); dist = {}
    # distância até a borda: couro, filete de metal, pano
    fr = [(x, y) for x in range(96) for y in range(50) if m.getpixel((x, y))]; dentro = set(fr)
    n = 0; resto = set(fr)
    while resto:
        borda = {q for q in resto if any((q[0] + a, q[1] + c) not in resto for a, c in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
        for q in borda: dist[q] = n
        resto -= borda; n += 1
    for (x, y), k in dist.items():
        d.point((x, y), K if k == 0 and y > 30 and (x, y + 1) not in dentro else couro if k in (0, 3) else cl if k in (1, 2) and y < 16 else couro if k < 4 else (ml if y < 20 else mb) if k == 4 else ps if k == 5 else p)
    # casas: empate, banca e jogador, em faixas que acompanham a curva
    def faixa(folga, c):
        for (x, y), k in dist.items():
            if k == folga and y > 15: d.point((x, y), c)
    faixa(8, '#8be68f'); faixa(11, '#f4efe2'); faixa(13, '#fee761')
    for k in range(9):  # lugares numerados
        a = math.pi * (0.06 + .88 * k / 8); x = 47.5 + 37 * math.cos(a) * 1.02; y = 17 + 15 * math.sin(a)
        cx(d, round(x) - 1, round(y) - 1, 3, 3, pl); d.point((round(x), round(y)), '#fee761')
    carta(d, 29, 13, CORES['r']); carta(d, 36, 13, CORES['k']); carta(d, 54, 13, CORES['k']); carta(d, 61, 13, CORES['r'])
    cx(d, 46, 14, 4, 4, '#fee761'); cx(d, 47, 15, 2, 2, ps)
    cx(d, 39, 7, 18, 4, K)  # bandeja de fichas
    for k, c in enumerate('rbygkp'): cx(d, 40 + k * 3 - (k > 4), 8, 2, 2, CORES[c])
    cx(d, 72, 9, 12, 7, K); cx(d, 73, 10, 10, 5, '#a22633' if nv != 3 else '#2b3f7a'); cx(d, 73, 10, 10, 1, '#f6757a'); cx(d, 73, 13, 4, 2, '#fbf6e6')  # sapato
    fichas(d, 18, 24, CORES['y'], 3); fichas(d, 24, 26, CORES['k'], 2); fichas(d, 66, 27, CORES['r'], 3); fichas(d, 47, 29, CORES['b'], 2)
    if nv == 0: cx(d, 78, 22, 7, 3, '#8b9bb4'); cx(d, 12, 30, 5, 1, '#c9b8a8')
    placa(d, nv, 48, 42); salvar(i, f'bacara-{nv}')

# ---- Roleta VIP: roda grande no meio e um pano de cada lado ----
def roletavip(nv):
    b, l, s = EBANO[nv]; mb, ml, ms = AROS[nv]
    p, pl, ps = [('#5a6f7d', '#6d8290', '#445661'), ('#1f6a55', '#2e8369', '#154c3c'), ('#25508c', '#3868aa', '#1a3a68'), ('#5b2070', '#75348c', '#40134f'), ('#1f2a55', '#33417a', '#141c3c')][nv]
    def forma(q): rr(q, 1, 6, 116, 37, 9, 1); q.ellipse([37, 0, 80, 42], fill=1)
    i, d = movel(118, 54, forma, 10, EBANO[nv])
    rr(d, 1, 6, 116, 36, 9, b, l); d.ellipse([37, 0, 80, 41], fill=b, outline=l)
    rr(d, 4, 9, 113, 33, 6, mb); rr(d, 5, 10, 112, 32, 5, K); rr(d, 6, 11, 111, 31, 4, p); d.line([9, 11, 108, 11], fill=ps); d.line([9, 31, 108, 31], fill=pl)
    # panos: 3 fileiras de números e as casas de fora
    for lado, x0 in ((0, 10), (1, 83)):
        cx(d, x0, 14, 25, 10, '#f4efe2')
        for f in range(3):
            for c in range(6): cx(d, x0 + 1 + c * 4, 15 + f * 3, 3, 2, CORES['r' if (c + f + lado) % 2 else 'k'])
        cx(d, x0, 26, 25, 4, '#f4efe2')
        for c, cor in enumerate((p, CORES['r'], CORES['k'], p)): cx(d, x0 + 1 + c * 6, 27, 5, 2, cor)
    fichas(d, 15, 22, CORES['y'], 3); fichas(d, 27, 28, CORES['b'], 2); fichas(d, 90, 28, CORES['p'], 2); fichas(d, 99, 21, CORES['y'], 2); fichas(d, 103, 23, CORES['g'], 3)
    # roda
    X, Y = 58.5, 20.5
    d.ellipse([39, 1, 78, 40], fill=K); d.ellipse([40, 2, 77, 39], fill=ms); d.ellipse([40, 2, 77, 38], fill=mb); d.arc([41, 3, 76, 38], 170, 300, fill=ml); d.ellipse([43, 5, 74, 36], fill=s)
    for x in range(118):
        for y in range(54):
            r = math.hypot(x - X, y - Y); a = (math.atan2(y - Y, x - X) / math.tau) % 1
            if 9.5 < r <= 15: c = int(a * 25); d.point((x, y), '#2f9a57' if c == 0 else CORES['r'] if c % 2 else CORES['k'])
            elif 8.6 < r <= 9.5: d.point((x, y), mb)
    d.ellipse([50, 12, 67, 29], fill='#6b3f26' if nv < 3 else '#4a2030'); d.arc([51, 13, 66, 28], 180, 300, fill='#a8683e')
    cx(d, 58, 14, 2, 14, mb); cx(d, 52, 20, 14, 2, mb); cx(d, 56, 18, 6, 6, K); cx(d, 57, 19, 4, 4, ml); d.point((57, 19), '#ffffff')
    for x, y in ((52, 20), (65, 21), (58, 14), (59, 27)): d.point((x, y), ml)
    cx(d, 68, 12, 2, 2, '#ffffff')  # bolinha
    if nv == 0: cx(d, 86, 8, 6, 1, s); cx(d, 24, 39, 8, 3, '#8b9bb4')
    if nv > 2:
        for x, y in ((41, 20), (76, 20), (58, 3), (58, 37)): cx(d, x, y, 2, 2, '#ffffff')
    placa(d, nv, 59, 46); salvar(i, f'roletavip-{nv}')

# ---- Poker VIP: mesa oval com poltronas de veludo ----
def poltrona(d, x, y, cor, luz, som, lado, metal):
    cx(d, x + 1, y, 13, 16, K); cx(d, x, y + 1, 15, 14, K); cx(d, x + 1, y + 1, 13, 14, som)
    ass = {'baixo': (3, 5, 9, 9), 'cima': (3, 2, 9, 8), 'direita': (5, 3, 9, 9), 'esquerda': (1, 3, 9, 9)}[lado]
    cx(d, x + ass[0], y + ass[1], ass[2], ass[3], cor); cx(d, x + ass[0], y + ass[1], ass[2], 1, luz)
    enc = {'baixo': [(2 + k * 4, 2) for k in range(3)], 'cima': [(3 + k * 4, 12) for k in range(3)], 'direita': [(2, 3 + k * 4) for k in range(3)], 'esquerda': [(12, 3 + k * 4) for k in range(3)]}[lado]
    for px, py in enc: cx(d, x + px, y + py, 2, 2, luz)
    if metal:
        for px, py in ((1, 1), (13, 1), (1, 14), (13, 14)): d.point((x + px, y + py), metal)
def pokervip(nv):
    b, l, s = EBANO[nv]; mb, ml, ms = AROS[nv]
    p, pl, ps = [('#5d6b58', '#6f7e69', '#475343'), ('#1f6a55', '#2e8369', '#154c3c'), ('#25508c', '#3868aa', '#1a3a68'), ('#74203a', '#92314e', '#521227'), ('#262c62', '#3c4486', '#191d45')][nv]
    v = [('#6d5a62', '#8c7680', '#4a3c43'), ('#8a2438', '#c24a5f', '#5a1423'), ('#2c4a80', '#5278b5', '#1b2f55'), ('#4a2360', '#8a52a5', '#2e133d'), ('#23607d', '#5fc0dd', '#143c50')][nv]
    w, h = 110, 83; base, d0 = nova(w, h); me = ml if nv else None
    for x in (25, 70): poltrona(d0, x, 0, *v, 'baixo', me)
    poltrona(d0, 0, 25, *v, 'direita', me); poltrona(d0, 95, 25, *v, 'esquerda', me)
    i, d = movel(w, h, lambda q: rr(q, 11, 11, 98, 54, 21, 1), 9, EBANO[nv])
    couro, cl = [('#5d5560', '#7a707e'), ('#4a2a22', '#6f4437'), ('#2f3244', '#4d526c'), ('#2a1d30', '#4d3a57'), ('#1a1f3a', '#354074')][nv]
    rr(d, 11, 11, 98, 53, 21, couro); rr(d, 12, 12, 97, 52, 20, None, cl); rr(d, 13, 13, 96, 51, 19, None, cl); rr(d, 14, 14, 95, 51, 18, couro)
    rr(d, 16, 16, 93, 49, 16, mb); d.line([32, 16, 77, 16], fill=ml); d.line([32, 49, 77, 49], fill=ms); rr(d, 17, 17, 92, 48, 15, K); rr(d, 18, 18, 91, 47, 14, p); d.line([32, 18, 77, 18], fill=ps)
    rr(d, 25, 23, 84, 42, 9, None, pl); rr(d, 26, 24, 83, 41, 8, None, ps)
    for x, y in ((23, 14), (43, 13), (66, 13), (86, 14), (13, 40), (96, 40), (24, 50), (45, 51), (64, 51), (85, 50)):  # porta-copos
        cx(d, x - 1, y - 1, 3, 3, ml if nv else '#8b9bb4'); d.point((x, y), K)
    for k, c in enumerate('rkrrk'): carta(d, 38 + k * 7, 26, CORES[c])
    fichas(d, 45, 38, CORES['r'], 2); fichas(d, 51, 39, CORES['k'], 3); fichas(d, 57, 38, CORES['y'], 3); fichas(d, 63, 39, CORES['p'], 1)
    for x, y in ((29, 19), (75, 19), (28, 39), (77, 39)): cx(d, x, y, 4, 5, '#fbf6e6'); cx(d, x + 3, y + 1, 4, 5, '#fbf6e6'); cx(d, x + 1, y + 1, 2, 3, CORES['b']); cx(d, x + 4, y + 2, 2, 3, CORES['r'])
    fichas(d, 21, 32, CORES['g'], 3); fichas(d, 84, 33, CORES['b'], 4); cx(d, 72, 28, 4, 4, '#ffffff'); cx(d, 73, 29, 2, 2, K)
    cx(d, 46, 18, 18, 4, K)
    for k, c in enumerate('rbygkp'): cx(d, 47 + k * 3 - (k > 4), 19, 2, 2, CORES[c])
    placa(d, nv, 55, 56); base.alpha_composite(i); d = ImageDraw.Draw(base)
    for x in (25, 47, 70): poltrona(d, x, 66, *v, 'cima', me)
    if nv == 0: cx(d, 82, 13, 6, 2, '#8b9bb4'); cx(d, 2, 34, 4, 2, '#c9b8a8')
    salvar(base, f'pokervip-{nv}')

# ---- Piso e parede ----
def tapete(nome, base, sombra, linha, joia, miolo):
    """Ladrilho de 32×32: treliça de losangos com uma flor no meio, em tom baixo pra não brigar com as mesas."""
    i, d = nova(32, 32); cx(d, 0, 0, 32, 32, base)
    for y in range(32):
        for x in range(32):
            m = abs((x + .5) % 32 - 16) + abs((y + .5) % 32 - 16)
            if (x + y) % 2 == 0 and m < 13: d.point((x, y), sombra)
            if 15 <= m < 17: d.point((x, y), linha)
            elif 12.5 <= m < 13.5: d.point((x, y), sombra)
    for X, Y in ((16, 16), (0, 0), (32, 0), (0, 32), (32, 32)):
        for dx, dy in ((0, -4), (0, 3), (-4, 0), (3, 0)): cx(d, X + dx - (dx == 0), Y + dy - (dy == 0), 2 if dx == 0 else 1, 2 if dy == 0 else 1, linha)
        cx(d, X - 3, Y - 1, 6, 2, joia); cx(d, X - 1, Y - 3, 2, 6, joia); cx(d, X - 1, Y - 1, 2, 2, miolo)
    salvar(i, nome)
def lambri(nome, papel, papel2, friso, frisol, madeira, ml, ms):
    i, d = nova(32, 16); cx(d, 0, 0, 32, 7, papel)
    for x in range(0, 32, 8): cx(d, x, 0, 4, 7, papel2)
    cx(d, 0, 6, 32, 2, friso); cx(d, 0, 6, 32, 1, frisol); cx(d, 0, 8, 32, 8, madeira)
    for x in (0, 16): cx(d, x + 2, 9, 12, 5, ms); cx(d, x + 3, 10, 10, 3, madeira); cx(d, x + 2, 13, 12, 1, ml); cx(d, x, 8, 1, 8, ms)
    cx(d, 0, 15, 32, 1, K); salvar(i, nome)
    i, d = nova(32, 16); cx(d, 0, 0, 32, 16, papel)
    for x in range(0, 32, 8): cx(d, x, 0, 4, 16, papel2)
    salvar(i, nome + '-alta')

# ---- Enfeites de parede e entrada ----
def enfeites():
    for nome, b, l, s in (('arandela', *AROS[3]), ('arandela-prata', *AROS[2])):
        i, d = nova(11, 15); d.ellipse([1, 0, 9, 8], fill='#fee76133'); cx(d, 3, 1, 5, 5, K); cx(d, 4, 2, 3, 3, '#fff3b0'); cx(d, 5, 1, 1, 2, '#ffffff'); cx(d, 2, 6, 7, 2, K); cx(d, 3, 6, 5, 1, l); cx(d, 4, 8, 3, 5, K); cx(d, 5, 8, 1, 4, b); d.point((5, 13), s); salvar(i, nome)
    i, d = nova(36, 15)  # quadro do páreo
    cx(d, 0, 0, 36, 15, K); cx(d, 1, 1, 34, 13, AROS[3][0]); cx(d, 1, 1, 34, 1, AROS[3][1]); cx(d, 3, 3, 30, 9, '#8fd0f0'); cx(d, 3, 7, 30, 5, '#5fae5a'); cx(d, 3, 9, 30, 1, '#b9774a')
    cavalo(d, 6, 4, '#4a2a1c', CORES['r']); cavalo(d, 19, 4, '#f4efe2', CORES['b']); salvar(i, 'quadro-pareo')
    i, d = nova(20, 15)  # relógio de parede
    d.ellipse([3, 0, 16, 13], fill=K); d.ellipse([4, 1, 15, 12], fill=AROS[3][0]); d.ellipse([6, 3, 13, 10], fill='#fbf6e6'); cx(d, 9, 4, 1, 3, K); cx(d, 9, 6, 3, 1, '#a22633'); salvar(i, 'relogio')
    i, d = nova(30, 15)  # retrato do magnata
    cx(d, 5, 0, 20, 15, K); cx(d, 6, 1, 18, 13, AROS[3][0]); cx(d, 6, 1, 18, 1, AROS[3][1]); cx(d, 8, 3, 14, 9, '#5a2a3a'); cx(d, 12, 4, 6, 5, '#e8b796'); cx(d, 11, 3, 8, 2, K); cx(d, 13, 2, 4, 2, K); cx(d, 13, 7, 4, 1, '#f4efe2'); cx(d, 10, 9, 10, 3, K); cx(d, 14, 9, 2, 3, '#f4efe2'); salvar(i, 'retrato')
    i, d = nova(30, 16)  # cortina de veludo
    cx(d, 0, 0, 30, 3, K); cx(d, 1, 0, 28, 2, AROS[3][0]); cx(d, 1, 0, 28, 1, AROS[3][1])
    for x in range(1, 29): cx(d, x, 3, 1, 12, ['#7d1c33', '#a3304a', '#c4475f', '#8c2239'][x % 4])
    cx(d, 9, 5, 12, 11, '#1a1230'); cx(d, 10, 6, 10, 9, '#2b2460')
    for x, y in ((12, 8), (17, 7), (15, 12), (18, 11)): d.point((x, y), '#fee761')
    d.line([8, 4, 8, 15], fill=K); d.line([21, 4, 21, 15], fill=K); cx(d, 1, 10, 7, 1, '#fee761'); cx(d, 22, 10, 7, 1, '#fee761'); salvar(i, 'cortina')
    i, d = nova(26, 16)  # coroa da casa
    cx(d, 0, 0, 26, 16, K); cx(d, 1, 1, 24, 14, '#2a1540'); cx(d, 1, 1, 24, 1, '#54447a')
    o, ol, os_ = AROS[3]
    for ly, linha in enumerate(('x.....xx.....x', 'xx...xxxx...xx', 'xxx.xxxxxx.xxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx')):
        for lx, ch in enumerate(linha):
            if ch == 'x': d.point((6 + lx, 4 + ly), ol if ly < 3 else o)
    cx(d, 6, 11, 14, 2, os_); cx(d, 6, 11, 14, 1, ol)
    for x, c in ((6, 'r'), (12, 'b'), (19, 'r')): cx(d, x, 2, 2 if x == 12 else 1, 2, CORES[c])
    for x in (9, 12, 15): cx(d, x, 8, 2, 1, CORES['r'])
    salvar(i, 'coroa')
    i, d = nova(34, 14)  # neon 777 do cassino de bairro
    cx(d, 0, 0, 34, 14, K); cx(d, 1, 1, 32, 12, '#2a1540'); d.rectangle([2, 2, 31, 11], outline='#ff7ac0')
    for x in (6, 14, 22): cx(d, x, 4, 6, 2, '#fee761'); cx(d, x + 4, 6, 2, 1, '#fee761'); cx(d, x + 3, 7, 2, 1, '#fee761'); cx(d, x + 2, 8, 2, 2, '#fee761')
    salvar(i, 'neon-777')
    i, d = nova(38, 14)  # cartazes
    for x, f, c in ((0, '#0f5c4a', 'y'), (13, '#a22633', 'w'), (26, '#124e89', 'o')): cx(d, x, 0, 11, 14, K); cx(d, x + 1, 1, 9, 12, f); cx(d, x + 2, 2, 7, 1, CORES['w']); cx(d, x + 3, 5, 5, 4, CORES[c]); cx(d, x + 2, 11, 7, 1, CORES['w'])
    salvar(i, 'cartazes')
    for nome, t, tl, ts, me in (('entrada-a1', '#1f5a45', '#2e8369', '#123c2d', AROS[2]), ('entrada-a2', '#a22633', '#c84a55', '#74182a', AROS[3]), ('entrada-vip', '#5b2070', '#8a45a5', '#3c114c', AROS[3])):
        i, d = nova(64, 32)  # passadeira de veludo com os postes e a corda
        cx(d, 10, 0, 44, 32, me[2]); cx(d, 11, 0, 42, 32, me[0]); cx(d, 13, 0, 38, 32, t); cx(d, 13, 0, 1, 32, tl); cx(d, 50, 0, 1, 32, ts)
        for y in range(2, 32, 8):
            for x in range(18, 48, 8): cx(d, x, y + (x // 8 % 2) * 4, 2, 2, tl)
        for x in (1, 57):
            cx(d, x, 27, 6, 4, K); cx(d, x + 1, 28, 4, 2, me[0]); cx(d, x + 1, 6, 4, 22, K); cx(d, x + 2, 7, 2, 21, me[0]); cx(d, x + 2, 7, 1, 21, me[1]); cx(d, x, 2, 6, 6, K); cx(d, x + 1, 3, 4, 4, me[0]); cx(d, x + 1, 3, 2, 2, me[1])
        salvar(i, nome)

if __name__ == '__main__':
    os.makedirs(SAI, exist_ok=True)
    for nv in range(5): mesadados(nv); cavalos(nv); bacara(nv); roletavip(nv); pokervip(nv)
    tapete('tapete-dourado', '#5c2b1f', '#552619', '#8a5426', '#b57a30', '#e0a848')
    tapete('tapete-vip', '#2b1640', '#261238', '#4d2c6b', '#7a4a9c', '#d9a83f')
    lambri('parede-vip', '#43205c', '#4b2666', '#e59a2a', '#fee761', '#2b1b3d', '#4a3463', '#1b0f2a')
    enfeites()
