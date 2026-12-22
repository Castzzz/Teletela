#!/usr/bin/env python3
"""Monta a arte da corrida de cavalos (public/cavalos/) e dos dados (public/dados/).
Cavalo: "Animated Horse" de ScratchIO (CC0). Dados: "32x32 pixel d6" de adhochero (CC0).
Pelagens, jóqueis, pista, cerca e arquibancada são desenhados aqui.
Uso: python3 -I scripts/arte-cavalos.py <pasta com Horse_Run.png e Horse_Idle.png> <pasta com roll.png e res.png>
(precisa do Pillow)"""
import os, random, sys
from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PISTA, DADOS = os.path.join(RAIZ, 'public/cavalos'), os.path.join(RAIZ, 'public/dados')
def cor(h, a=255): return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)
CONTORNO = cor('1a1423')

# Pelagem: [corpo, sombra, crina] e a seda do jóquei [clara, escura]. A ordem é a dos números 1 a 6
# e as cores da seda são as mesmas de public/cavalos.css.
CAVALOS = [
    (('8a4a26', '5c2c14', '1a1423'), ('e2504a', 'a22c36')),
    (('4a4456', '2f2a3b', '15101d'), ('4f8fe8', '2c5bb0')),
    (('d9a05a', 'a8703a', 'f3e6c8'), ('f2c53d', 'c08a1e')),
    (('a9a6b4', '7d7a8c', '4a4658'), ('46b26b', '27794a')),
    (('b5592c', '7c3318', 'd98a4a'), ('a86be0', '6f3fa8')),
    (('eee6da', 'bfb3ac', '9a8d8c'), ('f08a3c', 'b85a1c')),
]
DIGITOS = {1: ('010', '110', '010', '010', '111'), 2: ('111', '001', '111', '100', '111'), 3: ('111', '001', '011', '001', '111'),
           4: ('101', '101', '111', '001', '001'), 5: ('111', '100', '111', '001', '111'), 6: ('111', '100', '111', '101', '111')}
LARG, ALT, TOPO = 64, 48, 14   # célula da folha e quanto o cavalo desce pra caber o jóquei

def pintar(quadro, pelo):
    """Troca as três cores do original. O preto é contorno e crina juntos: vira crina só o preto
    que tem preto em volta (a massa da crina e do rabo); a linha fina continua contorno."""
    corpo, sombra, crina = (cor(c) for c in pelo)
    q, s = quadro.load(), quadro.copy()
    p = s.load()
    preto = lambda x, y: 0 <= x < quadro.width and 0 <= y < quadro.height and q[x, y][3] and q[x, y][:3] == (0, 0, 0)
    for y in range(quadro.height):
        for x in range(quadro.width):
            c = q[x, y]
            if not c[3]: continue
            if c[:3] == (0, 0, 0):
                vizinhos = sum(preto(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                p[x, y] = crina if vizinhos >= 3 else CONTORNO
            else: p[x, y] = corpo if c[0] > 90 else sombra
    return s

def joquei(im, x, y, seda, numero, parado):
    d = ImageDraw.Draw(im)
    clara, escura = cor(seda[0]), cor(seda[1])
    pele, calca = cor('f0b98a'), cor('f7f3ea')
    # manta com o número
    d.rectangle((x - 4, y + 3, x + 4, y + 11), fill=clara, outline=CONTORNO)
    for j, linha in enumerate(DIGITOS[numero]):
        for i, v in enumerate(linha):
            if v == '1': im.putpixel((x - 1 + i, y + 5 + j), CONTORNO if numero in (3, 6) else cor('ffffff'))
    # perna, tronco inclinado pra frente, braço na rédea e boné
    lx = 1 if not parado else 0
    d.rectangle((x - 1, y - 1, x + 5, y + 2), fill=calca, outline=CONTORNO)
    d.rectangle((x + 4, y + 2, x + 6, y + 5), fill=CONTORNO)
    d.polygon([(x - 3, y + 0), (x - 1, y - 7), (x + 5 + lx, y - 8), (x + 5 + lx, y - 3), (x + 2, y + 0)], fill=clara, outline=CONTORNO)
    d.line((x - 1, y - 2, x + 2, y - 2), fill=escura)
    d.line((x + 5 + lx, y - 4, x + 10, y - 2), fill=CONTORNO); d.line((x + 5 + lx, y - 5, x + 10, y - 3), fill=clara)
    im.putpixel((x + 11, y - 2), pele)
    cx = x + 5 + lx
    d.rectangle((cx - 1, y - 13, cx + 5, y - 8), fill=CONTORNO)
    d.rectangle((cx, y - 12, cx + 4, y - 9), fill=pele)
    d.rectangle((cx - 1, y - 13, cx + 4, y - 11), fill=escura); d.rectangle((cx, y - 13, cx + 3, y - 12), fill=clara)
    d.line((cx + 4, y - 11, cx + 6, y - 11), fill=escura)
    im.putpixel((cx + 3, y - 10), CONTORNO)

def cavalos(pasta):
    corre = Image.open(os.path.join(pasta, 'Horse_Run.png')).convert('RGBA')
    para = Image.open(os.path.join(pasta, 'Horse_Idle.png')).convert('RGBA')
    folha = Image.new('RGBA', (LARG * 8, ALT * 6))
    quadros = [(corre, i) for i in range(6)] + [(para, 0), (para, 12)]
    for linha, (pelo, seda) in enumerate(CAVALOS):
        for col, (origem, i) in enumerate(quadros):
            q = origem.crop((i * 60, 0, i * 60 + 60, 33)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            cel = Image.new('RGBA', (LARG, ALT))
            cel.alpha_composite(pintar(q, pelo), (2, TOPO))
            # o dorso sobe e desce com o galope: o jóquei acompanha a altura dele neste quadro
            y = next(k for k in range(33) if q.getpixel((27, k))[3]) + TOPO
            joquei(cel, 28, y, seda, linha + 1, col > 5)
            folha.alpha_composite(cel, (col * LARG, linha * ALT))
    folha.save(os.path.join(PISTA, 'cavalos.png'))
    folha.crop((LARG, ALT * 2, LARG * 2, ALT * 3)).save(os.path.join(PISTA, 'capa.png')) # capa do salão

def arquibancada():
    """Dois quadros lado a lado de 128×72 (torcida parada e de braço pra cima), que emendam na horizontal."""
    L, A = 128, 72
    folha = Image.new('RGBA', (L * 2, A))
    peles = ['f0b98a', 'c98a5c', '8a5636', 'f7cfa6']
    roupas = ['e2504a', '4f8fe8', 'f2c53d', '46b26b', 'a86be0', 'f08a3c', 'eee6da', '5fc4c0']
    for f in range(2):
        r = random.Random(7)
        im = Image.new('RGBA', (L, A)); d = ImageDraw.Draw(im)
        d.rectangle((0, 12, L, A), fill=cor('3a3350'))
        for fila in range(5):
            base = 25 + fila * 10
            d.rectangle((0, base, L, base + 9), fill=cor('6d6485')); d.line((0, base, L, base), fill=cor('8d84a6')); d.line((0, base + 9, L, base + 9), fill=cor('4d4566'))
            for x in range(1 + (fila % 2) * 3, L - 3, 6):
                if r.random() < .13: r.random(); r.random(); r.random(); continue
                pele, roupa, pula = cor(r.choice(peles)), cor(r.choice(roupas)), r.random() < .5
                y = base - 3 - (1 if (f == 1) == pula else 0)
                d.rectangle((x, y + 3, x + 3, base + 5), fill=roupa); d.rectangle((x, y, x + 3, y + 2), fill=pele); d.line((x, y - 1, x + 3, y - 1), fill=cor(r.choice(['1a1423', '5c2c14', 'd9a05a', '3a3350'])))
                if (f == 1) == pula: d.line((x - 1, y - 1, x - 1, y + 3), fill=pele); d.line((x + 4, y - 1, x + 4, y + 3), fill=pele)
        # telhado listrado, pilares e mureta
        d.rectangle((0, 6, L, 13), fill=cor('b3363f')); d.line((0, 13, L, 13), fill=cor('7a2230')); d.line((0, 6, L, 6), fill=cor('e06a62'))
        for x in range(0, L, 16): d.polygon([(x, 14), (x + 7, 14), (x + 7, 17), (x + 4, 19), (x, 17)], fill=cor('f3ead8')); d.polygon([(x + 8, 14), (x + 15, 14), (x + 15, 17), (x + 12, 19), (x + 8, 17)], fill=cor('c9434a'))
        for x in (10, 74): d.rectangle((x, 14, x + 2, A), fill=cor('d9d0c0')); d.line((x + 2, 14, x + 2, A), fill=cor('9a8fa0'))
        for x in (42, 106):
            d.line((x, 0, x, 6), fill=cor('d9d0c0')); d.polygon([(x + 1, 0), (x + (8 if f else 7), 1 + f), (x + 1, 4)], fill=cor('f2c53d'))
        folha.alpha_composite(im, (f * L, 0))
    folha.save(os.path.join(PISTA, 'arquibancada.png'))

def cenario():
    r = random.Random(3)
    # morros e árvores do fundo, 256×40
    im = Image.new('RGBA', (256, 40)); d = ImageDraw.Draw(im)
    for x, raio in ((20, 30), (90, 38), (170, 34), (230, 28)):
        for desloca in (-256, 0, 256): d.ellipse((x - raio * 2 + desloca, 40 - raio, x + raio * 2 + desloca, 40 + raio), fill=cor('6fae9a'))
    for x in range(0, 256, 11):
        h = r.randint(7, 13); tom = r.choice(['3f8a63', '357a58', '4a9a6d'])
        for desloca in (-256, 0, 256): d.ellipse((x - 8 + desloca, 40 - h, x + 8 + desloca, 40 + h), fill=cor(tom))
    im.save(os.path.join(PISTA, 'arvores.png'))
    # nuvens 256×28
    im = Image.new('RGBA', (256, 28)); d = ImageDraw.Draw(im)
    for x, y, e in ((30, 14, 1), (120, 8, .7), (200, 17, 1.2)):
        for dx, dy, w in ((-12, 2, 9), (0, 0, 12), (12, 3, 8)): d.ellipse((x + dx * e - w * e, y + dy - 5 * e, x + dx * e + w * e, y + dy + 5 * e), fill=cor('f4fbf7'))
        d.rectangle((x - 22 * e, y + 4 * e, x + 21 * e, 27), fill=(0, 0, 0, 0))
    im.save(os.path.join(PISTA, 'nuvens.png'))
    # cerca branca 32×16
    im = Image.new('RGBA', (32, 16)); d = ImageDraw.Draw(im)
    d.rectangle((0, 2, 31, 4), fill=cor('fbf7ee')); d.line((0, 4, 31, 4), fill=cor('b9b0c0')); d.rectangle((0, 8, 31, 9), fill=cor('e8e1d8')); d.line((0, 9, 31, 9), fill=cor('b9b0c0'))
    d.rectangle((14, 0, 17, 15), fill=cor('fbf7ee')); d.line((17, 0, 17, 15), fill=cor('b9b0c0'))
    im.save(os.path.join(PISTA, 'cerca.png'))
    # grama 64×12 e terra 128×112
    im = Image.new('RGBA', (64, 12), cor('58a35a')); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 31, 11), fill=cor('62b062')); d.line((0, 0, 63, 0), fill=cor('7cc673')); d.line((0, 11, 63, 11), fill=cor('3d7a48'))
    for _ in range(26): x, y = r.randrange(64), r.randrange(2, 10); im.putpixel((x, y), cor(r.choice(['7cc673', '4a9250'])))
    im.save(os.path.join(PISTA, 'grama.png'))
    im = Image.new('RGBA', (128, 112), cor('c08a58')); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 127, 2), fill=cor('8f5f3c'))
    for _ in range(330):
        x, y, w = r.randrange(128), r.randrange(4, 111), r.randint(1, 5)
        for i in range(w): im.putpixel(((x + i) % 128, y), cor(r.choice(['b07c4c', 'cf9b68', 'b07c4c', 'a8744a'])))
    im.save(os.path.join(PISTA, 'terra.png'))
    # poeira 4 quadros de 8×8
    im = Image.new('RGBA', (32, 8)); d = ImageDraw.Draw(im)
    for f, (raio, a) in enumerate(((1, 230), (2, 200), (3, 140), (3, 70))): d.ellipse((f * 8 + 4 - raio, 4 - raio, f * 8 + 4 + raio - 1, 4 + raio - 1), fill=cor('e6c396', a))
    im.save(os.path.join(PISTA, 'poeira.png'))

def dados(pasta):
    """Uma folha só, 32×32: linha 0 com os 10 quadros do rolar e linha 1 com as faces 1 a 6."""
    rola, faces = (Image.open(os.path.join(pasta, n)).convert('RGBA') for n in ('roll.png', 'res.png'))
    folha = Image.new('RGBA', (320, 64))
    for i in range(10): folha.alpha_composite(rola.crop(((i % 2) * 32, i // 2 * 32, (i % 2) * 32 + 32, i // 2 * 32 + 32)), (i * 32, 0))
    for face in range(6):
        folha.alpha_composite(faces.crop((32, face * 32, 64, face * 32 + 32)), (face * 32, 32))
    # Marfim com contorno vermelho-escuro: branco puro some no feltro claro e ofusca no escuro.
    p = folha.load()
    for y in range(folha.height):
        for x in range(folha.width):
            c = p[x, y]
            if not c[3]: continue
            luz = sum(c[:3]) / 765
            p[x, y] = cor('4a1420') if luz < .35 else tuple(int(b * luz) for b in (255, 247, 230)) + (255,)
    borda = folha.copy(); b = borda.load()
    for y in range(folha.height):
        for x in range(folha.width):
            if p[x, y][3]: continue
            cx, cy = x // 32, y // 32
            if any(0 <= x + dx < folha.width and 0 <= y + dy < folha.height and (x + dx) // 32 == cx and (y + dy) // 32 == cy and p[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): b[x, y] = cor('4a1420')
    borda.save(os.path.join(DADOS, 'dados.png'))
    # Capa do salão: um dado rolando e outro parado
    capa = Image.new('RGBA', (60, 40))
    capa.alpha_composite(borda.crop((192, 0, 224, 32)), (0, 6)); capa.alpha_composite(borda.crop((160, 32, 192, 64)), (28, 0))
    capa.save(os.path.join(DADOS, 'capa.png'))

if __name__ == '__main__':
    os.makedirs(PISTA, exist_ok=True); os.makedirs(DADOS, exist_ok=True)
    cavalos(sys.argv[1]); arquibancada(); cenario(); dados(sys.argv[2])
