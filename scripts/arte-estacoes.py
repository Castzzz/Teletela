#!/usr/bin/env python3
"""Desenha as estações da fazenda (chão, pinheiros, terra, enfeites do campo e neve nas construções)
e as decorações da loja. Antes a estação era um filtro que girava a cor de tudo, e a terra ficava rosa.
O que deriva do pacote da VectoRaith sai em public/cassino-local/fazenda/estacoes/ (fora do git);
o que é nosso ou de licença livre sai em public/cassino/ e public/cassino/estacoes/.
Uso: python3 scripts/arte-estacoes.py   (precisa do Pillow)"""
import math, os, random
from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAS = os.path.join(RAIZ, 'public/cassino')
VA = os.path.join(RAIZ, 'public/cassino-local/fazenda')
for p in (CAS, VA): os.makedirs(os.path.join(p, 'estacoes'), exist_ok=True)
K = '#413f3f'  # contorno do celeiro e da padaria

def cor(c): return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
def abre(p, n): return Image.open(os.path.join(p, n + '.png')).convert('RGBA')
def salvar(i, p, n): i.save(os.path.join(p, n + '.png'), optimize=True)
def nova(w, h): i = Image.new('RGBA', (w, h)); return i, ImageDraw.Draw(i)
def troca(img, mapa):
    m = {cor('#' + a)[:3]: cor(b) if b else (0, 0, 0, 0) for a, b in mapa.items()}
    i = img.copy(); px = i.load()
    for y in range(i.height):
        for x in range(i.width):
            r, g, b, a = px[x, y]
            if a > 200 and (r, g, b) in m: px[x, y] = m[r, g, b]
    return i
def contorno(img, c=K):
    """Uma linha escura em volta do que está desenhado (a imagem precisa de 1 px de folga)."""
    o = img.copy(); a = img.load(); b = o.load(); w, h = img.size
    for y in range(h):
        for x in range(w):
            if a[x, y][3]: continue
            if any(0 <= x + i < w and 0 <= y + j < h and a[x + i, y + j][3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): b[x, y] = cor(c)
    return o
def letras(linhas, cores):
    i, d = nova(max(map(len, linhas)), len(linhas))
    for y, l in enumerate(linhas):
        for x, ch in enumerate(l):
            if ch in cores: d.point((x, y), cores[ch])
    return i

# ---------- Chão, pinheiros e terra ----------
GRAMA = ['97c25d', '91bb58', '9cca64', '86b04e', 'a5d66b']  # base, ponto escuro, ponto claro, folha, folha clara
CHAO = {
    'verao':   ['#b0c955', '#a7c04d', '#bad260', '#92b03f', '#d2de74'],
    'outono':  ['#c4ad5c', '#baa253', '#cfb969', '#a18a43', '#dfca80'],
    'inverno': ['#e7eff7', '#dde8f2', '#f3f8fc', '#ccd9e6', '#dae5ef'],
}
PINHO = ['1f4233', '28533a', '30643e', '37743f', '4a953f', '62b04b', '65ae51', '89ce6a']
PINHEIROS = {
    'verao-a':   ['#1f4a2c', '#2a5c2e', '#357030', '#3f8230', '#559f35', '#6fb83e', '#78bd45', '#a2d957'],
    'outono-a':  ['#5e2d1c', '#79391d', '#97501f', '#b66722', '#d18329', '#e29c38', '#e6a23e', '#f5c86c'],
    'outono-b':  ['#4c2022', '#642727', '#80302a', '#9d402d', '#b95433', '#cb6c3d', '#d07342', '#e79a62'],
    'inverno-a': ['#27424f', '#31545c', '#3b666a', '#4b7d7c', '#9dbccb', '#c8dae7', '#dfeaf3', '#fbfdff'],
}
PINHEIROS['verao-b'], PINHEIROS['inverno-b'] = PINHEIROS['verao-a'], PINHEIROS['inverno-a']
TERRA = {  # terra, sombra, pedrinha
    'verao':   ['#e6b071', '#cb8f55', '#f7d59c'],
    'outono':  ['#cf9160', '#ad6d44', '#e6b487'],
    'inverno': ['#b69380', '#957361', '#eef4fa'],
}
FOLHAS = ['#d1742a', '#b5472d', '#e2a33a']

def chao(est):
    b = troca(abre(VA, 'grama'), dict(zip(GRAMA, CHAO[est]))); i = Image.new('RGBA', (96, 96))
    for x in (0, 48):
        for y in (0, 48): i.paste(b, (x, y))
    d = ImageDraw.Draw(i); r = random.Random(7)
    if est == 'verao':
        for x, y in ((22, 34), (70, 12), (83, 66), (38, 80)): d.point((x, y), '#fff3c4'); d.point([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], '#f3d25a')
    elif est == 'outono':
        for n in range(9):
            x, y, c = r.randrange(3, 92), r.randrange(3, 92), FOLHAS[n % 3]
            d.point([(x, y), (x + 1, y), (x + 1, y - 1)] + ([(x + 2, y - 1)] if n % 2 else [(x, y + 1)]), c)
    else:
        for x, y, w in ((8, 30, 13), (55, 18, 17), (28, 70, 15), (74, 58, 11), (62, 86, 14)):
            d.line((x, y, x + w, y), '#d3e0ec'); d.line((x + 2, y - 1, x + w - 3, y - 1), '#f8fbfe')
    return i

def campo(est):
    t, s, l = TERRA[est]; ch = CHAO[est]
    i = troca(abre(VA, 'cidade').crop((0, 16, 48, 64)), {'eaa56c': t, 'cf8254': s, 'fec99c': l, '97c25d': None, '86b04e': ch[3]})
    if est == 'inverno':  # a neve invade a beirada da terra
        o = i.copy(); a, b = i.load(), o.load(); r = random.Random(3)
        for y in range(48):
            for x in range(48):
                if not a[x, y][3]: continue
                perto = min((abs(u) + abs(v) for u in range(-3, 4) for v in range(-3, 4)
                             if 0 <= x + u < 48 and 0 <= y + v < 48 and not a[x + u, y + v][3]), default=9)
                if perto <= 1 or (perto == 2 and r.random() < .5): b[x, y] = cor(ch[1])
        i = o
    return i

for est in CHAO:
    salvar(chao(est), VA, f'estacoes/grama-{est}')
    salvar(campo(est), VA, f'estacoes/campo-{est}')
    ta = abre(CAS, 'terra-arada'); t, s, l = TERRA[est]
    salvar(troca(ta, {'eaa56c': t, 'cf8254': s, 'fec99c': l if est != 'inverno' else '#cdb0a0'}), CAS, f'estacoes/terra-arada-{est}')
for n, c in PINHEIROS.items(): salvar(troca(abre(VA, 'pinheiro'), dict(zip(PINHO, c))), VA, f'estacoes/pinheiro-{n}')
TUFO = ['417924', '588634', '5a9231', '6fa639', 'aec96d']
for est, c in {'verao': ['#5f8a2a', '#7d9a36', '#86a53a', '#a3b944', '#dfe07c'], 'outono': ['#7a5a2a', '#94702f', '#a17a35', '#bd9442', '#e2c37a'],
               'inverno': ['#7d93a8', '#93a8bb', '#a5b8c9', '#c3d3e0', '#f6fafd']}.items():
    salvar(troca(abre(VA, 'tufo'), dict(zip(TUFO, c))), VA, f'estacoes/tufo-{est}')

# ---------- Enfeites do campo ----------
girassol = letras([
    '...yYy...', '.yYYYYYy.', '.YYbbbYY.', 'yYbBBBbYy', 'YYbBBBbYY', 'yYbBBBbYy', '.YYbbbYY.', '.yYYYYYy.', '...yYy...',
    '....g....', '....g.Gg.', '.gG.gGGg.', '.gGGgGg..', '..gGgg...', '....g....', '....g....', '....g....'],
    {'y': '#d99a2b', 'Y': '#f7cf4d', 'b': '#6b4326', 'B': '#8c5a33', 'g': '#3f7a2c', 'G': '#62a03a'})
g, _ = nova(11, 19); g.paste(girassol, (1, 1), girassol); salvar(contorno(g), CAS, 'estacoes/girassol')

i, d = nova(16, 14)
d.ellipse((1, 4, 7, 12), '#c9661f'); d.ellipse((8, 4, 14, 12), '#b5561c'); d.ellipse((4, 3, 11, 12), '#e6832a')
d.line((6, 5, 5, 9), '#f6ab55'); d.line((3, 6, 2, 9), '#e08536'); d.line((10, 5, 11, 10), '#c9661f')
d.line((7, 3, 7, 1), '#5d7a32'); d.point((8, 1), '#7b9a43'); d.point([(9, 3), (10, 2)], '#7b9a43')
salvar(contorno(i), CAS, 'estacoes/abobora')

i, d = nova(24, 11); r = random.Random(5)
for x in range(1, 23):
    alt = round(7.5 * math.sin(math.pi * (x - .5) / 22.5) ** .7)
    for y in range(10 - alt, 10): d.point((x, y), r.choice(['#b5472d', '#d1742a', '#d1742a', '#e2a33a', '#9c5a2a']))
    if alt > 2 and x % 3 == 0: d.point((x, 10 - alt), '#f3c566')
salvar(contorno(i, '#6b3a22'), CAS, 'estacoes/folhas')

i, d = nova(26, 30)  # boneco de neve
d.ellipse((5, 14, 20, 28), '#dbe7f2'); d.ellipse((5, 13, 18, 26), '#f7fbff'); d.ellipse((7, 5, 18, 16), '#dbe7f2'); d.ellipse((7, 5, 16, 14), '#f7fbff')
d.rectangle((7, 14, 18, 16), '#c93f3f'); d.rectangle((15, 16, 17, 21), '#c93f3f'); d.line((7, 16, 18, 16), '#9d2c33'); d.line((15, 21, 17, 21), '#f2d9d0')
d.rectangle((8, 1, 17, 5), '#4d5570'); d.rectangle((6, 6, 19, 6), '#4d5570'); d.line((8, 5, 17, 5), '#c93f3f'); d.line((9, 2, 9, 4), '#6d7796')
d.point([(10, 9), (14, 9), (12, 20), (12, 24)], '#2f3042'); d.line((12, 11, 15, 11), '#ec8a2e'); d.point((12, 12), '#c96a1c')
i = contorno(i, '#5d6b80'); d = ImageDraw.Draw(i)
d.line((4, 19, 1, 15), '#6b4a30'); d.point([(0, 16), (2, 13)], '#6b4a30'); d.line((21, 19, 24, 15), '#6b4a30'); d.point([(25, 16), (23, 13)], '#6b4a30')
salvar(i, CAS, 'estacoes/boneco')

i, d = nova(20, 13)  # pedra com neve
d.ellipse((1, 3, 12, 13), '#8d99a8'); d.ellipse((8, 5, 18, 13), '#76828f'); d.rectangle((0, 12, 19, 12), (0, 0, 0, 0))
d.ellipse((2, 2, 11, 6), '#f7fbff'); d.ellipse((9, 4, 17, 7), '#e6eff7'); d.point([(4, 7), (8, 7), (13, 8)], '#f7fbff')
salvar(contorno(i, '#56616e'), CAS, 'estacoes/pedra')

# partículas: 3 cores de folha, 5×5 cada
i, d = nova(15, 5)
for n, c in enumerate(FOLHAS):
    e = ['#8f4a1c', '#7c2c22', '#ab7424'][n]; x = n * 5
    d.point([(x + 2, 0), (x + 3, 0), (x + 1, 1), (x + 2, 1), (x + 3, 1), (x + 1, 2), (x + 3, 2), (x + 1, 3)], c); d.point([(x + 2, 2), (x + 1, 3), (x, 4)], e)
salvar(i, CAS, 'estacoes/folha')

# ---------- Decorações da loja ----------
PEDRA = ['#6e6a67', '#918c86', '#b5afa6', '#d2ccc1']
MAD = ['#664837', '#7b5039', '#946b47', '#bf8753', '#e5b27d']

def flor(d, x, y, c, l, m='#f7da8f'):
    d.point([(x + 1, y), (x, y + 1), (x + 2, y + 1), (x + 1, y + 2)], c); d.point([(x, y), (x + 2, y)], l); d.point([(x, y + 2), (x + 2, y + 2)], c); d.point((x + 1, y + 1), m)
FLOR = {'rosa': ('#dc66c5', '#f0b3e4'), 'amar': ('#e2a93a', '#f7e06a'), 'verm': ('#c93f3f', '#ee7b7b'), 'bran': ('#d8dbe6', '#ffffff'), 'roxo': ('#7d62c9', '#ab96e6')}

i, d = nova(32, 24)  # canteiro de flores com moldura de madeira
d.rectangle((1, 8, 30, 22), MAD[2]); d.rectangle((3, 10, 28, 18), '#7a4b30'); d.line((3, 10, 28, 10), '#5c3824')
d.line((1, 8, 30, 8), MAD[4]); d.line((1, 19, 30, 19), MAD[3]); d.line((1, 22, 30, 22), MAD[1]); d.line((1, 9, 1, 22), MAD[3]); d.line((30, 9, 30, 22), MAD[1])
for x in (11, 21): d.line((x, 20, x, 22), MAD[1])
i = contorno(i); d = ImageDraw.Draw(i)
for n, (x, y) in enumerate([(3, 4), (9, 2), (15, 4), (21, 2), (26, 4), (5, 11), (12, 10), (18, 11), (24, 10)]):
    c, l = FLOR[['rosa', 'amar', 'verm', 'bran', 'roxo'][(n * 2 + n // 5) % 5]]
    d.line((x + 1, y + 3, x + 1, y + 6), '#3b7a33'); d.point([(x, y + 4), (x + 2, y + 5), (x, y + 6), (x + 2, y + 6)], '#5f9f3c'); flor(d, x, y, c, l)
salvar(i, CAS, 'decor_flores')

i = letras([  # espantalho
    '........hhhhhh..........', '.......hHHHHHHh.........', '.......hHHHHHHh.........', '.......rrrrrrrr.........', '....hHHHHHHHHHHHHh......', '.....hhhhhhhhhhhh.......',
    '.......cCCCCCCc.........', '.......cCkCCkCc.........', '.......cCCnnCCc.........', '.......cCkkkkCc.........', '........cccccc..........', '......ssrrrrrrss........',
    '.pp.BbBbBbRbBbBbBb.pp...', 'ppsbBBBBBBRBBBBBBBbspp..', '.psbBbBbBbBbBbBbBbbsp...', 'p.s.bbbBBBBBBBBbbb.s.p..', '.......bBbBbBbBb........', '.......BBBBBBBBb........', '.......bBbYYBbBb........', '.......BBBYYBBBb........',
    '.......llllllll.........', '.......jjjjjjjJ.........', '.......jjojjjjJ.........', '.......jjojJjjJ.........', '.......jjj.JjjJ.........', '.......jjj.JjjJ.........', '.......sps.sps..........', '........p.m.p...........', '..........mM............', '..........mM............', '..........mM............', '..........mM............'],
    {'h': '#c08a35', 'H': '#edc661', 'r': '#c93f3f', 'c': '#cfa777', 'C': '#ecd0a0', 'k': '#4a3527', 'n': '#e0823a', 's': '#d9a93f', 'p': '#f1cf6b', 'b': '#a33a34', 'B': '#cf5a47', 'R': '#e98a68',
     'Y': '#e9c35d', 'l': '#5c3d28', 'j': '#4b6fa3', 'J': '#38547f', 'o': '#8fb0d8', 'm': '#946b47', 'M': '#664837'})
g, _ = nova(24, 34); g.paste(i.crop((0, 0, 24, 32)), (1, 1), i.crop((0, 0, 24, 32))); salvar(contorno(g), CAS, 'decor_espantalho')

def barril(d, x, y, w, h, grao, claro):
    d.rectangle((x + 1, y + 2, x + w - 2, y + h - 1), MAD[2]); d.rectangle((x, y + 5, x + w - 1, y + h - 4), MAD[2])
    for u in range(x + 2, x + w - 1, 3): d.line((u, y + 4, u, y + h - 1), MAD[1])
    d.line((x + 1, y + 5, x + 1, y + h - 4), MAD[4]); d.line((x + 2, y + 5, x + 2, y + h - 2), MAD[3]); d.line((x + w - 1, y + 5, x + w - 1, y + h - 4), MAD[0]); d.line((x + w - 2, y + 4, x + w - 2, y + h - 1), MAD[0])
    for v in (y + 6, y + h - 4): d.line((x, v, x + w - 1, v), '#77777c'); d.line((x + 1, v, x + 4, v), '#a9a9b0')
    d.ellipse((x, y, x + w - 1, y + 4), MAD[3]); d.ellipse((x + 1, y, x + w - 2, y + 3), grao)
    for n, u in enumerate(range(x + 3, x + w - 3, 2)): d.point((u, y + 1 + n % 2), claro)
a, d = nova(26, 24); barril(d, 1, 2, 12, 15, '#d9a03a', '#f7dc7c'); a = contorno(a)
b, d = nova(26, 24); barril(d, 12, 6, 13, 16, '#b8653a', '#e59a66'); b = contorno(b)
s, d = nova(26, 24); d.ellipse((3, 13, 12, 22), '#d8bd8c'); d.rectangle((4, 20, 11, 22), '#d8bd8c'); d.rectangle((6, 11, 9, 13), '#d8bd8c'); d.line((6, 13, 9, 13), '#a5764a'); d.line((4, 16, 4, 20), '#f0dcb2'); d.line((11, 15, 11, 21), '#b3935f'); d.rectangle((6, 16, 9, 19), '#e0b14a'); s = contorno(s)
a.alpha_composite(b); a.alpha_composite(s); salvar(a, CAS, 'decor_barris')

i, d = nova(40, 25)  # banco de praça entre dois vasos
for y in (5, 9): d.rectangle((10, y, 29, y + 2), MAD[3]); d.line((10, y, 29, y), MAD[4]); d.line((10, y + 2, 29, y + 2), MAD[2])
d.rectangle((9, 14, 30, 16), MAD[3]); d.line((9, 14, 30, 14), MAD[4]); d.line((9, 17, 30, 17), MAD[1])
for x in (11, 27): d.rectangle((x, 4, x + 1, 13), MAD[1]); d.rectangle((x, 18, x + 1, 22), MAD[1]); d.line((x, 18, x, 22), MAD[2])
for x in (1, 32): d.polygon([(x, 15), (x + 6, 15), (x + 5, 22), (x + 1, 22)], '#c0623d'); d.rectangle((x, 14, x + 6, 15), '#d98055'); d.line((x + 5, 16, x + 5, 21), '#98462c')
i = contorno(i); d = ImageDraw.Draw(i)
for x, cs in ((1, ('rosa', 'verm', 'amar')), (32, ('amar', 'roxo', 'rosa'))):
    d.rectangle((x, 9, x + 6, 13), '#3b7a33'); d.point([(x, 9), (x + 6, 9)], (0, 0, 0, 0)); d.point([(x + 1, 11), (x + 3, 12), (x + 5, 10), (x + 6, 12)], '#5f9f3c')
    for (u, v), c in zip(((x - 1, 8), (x + 4, 8), (x + 2, 5)), cs): flor(d, max(0, u), v, *FLOR[c])
salvar(i, CAS, 'decor_banco')

i, d = nova(26, 34)  # poço com telhadinho e balde
d.rectangle((3, 21, 22, 29), PEDRA[1]); d.ellipse((3, 25, 22, 32), PEDRA[1]); d.ellipse((3, 17, 22, 24), PEDRA[3]); d.ellipse((6, 18, 19, 23), '#2f4a66'); d.ellipse((7, 20, 18, 23), '#4d86b8'); d.line((9, 21, 12, 21), '#9fd0ee')
for y, off in ((25, 0), (28, 3)):
    for x in range(4 + off, 22, 6): d.line((x, y, x, y + 2), PEDRA[0])
d.line((4, 24, 21, 24), PEDRA[2]); d.arc((3, 21, 22, 28), 20, 160, PEDRA[0]); d.arc((3, 18, 22, 25), 10, 170, PEDRA[2])
d.line((4, 22, 4, 28), PEDRA[2])
for x in (4, 20): d.rectangle((x, 9, x + 1, 20), MAD[2]); d.line((x + 1, 9, x + 1, 20), MAD[1])
d.rectangle((5, 11, 20, 12), MAD[3]); d.line((12, 13, 12, 15), '#d8bd8c'); d.rectangle((10, 15, 14, 18), MAD[2]); d.line((10, 15, 14, 15), '#a9a9b0'); d.line((14, 16, 14, 18), MAD[0])
d.polygon([(1, 10), (12, 1), (13, 1), (24, 10)], '#c15229')
for y in range(3, 11, 3):
    for x in range(1, 25):
        if i.getpixel((x, y))[:3] == cor('#c15229')[:3]: d.point((x, y), '#8f3d20')
for y in range(1, 11): 
    x = round(12 - (y - 1) * 11 / 9); d.point((x, y), '#e86f36'); d.point((min(25, x + 1), y), '#e86f36')
salvar(contorno(i), CAS, 'decor_poco')

def fogueira(f):
    i, d = nova(24, 26)
    pedras = [(1, 17), (4, 14), (15, 14), (18, 17)]
    for n, (x, y) in enumerate(pedras): d.rectangle((x + 1, y, x + 3, y + 3), PEDRA[1 + n % 2]); d.rectangle((x, y + 1, x + 4, y + 2), PEDRA[1 + n % 2]); d.point((x + 1, y), PEDRA[3])
    i = contorno(i); d = ImageDraw.Draw(i)
    t, e = nova(24, 26)  # lenha cruzada
    for u in range(12): e.rectangle((6 + u, 21 - u // 3, 6 + u, 23 - u // 3), MAD[2]); e.point((6 + u, 21 - u // 3), MAD[3])
    e.rectangle((5, 21, 6, 23), MAD[4]); t = contorno(t); i.alpha_composite(t)
    t, e = nova(24, 26)
    for u in range(12): e.rectangle((17 - u, 21 - u // 3, 17 - u, 23 - u // 3), MAD[1]); e.point((17 - u, 21 - u // 3), MAD[2])
    e.rectangle((17, 21, 18, 23), MAD[4]); t = contorno(t); i.alpha_composite(t)
    # chama: três línguas que trocam de altura a cada quadro
    alt = [(17, 10, 12), (15, 13, 9), (18, 9, 11), (14, 12, 13)][f]; vento = [0, 1, 0, -1][f]
    d = ImageDraw.Draw(i)
    for c, red, sobe in (('#c4391f', 0, 0), ('#ee7a22', 1, 2), ('#fbbf3c', 2, 5), ('#fff2b8', 3, 9)):
        for (px, larg), h in zip(((12, 5), (7, 3), (16, 3)), alt):
            h -= sobe; larg = larg - red
            if h < 2 or larg < 1: continue
            for y in range(h):
                q = y / h; m = larg * (1 - q) ** .75 * (1.0 if q > .22 else .8 + q); x = px + (vento + (1 if px < 12 else -1 if px > 12 else 0)) * q * 1.6
                d.line((round(x - m + .3), 18 - y, round(x + m - .3), 18 - y), c)
    d.point([(9 + f * 2, 3 + (f * 5) % 7), (15 - f, 6 - f)], '#f7a53a')
    for n, (x, y) in enumerate([(1, 20), (7, 23), (12, 23), (18, 20)]):
        t, e = nova(24, 26); e.rectangle((x + 1, y, x + 3, y + 3 - (y > 20)), PEDRA[1 + (n + 1) % 2]); e.rectangle((x, y + 1, x + 4, y + 2), PEDRA[1 + (n + 1) % 2]); e.point([(x + 1, y), (x + 2, y)], PEDRA[3]); i.alpha_composite(contorno(t))
    return i
def fita(fn, w, h):
    s = Image.new('RGBA', (w * 4, h))
    for f in range(4): s.paste(fn(f), (w * f, 0))
    return s
salvar(fita(fogueira, 24, 26), CAS, 'decor_fogueira')

def chafariz(f):
    i, d = nova(34, 36); A = ['#3d78b0', '#5fa3d6', '#9fd3f0', '#e8f7ff']
    d.rectangle((1, 25, 32, 29), PEDRA[1]); d.ellipse((1, 23, 32, 34), PEDRA[1]); d.ellipse((1, 18, 32, 30), PEDRA[3]); d.ellipse((4, 20, 29, 28), A[0]); d.ellipse((5, 21, 28, 28), A[1])
    for x in range(5, 31, 6): d.line((x, 31 - abs(x - 16) // 7, x, 33 - abs(x - 16) // 6), PEDRA[0])
    d.arc((1, 19, 32, 31), 15, 165, PEDRA[2])
    for n, x in enumerate((7, 21, 12, 25)): u = x + (f + n) % 3 - 1; d.line((u, 24 + n % 3, u + 2, 24 + n % 3), A[2])
    d.rectangle((14, 14, 19, 24), PEDRA[2]); d.line((14, 14, 14, 24), PEDRA[3]); d.rectangle((18, 14, 19, 24), PEDRA[1]); d.rectangle((13, 23, 20, 25), PEDRA[2])
    d.ellipse((8, 9, 25, 16), PEDRA[2]); d.ellipse((8, 8, 25, 14), PEDRA[3]); d.ellipse((10, 9, 23, 13), A[1]); d.line((13, 11, 16, 11), A[2])
    i = contorno(i); d = ImageDraw.Draw(i)
    topo = [2, 1, 2, 3][f]; d.rectangle((16, topo, 17, 11), A[2]); d.line((16, topo, 16, 10), A[3])
    for s in (-1, 1):
        for u, v in ((1, topo + 1), (2, topo + 1), (3, topo + 3), (4, topo + 5), (4, topo + 7)): d.point((16 + (s > 0) + s * u, v), A[2 + (u + f) % 2])
        for x in (9, 12):  # água que cai da taça na bacia
            cx = 16 + (s > 0) + s * (x - 1)
            for y in range(13 if x == 9 else 12, 24): d.point((cx, y), A[3] if (y + f * 2 + x) % 4 == 0 else A[2] if (y + f * 2 + x) % 4 < 3 else A[1])
        d.point([(16 + (s > 0) + s * 7, 23 + f % 2), (16 + (s > 0) + s * 10, 24 - f % 2)], A[3])
    return i
salvar(fita(chafariz, 34, 36), CAS, 'decor_chafariz')

# ---------- Neve por cima das construções ----------
def neve(img, prof, ate=999, semente=1, sem_flor=False):
    """Cobre o topo de cada coluna do desenho, seguindo o telhado; `ate` evita nevar no que está perto do chão
    e `sem_flor` pula o que não tem contorno (as flores somiam debaixo da neve)."""
    i = img.copy(); a = img.load(); b = i.load(); r = random.Random(semente); v = 0
    for x in range(i.width):
        topo = next((y for y in range(i.height) if a[x, y][3] > 200), None)
        if topo is None or topo > ate or (sem_flor and a[x, topo][:3] != cor(K)[:3]): continue
        v = max(-1, min(2, v + r.choice((-1, 0, 0, 1)))) if x % 2 == 0 else v
        n = max(1, prof + v)
        for k in range(n + 1):
            y = topo + k
            if y >= i.height or a[x, y][3] < 200: break
            # o contorno do topo vira azul-acinzentado, senão a neve some no chão branco
            b[x, y] = cor('#8fa3b8' if k == 0 else '#c4d6e7' if k == n else '#fbfdff' if k < n - 1 or n < 3 else '#e6eff8')
    return i
for n, p, ate in (('celeiro', 13, 80), ('moinho', 9, 40), ('padaria', 8, 70), ('feno', 4, 20), ('feno-pequeno', 2, 9), ('lenha', 2, 6), ('caixa-venda', 3, 9), ('caixote', 2, 6),
                  ('cerca-fundo', 2, 10), ('cerca-frente', 2, 46), ('arvore', 6, 24), ('arvore-laranja', 6, 24), ('arvore-rosa', 6, 24)):
    salvar(neve(abre(VA, n), p, ate, len(n)), VA, f'estacoes/{n}-neve')
nossos = [('fab_laticinio', 7, 50), ('fab_cafeteria', 8, 30), ('fab_confeitaria', 7, 62), ('fab_cozinha', 7, 60), ('barraquinha_base', 4, 12), ('correio', 3, 9), ('colmeia', 3, 8), ('decor_flores', 1, 12),
          ('decor_espantalho', 2, 5), ('decor_barris', 2, 10), ('decor_banco', 2, 15), ('decor_poco', 4, 12)]
nossos += [(f'cerca_{t}_{w}_{l}', 2, 200) for t in ('mad', 'tro', 'dou') for w in (96, 128, 176) for l in ('fundo', 'frente')]
for n, p, ate in nossos: salvar(neve(abre(CAS, n), p, ate, len(n), n in ('decor_flores', 'decor_banco')), CAS, f'estacoes/{n}-neve')

# ---------- Miniatura de cada estação na loja (48×36, em 2×) ----------
VITRINE = {'primavera': ((VA, 'flor-rosa'), (VA, 'flor-amarela')), 'verao': ((CAS, 'estacoes/girassol'), (VA, 'estacoes/tufo-verao')),
           'outono': ((CAS, 'estacoes/abobora'), (CAS, 'estacoes/folhas')), 'inverno': ((CAS, 'estacoes/boneco'), (CAS, 'estacoes/pedra'))}
for est, (um, dois) in VITRINE.items():
    prim = est == 'primavera'; i = abre(VA, 'grama' if prim else f'estacoes/grama-{est}').crop((0, 0, 48, 36))
    for n, x in enumerate((-12, 26, 8)):
        p = abre(VA, 'pinheiro' if prim else f"estacoes/pinheiro-{est}-{'aab'[n]}"); i.alpha_composite(p.crop((max(0, -x), 28 - n, min(32, 48 - x), 47)), (max(0, x), 0))
    for q, x, y in ((um, 5, 35), (dois, 24, 34)): s = abre(*q); i.alpha_composite(s, (x, y - s.height))
    salvar(i, VA, f'estacoes/vitrine-{est}')
