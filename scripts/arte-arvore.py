#!/usr/bin/env python3
"""Ícones 24×24 da Árvore das estrelas e dos cartões de Salão e bar, mais o fundo da árvore.
Desenho nosso, na paleta Endesga 32 das artes do jogo. Uso: python3 scripts/arte-arvore.py [folha.png]"""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public' / 'cassino' / 'arvore'
OUT.mkdir(parents=True, exist_ok=True)
C = dict(k='#120e16', w='#ffffff', c0='#c0cbdc', c1='#8b9bb4', c2='#5a6988', c3='#3a4466', c4='#262b44',
         o0='#fee761', o1='#feae34', o2='#f77622', o3='#be4a2f', m0='#e8b796', m1='#b86f50', m2='#733e39', m3='#3e2731',
         r0='#f6757a', r1='#e43b44', r2='#a22633', g0='#a7f070', g1='#63c74d', g2='#3e8948', g3='#265c42',
         a0='#2ce8f5', a1='#0099db', a2='#124e89', p0='#d28fe8', p1='#b55088', p2='#68386c', b='#ead4aa', b1='#d9b36c')
ICONES = {}


def icone(f):
    im = Image.new('RGBA', (24, 24))
    f(ImageDraw.Draw(im))
    px, fora = im.load(), []
    for y in range(24):
        for x in range(24):
            if px[x, y][3] == 0 and any(0 <= x + i < 24 and 0 <= y + j < 24 and px[x + i, y + j][3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                fora.append((x, y))
    for p in fora:
        px[p] = (0x12, 0x0e, 0x16, 255)
    ICONES[f.__name__] = im
    return f


R = lambda d, x0, y0, x1, y1, c: d.rectangle((x0, y0, x1, y1), fill=C[c])
E = lambda d, x0, y0, x1, y1, c: d.ellipse((x0, y0, x1, y1), fill=C[c])
P = lambda d, pts, c: d.polygon(pts, fill=C[c])
L = lambda d, pts, c, w=1: d.line(pts, fill=C[c], width=w)


def moeda(d, x, y, s=6):
    E(d, x, y, x + s, y + s, 'o2'); E(d, x, y, x + s - 1, y + s - 1, 'o1'); R(d, x + 2, y + 1, x + 3, y + s - 2, 'o0')


def estrela(d, cx, cy, r, c, c2):
    pts = [(cx + math.sin(i * math.pi / 5) * (r if i % 2 == 0 else r * .45), cy - math.cos(i * math.pi / 5) * (r if i % 2 == 0 else r * .45)) for i in range(10)]
    P(d, pts, c)
    P(d, [(cx, cy), pts[3], pts[4], pts[5], pts[6]], c2)


def seta(d, x, y, c='g1'):
    P(d, [(x, y + 3), (x + 3, y), (x + 6, y + 3)], c); R(d, x + 2, y + 3, x + 4, y + 7, c)


def engr(d, cx, cy, r, c, c2):
    for i in range(8):
        a = i * math.pi / 4
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        R(d, round(x) - 1, round(y) - 1, round(x) + 1, round(y) + 1, c2)
    E(d, cx - r, cy - r, cx + r, cy + r, c); E(d, cx - r + 2, cy - r + 2, cx + r - 1, cy + r - 1, c2)
    E(d, cx - r + 2, cy - r + 2, cx + r - 2, cy + r - 2, c); E(d, cx - 2, cy - 2, cx + 2, cy + 2, 'k')


# ---- Cassino ----
@icone
def alavanca(d):
    R(d, 4, 17, 19, 21, 'c2'); R(d, 4, 17, 19, 18, 'c1'); R(d, 8, 14, 13, 17, 'c3')
    L(d, [(11, 15), (16, 7)], 'c0', 3); E(d, 13, 1, 20, 8, 'r1'); E(d, 14, 2, 17, 5, 'r0'); L(d, [(15, 8), (18, 8)], 'r2')
@icone
def mesas(d):
    E(d, 2, 7, 21, 18, 'm2'); E(d, 2, 5, 21, 16, 'm1'); E(d, 4, 6, 19, 14, 'g2'); E(d, 5, 6, 18, 12, 'g1')
    R(d, 7, 8, 9, 11, 'w'); R(d, 8, 9, 8, 10, 'r1'); R(d, 11, 7, 13, 10, 'w'); R(d, 12, 8, 12, 9, 'k'); moeda(d, 14, 9, 4)
    R(d, 5, 17, 6, 21, 'm2'); R(d, 17, 17, 18, 21, 'm2')
@icone
def baleia(d):
    E(d, 2, 8, 17, 20, 'a1'); R(d, 2, 14, 16, 15, 'a1'); E(d, 4, 15, 14, 20, 'c0'); L(d, [(15, 14), (19, 9)], 'a1', 3)
    P(d, [(16, 6), (20, 9), (22, 4), (21, 10), (17, 11)], 'a1'); R(d, 6, 12, 7, 13, 'k'); R(d, 4, 10, 8, 10, 'a0')
    R(d, 5, 3, 10, 6, 'k'); R(d, 5, 5, 10, 5, 'r1'); R(d, 3, 7, 12, 7, 'k')
@icone
def socio(d):
    P(d, [(2, 9), (11, 2), (12, 2), (21, 9)], 'c0'); R(d, 2, 9, 21, 10, 'c1'); E(d, 10, 5, 13, 8, 'o1')
    for x in (4, 9, 13, 18): R(d, x, 11, x + 1, 17, 'c0'); R(d, x + 1, 11, x + 1, 17, 'c1')
    R(d, 6, 11, 8, 17, 'c4'); R(d, 11, 11, 12, 17, 'c4'); R(d, 15, 11, 17, 17, 'c4'); R(d, 2, 18, 21, 19, 'c1'); R(d, 1, 20, 22, 21, 'c2')
@icone
def heranca(d):
    R(d, 5, 3, 18, 19, 'b'); R(d, 3, 2, 19, 5, 'b1'); R(d, 4, 3, 18, 3, 'b'); R(d, 4, 18, 20, 21, 'b1'); R(d, 5, 19, 19, 19, 'b')
    for y, x in ((8, 15), (10, 13), (12, 15)): R(d, 7, y, x, y, 'm1')
    E(d, 12, 12, 18, 18, 'r1'); E(d, 13, 13, 16, 16, 'r0'); R(d, 13, 18, 14, 21, 'r2'); R(d, 16, 18, 17, 21, 'r2')
@icone
def cofre(d):
    R(d, 3, 3, 20, 19, 'c2'); R(d, 3, 3, 20, 4, 'c0'); R(d, 5, 6, 18, 17, 'c3'); R(d, 6, 7, 17, 16, 'c1'); R(d, 6, 7, 17, 7, 'c0')
    E(d, 8, 8, 15, 15, 'o2'); E(d, 9, 9, 14, 14, 'o0'); R(d, 11, 7, 12, 16, 'o1'); R(d, 7, 11, 16, 12, 'o1'); R(d, 11, 11, 12, 12, 'k')
    R(d, 5, 20, 7, 21, 'c3'); R(d, 16, 20, 18, 21, 'c3')
@icone
def copa_mao(d):
    P(d, [(4, 9), (3, 2), (8, 6), (12, 1), (16, 6), (21, 2), (20, 9)], 'o1'); R(d, 4, 8, 20, 10, 'o2'); R(d, 5, 7, 19, 7, 'o0')
    for x in (7, 12, 17): R(d, x, 9, x, 9, 'r1')
    R(d, 11, 12, 13, 18, 'c0'); R(d, 13, 12, 13, 18, 'c1'); R(d, 6, 18, 18, 21, 'c2'); R(d, 6, 18, 18, 18, 'c1'); E(d, 9, 10, 15, 15, 'r1'); R(d, 10, 11, 12, 12, 'r0')
@icone
def copa_casa(d):
    P(d, [(1, 10), (11, 1), (12, 1), (22, 10)], 'r1'); P(d, [(5, 9), (11, 3), (12, 3), (12, 9)], 'r0'); R(d, 4, 10, 19, 21, 'b'); R(d, 4, 10, 19, 11, 'b1')
    P(d, [(11, 11), (12, 11), (16, 15), (12, 19), (11, 19), (7, 15)], 'r1'); P(d, [(11, 13), (12, 13), (14, 15), (12, 17), (11, 17), (9, 15)], 'r0')


# ---- Império ----
@icone
def fama(d):
    estrela(d, 11.5, 12, 11, 'o0', 'o1'); R(d, 9, 10, 9, 12, 'k'); R(d, 14, 10, 14, 12, 'k'); R(d, 10, 14, 13, 14, 'o3')
@icone
def bar(d):
    R(d, 2, 3, 21, 9, 'r1')
    for x in (2, 8, 14, 20): R(d, x, 3, min(21, x + 2), 9, 'w')
    for x in (2, 8, 14): E(d, x + 2, 8, x + 5, 11, 'r2')
    R(d, 3, 12, 20, 21, 'm1'); R(d, 2, 12, 21, 14, 'm0'); R(d, 7, 15, 7, 21, 'm2'); R(d, 12, 15, 12, 21, 'm2'); R(d, 17, 15, 17, 21, 'm2')
@icone
def conversa(d):
    R(d, 2, 3, 15, 11, 'w'); R(d, 1, 4, 16, 10, 'w'); P(d, [(4, 11), (9, 11), (4, 15)], 'w'); R(d, 4, 6, 12, 6, 'c2'); R(d, 4, 8, 10, 8, 'c2')
    R(d, 10, 12, 21, 18, 'o1'); R(d, 9, 13, 22, 17, 'o1'); P(d, [(16, 18), (20, 18), (20, 21)], 'o1'); R(d, 13, 14, 18, 14, 'o3'); R(d, 13, 16, 16, 16, 'o3')
@icone
def cardapio(d):
    R(d, 4, 2, 19, 21, 'm2'); R(d, 5, 3, 18, 20, 'm1'); R(d, 7, 5, 17, 19, 'b'); R(d, 9, 2, 14, 4, 'c1'); R(d, 9, 2, 14, 2, 'c0')
    E(d, 9, 7, 14, 11, 'r1'); R(d, 10, 8, 11, 8, 'r0'); R(d, 11, 6, 12, 7, 'g2'); R(d, 9, 13, 15, 13, 'm2'); R(d, 9, 15, 14, 15, 'm2'); R(d, 9, 17, 15, 17, 'm2')
@icone
def guia(d):
    E(d, 1, 1, 22, 22, 'c4'); E(d, 2, 2, 21, 21, 'a2'); P(d, [(11, 3), (12, 3), (14, 10), (20, 11), (20, 12), (14, 13), (12, 20), (11, 20), (9, 13), (3, 12), (3, 11), (9, 10)], 'o0')
    P(d, [(12, 12), (14, 13), (12, 20), (11, 20)], 'o1'); R(d, 11, 11, 12, 12, 'w'); R(d, 5, 6, 5, 6, 'w'); R(d, 17, 5, 17, 5, 'w'); R(d, 16, 18, 16, 18, 'w')
@icone
def padrinho(d):
    R(d, 7, 3, 16, 8, 'c3'); R(d, 7, 7, 16, 8, 'r1'); R(d, 3, 9, 20, 10, 'c4'); R(d, 7, 11, 16, 16, 'm0'); R(d, 9, 12, 9, 13, 'k'); R(d, 14, 12, 14, 13, 'k')
    R(d, 9, 15, 14, 15, 'm3'); P(d, [(3, 21), (7, 17), (16, 17), (20, 21)], 'c4'); P(d, [(9, 17), (14, 17), (12, 21), (11, 21)], 'w'); R(d, 11, 18, 12, 20, 'r1')
@icone
def copa_banco(d):
    P(d, [(4, 7), (8, 2), (15, 2), (19, 7), (12, 16), (11, 16)], 'a1'); P(d, [(4, 7), (8, 2), (9, 7), (11, 16)], 'a0'); P(d, [(9, 7), (14, 7), (12, 15), (11, 15)], 'w'); L(d, [(4, 7), (19, 7)], 'a2')
    moeda(d, 2, 15); moeda(d, 15, 15); moeda(d, 8, 16)
@icone
def copa_bar(d):
    R(d, 4, 8, 15, 21, 'o1'); R(d, 4, 8, 5, 21, 'o2'); R(d, 7, 11, 8, 18, 'o0'); R(d, 11, 11, 12, 18, 'o0'); R(d, 16, 10, 19, 12, 'c0'); R(d, 18, 12, 20, 17, 'c0'); R(d, 16, 17, 19, 18, 'c0')
    R(d, 3, 20, 16, 21, 'o3'); E(d, 2, 3, 9, 10, 'w'); E(d, 6, 1, 13, 8, 'w'); E(d, 10, 4, 17, 10, 'w'); R(d, 4, 8, 14, 9, 'c0')


# ---- Fazenda ----
@icone
def canteiros(d):
    R(d, 2, 13, 21, 21, 'm2'); R(d, 2, 13, 21, 14, 'm1')
    for x in (3, 9, 15): R(d, x, 16, x + 4, 17, 'm3'); R(d, x, 19, x + 4, 19, 'm3')
    for x, h in ((5, 8), (11, 4), (17, 8)): R(d, x, h + 2, x, 13, 'g2'); E(d, x - 3, h, x, h + 3, 'g1'); E(d, x + 1, h - 1, x + 4, h + 2, 'g0')
@icone
def adubo(d):
    P(d, [(5, 8), (18, 8), (20, 21), (3, 21)], 'b1'); P(d, [(5, 8), (10, 8), (8, 21), (3, 21)], 'b'); R(d, 6, 5, 17, 7, 'm3'); E(d, 6, 2, 17, 8, 'm2'); R(d, 9, 4, 11, 4, 'm1')
    R(d, 5, 8, 18, 9, 'm1'); E(d, 8, 12, 15, 18, 'g2'); P(d, [(11, 18), (8, 13), (15, 11), (15, 16)], 'g1'); L(d, [(9, 18), (14, 12)], 'g3')
@icone
def celeiro(d):
    P(d, [(1, 10), (5, 4), (11, 1), (12, 1), (18, 4), (22, 10)], 'c3'); P(d, [(4, 10), (7, 5), (11, 3), (12, 3), (16, 5), (19, 10)], 'r1'); R(d, 3, 10, 20, 21, 'r1'); R(d, 3, 10, 20, 10, 'w')
    R(d, 10, 5, 13, 8, 'w'); R(d, 11, 6, 12, 7, 'k'); R(d, 7, 13, 16, 21, 'w'); R(d, 8, 14, 15, 21, 'r2'); L(d, [(8, 14), (15, 21)], 'w'); L(d, [(15, 14), (8, 21)], 'w')
@icone
def sementes(d):
    R(d, 4, 2, 17, 20, 'g2'); R(d, 5, 3, 16, 19, 'g1'); R(d, 4, 2, 17, 4, 'g3'); R(d, 6, 7, 15, 15, 'b'); E(d, 8, 8, 13, 14, 'r1'); R(d, 9, 9, 9, 9, 'o0'); R(d, 11, 11, 11, 11, 'o0'); R(d, 9, 12, 9, 12, 'o0'); R(d, 9, 7, 12, 8, 'g2')
    for x, y in ((17, 18), (20, 20), (15, 21), (20, 16)): R(d, x, y, x + 1, y, 'o1')
@icone
def engrenagem(d):
    engr(d, 9, 9, 7, 'c0', 'c1'); engr(d, 17, 17, 4, 'o1', 'o2')
@icone
def oficina(d):
    L(d, [(4, 20), (15, 9)], 'm1', 4); L(d, [(4, 19), (14, 9)], 'm0', 1); P(d, [(9, 5), (13, 1), (22, 9), (18, 14), (15, 11), (13, 8)], 'c1'); P(d, [(10, 5), (13, 2), (20, 8), (18, 10)], 'c0')
@icone
def mao_boa(d):
    for dx, dy in ((-5, 0), (5, 0), (0, -5), (0, 5)):
        E(d, 11 + dx - 4, 9 + dy - 4, 11 + dx + 4, 9 + dy + 4, 'g2'); E(d, 11 + dx - 3, 9 + dy - 3, 11 + dx + 2, 9 + dy + 2, 'g1')
    R(d, 10, 8, 12, 10, 'g0'); L(d, [(12, 13), (16, 21)], 'g3', 2)
@icone
def copa_safra(d):
    for x, t in ((7, 5), (12, 1), (17, 5)):
        L(d, [(x, t + 4), (12, 21)], 'o2', 1)
        for k in range(4): E(d, x - 3, t + k * 3, x, t + 2 + k * 3, 'o1'); E(d, x, t + k * 3, x + 3, t + 2 + k * 3, 'o0')
    R(d, 8, 16, 15, 18, 'r1'); R(d, 8, 16, 15, 16, 'r0')
@icone
def copa_linha(d):
    R(d, 2, 10, 21, 17, 'c2'); P(d, [(2, 10), (2, 6), (7, 10)], 'c1'); P(d, [(8, 10), (8, 6), (13, 10)], 'c1'); R(d, 17, 2, 20, 10, 'r2'); R(d, 17, 3, 20, 4, 'w')
    for x in (4, 9, 14): R(d, x, 12, x + 2, 14, 'o0')
    R(d, 1, 18, 22, 21, 'c4')
    for x in (3, 8, 13, 18): R(d, x, 19, x + 1, 20, 'c1')


# ---- Cartões de Salão e bar ----
@icone
def loja_salao(d):
    R(d, 5, 5, 18, 18, 'r2'); R(d, 6, 6, 17, 17, 'r1')
    for y in range(7, 17, 3):
        for x in range(7, 17, 3): R(d, x, y, x, y, 'o1')
    R(d, 5, 5, 18, 5, 'o1'); R(d, 5, 18, 18, 18, 'o1'); R(d, 5, 5, 5, 18, 'o1'); R(d, 18, 5, 18, 18, 'o1')
    for x, y, sx, sy in ((1, 1, 1, 1), (22, 1, -1, 1), (1, 22, 1, -1), (22, 22, -1, -1)):
        d.line([(x, y), (x + 4 * sx, y)], fill=C['w']); d.line([(x, y), (x, y + 4 * sy)], fill=C['w']); d.line([(x, y), (x + 3 * sx, y + 3 * sy)], fill=C['w'])
@icone
def loja_cardapio(d):
    R(d, 3, 2, 16, 21, 'm2'); R(d, 4, 3, 15, 20, 'c4'); R(d, 6, 5, 13, 5, 'o0')
    for y in (8, 11, 14): R(d, 6, y, 10, y, 'w'); R(d, 12, y, 13, y, 'o1')
    R(d, 14, 12, 19, 21, 'o1'); R(d, 15, 14, 16, 20, 'o0'); E(d, 13, 9, 20, 14, 'w'); R(d, 20, 15, 21, 19, 'c0')
@icone
def loja_cozinha(d):
    E(d, 3, 3, 11, 11, 'w'); E(d, 8, 1, 16, 9, 'w'); E(d, 13, 3, 21, 11, 'w'); R(d, 6, 8, 18, 15, 'w'); R(d, 6, 14, 18, 15, 'c0'); R(d, 9, 10, 9, 13, 'c0'); R(d, 15, 10, 15, 13, 'c0'); R(d, 6, 11, 6, 13, 'c0')
    E(d, 3, 16, 21, 22, 'c1'); R(d, 3, 18, 21, 18, 'c0'); R(d, 1, 17, 3, 18, 'c2'); R(d, 21, 17, 22, 18, 'c2')
@icone
def loja_cofre(d):
    d._image.paste(ICONES['cofre'].crop((2, 2, 22, 22)), (0, 0)); moeda(d, 12, 15, 7); moeda(d, 16, 11, 6)


for nome, im in ICONES.items():
    im.save(OUT / f'{nome}.png', optimize=True)

# ---- Fundo: a árvore de noite, 320×180, com um galho por ramo ----
W, H = 320, 180
rnd = random.Random(6)
f = Image.new('RGB', (W, H)); d = ImageDraw.Draw(f)
faixas = ['#0b1020', '#0d1426', '#10192d', '#132035', '#16283b']
for y in range(H): d.line([(0, y), (W, y)], fill=faixas[min(4, y * 5 // H)])
for _ in range(70):
    x, y = rnd.randrange(W), rnd.randrange(H - 40); d.point((x, y), fill=rnd.choice(['#5a6988', '#8b9bb4', '#c0cbdc']))
def folhagem(cx, cy, raio, cores, n):
    for i, cor in enumerate(cores):
        for _ in range(n):
            a, r = rnd.random() * math.tau, raio * math.sqrt(rnd.random()) * (1 - i * .18)
            x, y, t = cx + math.cos(a) * r * 1.45, cy + math.sin(a) * r * .8 - i * 3, rnd.randint(3, 7)
            d.ellipse((x - t, y - t, x + t, y + t), fill=cor)
ramos = [(57, ['#241d22', '#33281f', '#40331f']), (160, ['#1f1a33', '#2a2145', '#352955']), (263, ['#142a26', '#1a382c', '#214833'])]
for cx, cores in ramos:
    folhagem(cx, 34, 34, cores, 60); folhagem(cx, 76, 32, cores[:2], 45)
def galho(pts, w0, w1):
    passos = 60
    for i in range(passos + 1):
        t = i / passos
        x = (1 - t) ** 2 * pts[0][0] + 2 * t * (1 - t) * pts[1][0] + t * t * pts[2][0]
        y = (1 - t) ** 2 * pts[0][1] + 2 * t * (1 - t) * pts[1][1] + t * t * pts[2][1]
        w = w0 + (w1 - w0) * t
        d.ellipse((x - w, y - w, x + w, y + w), fill='#2b1c20'); d.ellipse((x - w + 1, y - w, x + w * .3, y + w * .5), fill='#3e2731')
for cx in (57, 263): galho([(160, 172), (cx + (160 - cx) * .35, 158), (cx, 140)], 6, 3); galho([(cx, 140), (cx, 110), (cx, 40)], 3, 1)
galho([(160, 180), (160, 120), (160, 40)], 9, 1)
d.rectangle((0, 174, W, H), fill='#1a3a2a'); d.rectangle((0, 174, W, 174), fill='#265c42')
for x in range(0, W, 3): d.point((x + rnd.randrange(3), 173), fill='#265c42')
f.save(OUT / 'fundo.png', optimize=True)

if len(sys.argv) > 1:
    n = len(ICONES); folha = Image.new('RGB', (8 * 110, ((n + 7) // 8) * 120 + 380), '#1b2622'); q = ImageDraw.Draw(folha)
    for i, (nome, im) in enumerate(ICONES.items()):
        x, y = i % 8 * 110 + 7, i // 8 * 120 + 4; g = im.resize((96, 96), 0); folha.paste(g, (x, y), g); q.text((x, y + 98), nome, fill='white')
    folha.paste(f.resize((640, 360), 0), (0, ((n + 7) // 8) * 120 + 10)); folha.save(sys.argv[1])
