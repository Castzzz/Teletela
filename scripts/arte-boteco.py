#!/usr/bin/env python3
"""Desenha a arte do boteco (térreo do cassino) e os bares dos andares em public/cassino/boteco/.
Feita pra Teletela, na perspectiva das mesas do salão: vista de cima inclinada, com a frente
do móvel aparecendo. Cada mesa sai em 5 materiais: 0 gasta, 1 bronze, 2 prata, 3 ouro, 4 diamante.
Uso: python3 scripts/arte-boteco.py   (precisa do Pillow)"""
import math, os, random
from PIL import Image, ImageDraw

SAI = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/cassino/boteco')
K = '#181425'
# aro: base, luz, sombra | pano: base, luz, sombra
AROS = [('#743f39', '#a8674a', '#452730'), ('#a8602f', '#e8a05c', '#63351c'), ('#8b9bb4', '#e6edf6', '#566379'),
        ('#e59a2a', '#fee761', '#9a5a1c'), ('#35b9d8', '#e4fdff', '#1a6f9c')]
# mesa é sempre de madeira: base, luz, sombra. O material (AROS) aparece só no metal: quina, caçapa, plaquinha
MADEIRAS = [('#6d4433', '#8d5f45', '#452730'), ('#8a5233', '#b8784c', '#54301f'), ('#7a4429', '#a8683e', '#4a2819'),
            ('#6b3524', '#96503a', '#3f1d16'), ('#553026', '#7d4a3a', '#321a17')]
PANOS = [('#4f7a52', '#5f8a5e', '#3b5f43'), ('#2f8a58', '#3fa368', '#226944'), ('#23805c', '#33986f', '#195f45'),
         ('#8e2f45', '#a83f56', '#6a2135'), ('#3a3f94', '#4d54b0', '#292c70')]

def nova(w, h):
    i = Image.new('RGBA', (w, h), (0, 0, 0, 0)); return i, ImageDraw.Draw(i)
def cx(d, x, y, w, h, c): d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
def salvar(i, n): i.save(os.path.join(SAI, n + '.png'), optimize=True)
def quinas(i, x, y, w, h):
    for px, py in ((x, y), (x + w - 1, y), (x, y + h - 1), (x + w - 1, y + h - 1)): i.putpixel((px, py), (0, 0, 0, 0))

def bola(d, x, y, c, listra=False):
    cx(d, x, y + 1, 4, 2, c); cx(d, x + 1, y, 2, 4, c)
    if listra: cx(d, x, y + 1, 4, 1, '#ffffff')
    d.point((x + 1, y), '#ffffff'); d.point((x + 2, y + 3), K)
def taco(d, x0, y0, x1, y1):
    d.line([x0, y0 + 1, x1, y1 + 1], fill='#00000055'); d.line([x0, y0, x1, y1], fill='#e8b796')
    mx, my = x0 + (x1 - x0) * .34, y0 + (y1 - y0) * .34
    d.line([x0, y0, mx, my], fill='#743f39'); d.point((x1, y1), '#0099db')

CORES = ['#fee761', '#0099db', '#e43b44', '#b55088', '#f77622', '#3e8948', '#a22633', K, '#feae34', '#2ce8f5']
def sinuca(nv, em_pe):
    w, h, tampo = (62, 104, 88) if em_pe else (110, 62, 46)
    i, d = nova(w, h); b, l, s = MADEIRAS[nv]; mb, ml, ms = AROS[nv]; p, pl, ps = PANOS[nv]
    # pés e saia
    for x in (6, w - 14):
        cx(d, x, tampo + 4, 8, h - tampo - 5, K); cx(d, x + 1, tampo + 4, 6, h - tampo - 6, s); cx(d, x + 1, tampo + 4, 2, h - tampo - 6, b)
    cx(d, 2, tampo - 2, w - 4, 11, K); cx(d, 3, tampo - 2, w - 6, 10, s); cx(d, 3, tampo, w - 6, 3, b)
    for x in range(8, w - 8, 9): cx(d, x, tampo + 5, 5, 1, b)
    # tampo
    cx(d, 0, 0, w, tampo, K); cx(d, 1, 1, w - 2, tampo - 2, b); cx(d, 1, 1, w - 2, 1, l); cx(d, 1, 1, 1, tampo - 2, l)
    cx(d, 1, tampo - 2, w - 2, 1, s)
    cx(d, 6, 6, w - 12, tampo - 12, K); cx(d, 7, 7, w - 14, tampo - 14, p)
    cx(d, 7, 7, w - 14, 2, ps); cx(d, 7, 7, 2, tampo - 14, ps); cx(d, 9, tampo - 9, w - 18, 1, pl); cx(d, w - 9, 9, 1, tampo - 17, pl)
    for k in range(1, 8):  # marcas do aro
        if em_pe: y = 6 + (tampo - 12) * k // 8; d.point((3, y), ml); d.point((w - 4, y), ml)
        else: x = 6 + (w - 12) * k // 8; d.point((x, 3), ml); d.point((x, tampo - 4), ml)
    if nv:  # cantoneira de metal
        for x, y in ((1, 1), (w - 9, 1), (1, tampo - 9), (w - 9, tampo - 9)): cx(d, x, y, 8, 8, mb); cx(d, x, y, 8, 1, ml); cx(d, x, y + 7, 8, 1, ms)
        for x in (6, w - 14): cx(d, x + 1, h - 4, 6, 3, mb); cx(d, x + 1, h - 4, 6, 1, ml)
    cacapas = [(6, 6), (w - 7, 6), (6, tampo - 7), (w - 7, tampo - 7)] + ([(5, tampo // 2), (w - 6, tampo // 2)] if em_pe else [(w // 2, 5), (w // 2, tampo - 6)])
    for x, y in cacapas:
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=ml if nv else s); d.ellipse([x - 3, y - 3, x + 3, y + 3], fill='#0b0910')
    # jogo
    n = 0
    for f in range(4):
        for j in range(f + 1):
            if em_pe: x, y = w // 2 - 2 + j * 5 - f * 5 // 2, 30 - f * 5
            else: x, y = 70 + f * 5, tampo // 2 - 2 + j * 5 - f * 5 // 2
            bola(d, x, y, CORES[n], n > 6); n += 1
    if em_pe: bola(d, w // 2 - 6, 60, '#ffffff'); taco(d, 44, 82, 27, 65); bola(d, 14, 50, '#f77622')
    else: bola(d, 34, tampo // 2 + 2, '#ffffff'); taco(d, 11, tampo - 11, 32, tampo // 2 + 5); bola(d, 46, 11, '#f77622')
    if nv == 0:  # rasgo com fita, lasca no aro e tijolo calçando o pé
        a, t = (16, 68) if em_pe else (48, 32)
        cx(d, a, t, 8, 3, '#8b9bb4'); cx(d, a + 1, t, 6, 1, '#c0cbdc'); cx(d, w - 22, 1, 6, 2, s); cx(d, 20, tampo - 3, 5, 2, s)
        cx(d, w - 16, h - 4, 11, 4, K); cx(d, w - 15, h - 3, 9, 2, '#b34a3c')
    if nv >= 3:
        cx(d, w // 2 - 6, tampo + 1, 12, 5, K); cx(d, w // 2 - 5, tampo + 2, 10, 3, ml)
    quinas(i, 0, 0, w, tampo); salvar(i, f"sinuca-{'pe-' if em_pe else ''}{nv}")

def cadeira(d, x, y, cor, luz, sombra, lado):
    """Cadeira de plástico 13×15; lado = pra onde ela olha."""
    cx(d, x, y, 13, 14, K); cx(d, x + 1, y + 1, 11, 12, cor)
    if lado == 'baixo': cx(d, x + 1, y + 1, 11, 5, sombra); [cx(d, x + 2 + k * 3, y + 2, 2, 3, luz) for k in range(3)]
    elif lado == 'cima': cx(d, x + 1, y + 8, 11, 5, sombra); [cx(d, x + 2 + k * 3, y + 9, 2, 3, luz) for k in range(3)]
    elif lado == 'direita': cx(d, x + 1, y + 1, 4, 12, sombra); [cx(d, x + 2, y + 2 + k * 4, 2, 2, luz) for k in range(3)]
    else: cx(d, x + 8, y + 1, 4, 12, sombra); [cx(d, x + 9, y + 2 + k * 4, 2, 2, luz) for k in range(3)]
def banco(d, x, y, b, l, s):
    d.ellipse([x, y, x + 11, y + 9], fill=K); d.ellipse([x + 1, y + 1, x + 10, y + 8], fill=b); d.ellipse([x + 2, y + 1, x + 8, y + 4], fill=l)
    cx(d, x + 2, y + 9, 2, 4, K); cx(d, x + 8, y + 9, 2, 4, K)

def truco(nv):
    i, d = nova(64, 62); b, l, s = MADEIRAS[nv]
    c = [('#e8b53a', '#fbdc74', '#b07f22'), ('#f2c230', '#ffe985', '#bd8a1d'), ('#d8dfe9', '#ffffff', '#95a3b8'), ('#a22633', '#e0566a', '#6f1826'), ('#4a3f9e', '#8d83e0', '#2f2870')][nv]
    cadeira(d, 25, 1, *c, 'baixo'); cadeira(d, 1, 23, *c, 'direita'); cadeira(d, 50, 23, *c, 'esquerda'); cadeira(d, 25, 47, *c, 'cima')
    for x in (15, 46): cx(d, x, 40, 3, 11, K)
    cx(d, 12, 13, 40, 32, K); cx(d, 13, 40, 38, 4, s); cx(d, 13, 14, 38, 26, b); cx(d, 13, 14, 38, 1, l); cx(d, 13, 14, 1, 26, l)
    metal(d, nv, 13, 14, 38, 26)
    m = ('#f2d27a', '#d9b65a') if nv == 0 else ('#ffe27a', '#e9c555') if nv == 1 else (PANOS[nv][0], PANOS[nv][2])
    cx(d, 16, 17, 32, 20, m[0]); cx(d, 16, 17, 32, 1, m[1]); quinas(i, 12, 13, 40, 32)
    def carta(x, y, naipe, deitada=False):
        w, h = (7, 5) if deitada else (5, 7)
        cx(d, x, y, w, h, '#fff'); cx(d, x, y + h - 1, w, 1, '#8b9bb4'); cx(d, x + w // 2, y + h // 2 - 1, 1, 2, naipe)
    def verso(x, y): cx(d, x, y, 5, 7, '#fff'); cx(d, x + 1, y + 1, 3, 5, '#124e89')
    carta(27, 23, '#e43b44'); carta(33, 25, K); carta(29, 29, '#e43b44', True)
    verso(18, 19); verso(41, 28); cx(d, 41, 20, 4, 2, '#63c74d'); cx(d, 20, 32, 2, 2, '#e43b44'); cx(d, 23, 33, 2, 2, '#e43b44')
    cx(d, 43, 19, 3, 5, '#7a4a1e'); cx(d, 44, 17, 1, 2, '#7a4a1e'); cx(d, 43, 21, 3, 2, '#fff')  # garrafa
    if nv == 0: d.ellipse([19, 27, 25, 31], outline='#b8944a'); cx(d, 46, 50, 5, 2, '#c0cbdc'); d.line([48, 14, 51, 18], fill=s)
    salvar(i, f'truco-{nv}')

def domino(nv):
    i, d = nova(62, 60); b, l, s = MADEIRAS[nv]; bc = ('#8a5a3c', '#b07a50', '#5a3626') if nv == 0 else (b, l, s)
    banco(d, 25, 1, *bc); banco(d, 1, 22, *bc); banco(d, 49, 22, *bc); banco(d, 25, 46, *bc)
    for x in (14, 45): cx(d, x, 38, 3, 12, K)
    cx(d, 11, 11, 40, 32, K); cx(d, 12, 37, 38, 5, s); cx(d, 12, 12, 38, 25, b); cx(d, 12, 12, 38, 1, l); cx(d, 12, 12, 1, 25, l); quinas(i, 11, 11, 40, 32)
    metal(d, nv, 12, 12, 38, 25)
    if nv:
        for x, y in ((25, 1), (1, 22), (49, 22), (25, 46)): d.arc([x + 1, y + 1, x + 10, y + 8], 20, 160, fill=AROS[nv][0])
    tampo, veio = [('#a8764c', '#8f6240'), ('#c08552', '#a56f42'), ('#b57a4a', '#9a643a'), ('#a86a44', '#8c5535'), ('#94603f', '#7a4c31')][nv]
    cx(d, 15, 15, 32, 19, tampo)
    for y in (19, 24, 29): cx(d, 15, y, 32, 1, veio)
    def pedra(x, y, em_pe=False):
        w, h = (5, 9) if em_pe else (9, 5)
        cx(d, x, y, w, h, '#fbf6e6'); cx(d, x, y + h - 1, w, 1, '#a89f8c')
        if em_pe: cx(d, x, y + 4, w, 1, '#a89f8c'); d.point((x + 1, y + 1), K); d.point((x + 3, y + 2), K); d.point((x + 2, y + 6), K)
        else: cx(d, x + 4, y, 1, h, '#a89f8c'); d.point((x + 1, y + 1), K); d.point((x + 2, y + 2), K); d.point((x + 6, y + 1), K); d.point((x + 7, y + 2), K)
    pedra(17, 25); pedra(27, 25); pedra(37, 21, True); pedra(27, 17); pedra(17, 17)
    if nv == 0: cx(d, 40, 12, 5, 2, s); cx(d, 13, 48, 5, 3, '#c9b48a')
    salvar(i, f'domino-{nv}')

def metal(d, nv, x, y, w, h):
    """Cantoneiras do material nas quatro quinas de uma mesa pequena."""
    if not nv: return
    b, l, s = AROS[nv]
    for px, py in ((x, y), (x + w - 4, y), (x, y + h - 4), (x + w - 4, y + h - 4)): cx(d, px, py, 4, 4, b); cx(d, px, py, 4, 1, l); cx(d, px, py + 3, 4, 1, s)

def garrafa(d, x, y, c, r='#fff'): cx(d, x + 1, y, 1, 2, c); cx(d, x, y + 2, 3, 6, c); cx(d, x, y + 4, 3, 2, r)
def balcao():
    i, d = nova(144, 44)
    cx(d, 0, 0, 66, 44, K); cx(d, 1, 1, 34, 42, '#8b1e2d'); cx(d, 1, 1, 34, 1, '#d8485a')  # geladeira vermelha
    cx(d, 4, 4, 28, 30, K); cx(d, 5, 5, 26, 28, '#1b3f5c')
    for y in (13, 23, 32): cx(d, 5, y, 26, 1, '#8b9bb4')
    for f, y in enumerate((5, 15, 24)):
        for k in range(6): garrafa(d, 6 + k * 4, y, ['#7a4a1e', '#3e8948', '#7a4a1e'][f], ['#fee761', '#fff', '#e43b44'][f])
    d.line([8, 30, 24, 7], fill='#ffffff44'); cx(d, 32, 14, 1, 10, '#e6edf6'); cx(d, 8, 37, 20, 3, '#fee761')
    cx(d, 36, 1, 29, 42, '#6b4a30'); cx(d, 36, 1, 29, 1, '#a8764c')  # prateleira
    for y in (13, 25): cx(d, 37, y, 27, 2, '#a8764c')
    for k in range(6): garrafa(d, 39 + k * 4, 5, ['#fbdc74', '#e8b796', '#c0cbdc'][k % 3], '#fff'); garrafa(d, 39 + k * 4, 17, ['#a22633', '#7a4a1e', '#3e8948'][k % 3], '#fbdc74')
    cx(d, 38, 29, 25, 12, '#54361f'); cx(d, 50, 29, 1, 12, K); cx(d, 48, 34, 1, 2, '#fee761'); cx(d, 52, 34, 1, 2, '#fee761')
    cx(d, 66, 17, 78, 27, K); cx(d, 66, 18, 77, 7, '#b9764a'); cx(d, 66, 18, 77, 1, '#e8b796'); cx(d, 66, 24, 77, 1, '#743f39')  # balcão
    for x in range(66, 143, 8):
        for y in (26, 34): cx(d, x, y, min(7, 143 - x), 7, '#e6edf6' if (x // 8 + y // 8) % 2 else '#3f7fb0'); cx(d, x, y, min(7, 143 - x), 1, '#ffffff66')
    cx(d, 134, 9, 8, 11, K); cx(d, 135, 11, 6, 8, '#bfe3c4'); cx(d, 135, 9, 6, 2, '#e43b44')  # pote de ovo colorido
    for x, y, c in ((135, 16, '#f6757a'), (138, 14, '#fff'), (138, 17, '#fee761'), (136, 13, '#fff')): cx(d, x, y, 2, 2, c)
    cx(d, 70, 14, 5, 7, '#feae34'); cx(d, 70, 13, 5, 2, '#fff'); cx(d, 75, 16, 1, 3, '#fff'); cx(d, 80, 17, 6, 4, '#c0cbdc'); cx(d, 81, 16, 4, 1, '#fff')
    salvar(i, 'balcao')

def bar_andar(nome, movel, luzm, fundo, tampo, luzt, frente, friso, garrafas, painel):
    """O bar dos andares de cima, no mesmo tamanho do balcão do boteco (o barman anda no mesmo lugar)."""
    i, d = nova(144, 44)
    cx(d, 0, 0, 66, 44, K); cx(d, 1, 1, 64, 42, movel); cx(d, 1, 1, 64, 1, luzm); cx(d, 1, 2, 64, 1, friso)
    cx(d, 4, 5, 58, 25, K); cx(d, 5, 6, 56, 23, fundo)
    for y in (16, 28): cx(d, 5, y, 56, 1, friso); cx(d, 5, y + 1, 56, 1, movel)
    for f, y in enumerate((8, 20)):
        for k in range(11): garrafa(d, 7 + k * 5, y, garrafas[(k + f * 2) % len(garrafas)], '#fff' if (k + f) % 3 else friso)
    for x in range(5, 61, 14): cx(d, x, 6, 9, 1, luzm)
    for x in (4, 24, 44): cx(d, x, 33, 17, 8, K); cx(d, x + 1, 34, 15, 6, painel); cx(d, x + 7, 36, 3, 1, friso)
    cx(d, 66, 17, 78, 27, K); cx(d, 66, 18, 77, 6, tampo); cx(d, 66, 18, 77, 1, luzt); cx(d, 66, 24, 77, 1, friso)
    cx(d, 66, 25, 77, 17, frente)
    for x in range(68, 140, 15): cx(d, x, 28, 13, 11, K); cx(d, x + 1, 29, 11, 9, painel); cx(d, x + 1, 29, 11, 1, luzm); d.point((x + 6, 33), friso)
    cx(d, 66, 41, 77, 1, friso)
    for x, c in ((72, '#e43b44'), (80, '#2ce8f5'), (130, '#fee761')): d.line([x, 12, x + 2, 15], fill=c); d.line([x + 4, 12, x + 2, 15], fill=c); cx(d, x + 2, 15, 1, 4, '#e6edf6'); cx(d, x + 1, 19, 3, 1, '#e6edf6')
    cx(d, 118, 14, 6, 6, '#8b9bb4'); cx(d, 118, 14, 6, 1, '#fff'); cx(d, 120, 12, 2, 2, '#e6edf6')  # coqueteleira
    salvar(i, nome)

def engradado():
    i, d = nova(38, 40)
    for y, c, l in ((19, '#a22633', '#e0566a'), (3, '#c98a1e', '#fee761')):
        cx(d, 2, y, 34, 20, K); cx(d, 3, y + 1, 32, 5, '#2a1f2d')
        for k in range(6): d.ellipse([4 + k * 5, y + 1, 7 + k * 5, y + 4], fill='#7a4a1e'); d.point((5 + k * 5, y + 2), '#fee761')
        cx(d, 3, y + 6, 32, 13, c); cx(d, 3, y + 6, 32, 1, l); cx(d, 13, y + 9, 12, 4, K); cx(d, 5, y + 15, 28, 1, l)
    salvar(i, 'engradado')

def cacos(nome, lado, n, cores, rejunte, seme):
    """Piso de caquinho: Voronoi que emenda nos quatro lados."""
    r = random.Random(seme); pts = []
    while len(pts) < n:
        p = (r.uniform(0, lado), r.uniform(0, lado))
        if all(math.hypot(min(abs(p[0] - q[0]), lado - abs(p[0] - q[0])), min(abs(p[1] - q[1]), lado - abs(p[1] - q[1]))) > lado / math.sqrt(n) * .68 for q in pts): pts.append(p)
    cor = [r.choices(range(len(cores)), [9, 8, 2, 2])[0] for _ in pts]
    i, _ = nova(lado, lado)
    for y in range(lado):
        for x in range(lado):
            ds = sorted((math.hypot(min(abs(x - q[0]), lado - abs(x - q[0])), min(abs(y - q[1]), lado - abs(y - q[1]))), k) for k, q in enumerate(pts))
            i.putpixel((x, y), tuple(int((rejunte if ds[1][0] - ds[0][0] < 1.15 else cores[cor[ds[0][1]]])[a:a + 2], 16) for a in (1, 3, 5)) + (255,))
    salvar(i, nome)

def parede():
    i, d = nova(64, 16); cx(d, 0, 0, 64, 6, '#7fa38c'); cx(d, 0, 5, 64, 1, '#4c6b5b')
    for x in range(0, 64, 8):
        cx(d, x, 6, 8, 9, '#dfe7ee'); cx(d, x, 6, 1, 9, '#a9b7c6'); cx(d, x, 14, 8, 1, '#a9b7c6')
        cx(d, x + 3, 9, 3, 3, '#3f7fb0'); d.point((x + 4, 8), '#3f7fb0'); d.point((x + 4, 12), '#3f7fb0'); d.point((x + 4, 10), '#dfe7ee')
    cx(d, 0, 15, 64, 1, K); salvar(i, 'parede')
    i, d = nova(64, 16); cx(d, 0, 0, 64, 16, '#7fa38c')
    for x, y in ((9, 4), (30, 11), (51, 6)): cx(d, x, y, 5, 1, '#749681')
    salvar(i, 'parede-alta')

def porta():
    i, d = nova(64, 32)  # calçada portuguesa vista pela porta de enrolar
    for y in range(32):
        for x in range(64):
            onda = math.sin((x + 4) / 64 * math.pi * 4) * 4
            i.putpixel((x, y), (43, 40, 54, 255) if ((y + onda) // 6) % 2 else (214, 208, 196, 255))
    for y in range(1, 32, 3):
        for x in range((y // 3) % 2 * 2, 64, 4): r, g, b, _ = i.getpixel((x, y)); i.putpixel((x, y), (int(r * .82), int(g * .82), int(b * .82), 255))
    for x in (0, 58): cx(d, x, 0, 6, 32, K); cx(d, x + 1, 0, 4, 32, '#8b9bb4'); cx(d, x + 1, 0, 1, 32, '#e6edf6'); [cx(d, x + 1, y, 4, 1, '#566379') for y in range(3, 32, 6)]
    cx(d, 14, 3, 36, 9, K); cx(d, 15, 4, 34, 7, '#a22633'); cx(d, 16, 5, 32, 1, '#d8485a')
    salvar(i, 'porta')

FONTE = {'B': ('110', '101', '110', '101', '110'), 'O': ('111', '101', '101', '101', '111'), 'T': ('111', '010', '010', '010', '010'), 'E': ('111', '100', '110', '100', '111'), 'C': ('111', '100', '100', '100', '111')}
def enfeites():
    i, d = nova(16, 16)  # balde da goteira
    d.ellipse([1, 12, 14, 15], fill='#3b6f9455'); cx(d, 3, 5, 10, 9, K); cx(d, 4, 6, 8, 7, '#8b9bb4'); cx(d, 4, 6, 2, 7, '#e6edf6'); cx(d, 4, 5, 8, 2, '#3f9fd0'); salvar(i, 'balde')
    i, d = nova(40, 16)  # reboco caído: tijolo à mostra
    for x, y, w, h in ((3, 1, 30, 12), (0, 3, 38, 7), (8, 0, 18, 15)): cx(d, x, y, w, h, '#5a3a30')
    for y in range(0, 15, 4):
        for x in range((y // 4 % 2) * 4, 38, 9):
            for px in range(x, min(x + 8, 40)):
                for py in range(y, min(y + 3, 15)):
                    if i.getpixel((px, py))[3]: i.putpixel((px, py), (179, 84, 62, 255) if py > y else (208, 110, 82, 255))
    d.line([33, 12, 38, 15], fill='#4c6b5b'); salvar(i, 'reboco')
    i, d = nova(34, 24)  # buraco no piso
    for x, y, w, h in ((4, 2, 24, 18), (0, 7, 33, 10), (9, 0, 13, 23)): cx(d, x, y, w, h, '#4d423f')
    for x, y, w, h in ((7, 5, 17, 13), (4, 9, 25, 6)): cx(d, x, y, w, h, '#6b5d55')
    for x, y, c in ((5, 16, '#a5402f'), (24, 5, '#c99a3a'), (17, 18, '#a5402f'), (13, 7, '#8a7b70'), (20, 12, '#8a7b70')): cx(d, x, y, 4, 2, c)
    salvar(i, 'buraco')
    i, d = nova(30, 24)  # sacos de lixo
    for x, y, r in ((0, 5, 17), (12, 8, 15)): d.ellipse([x, y, x + r, y + r], fill=K); d.ellipse([x + 1, y + 1, x + r - 1, y + r - 1], fill='#33303f'); d.arc([x + 3, y + 3, x + r - 5, y + r - 4], 180, 260, fill='#7a7690'); cx(d, x + r // 2 - 1, y - 3, 4, 5, K); cx(d, x + r // 2, y - 2, 2, 3, '#33303f')
    salvar(i, 'lixo')
    i, d = nova(20, 22)  # samambaia
    cx(d, 9, 0, 1, 6, '#c0cbdc'); cx(d, 5, 5, 10, 6, K); cx(d, 6, 6, 8, 4, '#b86f50')
    for x, y, h in ((1, 8, 9), (3, 6, 13), (6, 9, 12), (9, 8, 13), (12, 9, 11), (15, 6, 13), (18, 8, 8)): cx(d, x, y, 2, h, '#3e8948'); cx(d, x, y, 1, h - 3, '#63c74d')
    salvar(i, 'samambaia')
    i, d = nova(44, 15)  # retrato do time, calendário e imagem
    cx(d, 0, 1, 20, 13, K); cx(d, 1, 2, 18, 11, '#feae34'); cx(d, 2, 3, 16, 9, '#5fae5a'); cx(d, 2, 3, 16, 3, '#8fd0f0')
    for k in range(5): cx(d, 3 + k * 3, 5, 2, 2, '#e8b796'); cx(d, 3 + k * 3, 7, 2, 3, '#e43b44' if k % 2 else '#fff')
    cx(d, 23, 0, 9, 14, K); cx(d, 24, 1, 7, 5, '#e43b44'); cx(d, 24, 6, 7, 7, '#fff'); [d.point((25 + k % 3 * 2, 7 + k // 3 * 2), '#566379') for k in range(9)]
    cx(d, 35, 2, 9, 11, K); cx(d, 36, 3, 7, 9, '#fee761'); cx(d, 37, 4, 5, 7, '#124e89'); cx(d, 39, 5, 1, 5, '#fff'); salvar(i, 'quadros')
    i, d = nova(30, 20)  # TV com o jogo
    cx(d, 0, 0, 30, 19, K); cx(d, 2, 2, 26, 14, '#3e8948'); cx(d, 2, 2, 26, 3, '#63c74d'); cx(d, 14, 5, 1, 11, '#d8f0d0'); d.ellipse([11, 7, 18, 13], outline='#d8f0d0')
    for x, y, c in ((6, 8, '#e43b44'), (10, 12, '#e43b44'), (20, 7, '#fff'), (23, 12, '#fff')): cx(d, x, y, 2, 3, c)
    cx(d, 3, 2, 9, 3, K); cx(d, 4, 3, 7, 1, '#fee761'); cx(d, 25, 17, 2, 1, '#e43b44'); salvar(i, 'tv')
    i, d = nova(38, 14)  # neon
    cx(d, 0, 0, 38, 14, K); cx(d, 1, 1, 36, 12, '#2a1540'); d.rectangle([2, 2, 35, 11], outline='#2ce8f5')
    x = 5
    for letra in 'BOTECO':
        for ly, linha in enumerate(FONTE[letra]):
            for lx, b in enumerate(linha):
                if b == '1': d.point((x + lx, 4 + ly), '#ff7ac0')
        x += 5
    salvar(i, 'neon')
    i, d = nova(64, 12)  # varal de luzes (emenda na largura)
    ant = None
    for x in range(65):
        y = 1 + round(4 * math.sin(math.pi * ((x % 32) / 32)))
        if ant: d.line([ant, (x, y)], fill='#33303f')
        ant = (x, y)
    for k, x in enumerate((4, 12, 20, 28, 36, 44, 52, 60)):
        y = 2 + round(4 * math.sin(math.pi * ((x % 32) / 32))); c = ['#fee761', '#f6757a', '#63c74d', '#2ce8f5'][k % 4]; cx(d, x - 1, y, 3, 4, c); d.point((x - 1, y), '#fff')
    salvar(i, 'varal')
    for nv in range(1, 5):  # medalha do material da mesa
        i, d = nova(11, 14); b, l, s = AROS[nv]; cx(d, 2, 0, 3, 5, '#e43b44'); cx(d, 6, 0, 3, 5, '#0099db')
        d.ellipse([0, 3, 10, 13], fill=K); d.ellipse([1, 4, 9, 12], fill=b); d.ellipse([2, 5, 7, 9], fill=l); d.ellipse([3, 6, 7, 10], fill=b); cx(d, 5, 6, 1, 4, s); salvar(i, f'medalha-{nv}')

if __name__ == '__main__':
    os.makedirs(SAI, exist_ok=True)
    for nv in range(5): sinuca(nv, False); sinuca(nv, True); truco(nv); domino(nv)
    balcao(); engradado()
    B = ['#3e8948', '#7a4a1e', '#a22633', '#c0cbdc', '#feae34', '#124e89']
    bar_andar('bar-a1', '#6d1f30', '#c84a5c', '#2a1540', '#8b9bb4', '#e6edf6', '#8b2438', '#f6757a', B, '#54162a')
    bar_andar('bar-a2', '#6b3f28', '#a8683e', '#3a2418', '#2f6a52', '#69b08e', '#5a3320', '#e0a03a', B, '#48281a')
    bar_andar('bar-vip', '#2b2340', '#5d5186', '#171027', '#231d33', '#8d83e0', '#2b2340', '#fee761', B, '#3a2f58')
    parede(); porta(); enfeites()
    cacos('piso', 128, 236, ['#86382d', '#763027', '#94682f', '#352c33'], '#5e4238', 7)
