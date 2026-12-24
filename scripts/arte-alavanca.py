#!/usr/bin/env python3
"""Desenha a máquina da alavanca (7-7-7) do painel do cassino em public/cassino/alavanca/.
Mesma madeira, latão e contorno das mesas (arte-boteco.py). A tela mostra tudo em 2×, então todo
pixel aqui tem o mesmo tamanho. A máquina velha é a mesma peça antes da reforma do boteco.
Uso: python3 scripts/arte-alavanca.py   (precisa do Pillow)"""
import importlib.util, os
from PIL import Image, ImageDraw
AQUI = os.path.dirname(os.path.abspath(__file__))
_m = importlib.util.spec_from_file_location('boteco', os.path.join(AQUI, 'arte-boteco.py'))
B = importlib.util.module_from_spec(_m); _m.loader.exec_module(B)
K, cx, nova = B.K, B.cx, B.nova
SAI = os.path.join(os.path.dirname(AQUI), 'public/cassino/alavanca'); os.makedirs(SAI, exist_ok=True)
def salvar(i, n): i.save(os.path.join(SAI, n + '.png'), optimize=True)
def apaga(i, pts):
    for p in pts: i.putpixel(p, (0, 0, 0, 0))
def moldura(d, x, y, w, h, b, l, s):
    cx(d, x, y, w, h, K); cx(d, x + 1, y + 1, w - 2, h - 2, b); cx(d, x + 1, y + 1, w - 2, 1, l); cx(d, x + 1, y + 1, 1, h - 2, l)
    cx(d, x + 1, y + h - 2, w - 2, 1, s); cx(d, x + w - 2, y + 2, 1, h - 3, s)
def rebite(d, x, y, l, s): cx(d, x, y, 2, 2, l); d.point((x + 1, y + 1), s)

W, H = 92, 92
JANELAS = [(8 + k * 26, 24, 24, 30) for k in range(3)]   # tem que bater com .ck-slot-janela no CSS

def maquina(velha):
    i, d = nova(W, H)
    mb, ml, ms = ('#6d4433', '#8d5f45', '#452730') if velha else ('#8e2f45', '#b34a5c', '#5e1d30')
    ab, al, as_ = ('#8a7a62', '#b5a585', '#574a3d') if velha else ('#e59a2a', '#fee761', '#9a5a1c')
    # corpo com tábuas em pé e friso de latão
    cx(d, 1, 17, 90, 63, K); cx(d, 2, 18, 88, 61, mb); cx(d, 2, 18, 88, 1, ml); cx(d, 2, 18, 1, 61, ml); cx(d, 88, 18, 2, 61, ms)
    for x in range(12, 88, 11): cx(d, x, 58, 1, 20, ms); cx(d, x + 1, 58, 1, 20, ml if x % 2 else mb)
    cx(d, 2, 77, 88, 2, ms)
    # moldura dos rolos
    moldura(d, 4, 20, 84, 38, ab, al, as_)
    for x in (6, 84): rebite(d, x, 21, al, as_); rebite(d, x, 54, al, as_)
    for x, y, w, h in JANELAS:
        cx(d, x - 1, y - 1, w + 2, h + 2, K); cx(d, x, y, w, h, '#e6d3ae' if velha else '#f6e7c8')
        som = ['#8f7a5c', '#b8a27d', '#d3bf98'] if velha else ['#a88a64', '#d0b48a', '#e8d3ac']
        for k, c in enumerate(som): cx(d, x, y + k, w, 1, c); cx(d, x, y + h - 1 - k, w, 1, c)
        cx(d, x, y, 1, h, som[1]); cx(d, x + w - 1, y, 1, h, som[1])
    # setas da linha do prêmio
    for k in range(3): cx(d, 5 + k // 2, 37 + k, 1, 5 - 2 * k, '#e43b44'); cx(d, 86 - k // 2, 37 + k, 1, 5 - 2 * k, '#e43b44')
    # visor do ganho
    cx(d, 13, 61, 66, 14, K); cx(d, 14, 62, 64, 12, as_); cx(d, 14, 62, 64, 1, al); cx(d, 15, 63, 62, 10, K); cx(d, 16, 64, 60, 8, '#1c2b22')
    # bandeja de moedas
    moldura(d, 5, 79, 82, 11, ab, al, as_); cx(d, 11, 82, 70, 6, K); cx(d, 12, 83, 68, 4, '#2a1a1f')
    if not velha:
        for x, y in ((20, 84), (25, 85), (31, 84), (52, 85), (57, 84), (63, 85), (68, 84)): cx(d, x, y, 5, 3, '#9a5a1c'); cx(d, x, y, 5, 2, '#feae34'); cx(d, x + 1, y, 2, 1, '#fee761')
    else: cx(d, 40, 85, 5, 2, '#9a5a1c'); cx(d, 41, 85, 2, 1, '#feae34')
    for x in (3, 81): cx(d, x, 89, 8, 3, K); cx(d, x + 1, 89, 6, 2, as_)
    # letreiro
    t = 1 if velha else 0
    moldura(d, 11, 1 + t, 70, 18, ab, al, as_); cx(d, 15, 5 + t, 62, 10, K); cx(d, 16, 6 + t, 60, 8, '#3a2620' if velha else '#5e1d30')
    luz = 0
    for x in list(range(14, 78, 6)):
        for y in (3 + t, 16 + t):
            luz += 1; acesa = not velha or luz % 5 == 0
            cx(d, x, y, 2, 1, '#ffffff' if acesa else '#574a3d'); d.point((x + 1, y), '#fee761' if acesa else '#452730')
    if velha:  # fita, lasca, prego no lugar do rebite e uma tábua trocada
        cx(d, 24, 59, 10, 19, '#8d6a4a'); cx(d, 24, 59, 1, 19, K); cx(d, 33, 59, 1, 19, K); cx(d, 13, 61, 66, 14, K); cx(d, 14, 62, 64, 12, as_); cx(d, 15, 63, 62, 10, K); cx(d, 16, 64, 60, 8, '#1c2b22')
        for k in range(12): cx(d, 62 + k, 19 + k // 3, 1, 3, '#c0cbdc' if k % 3 else '#8b9bb4')
        d.line([68, 24, 72, 32, 70, 38, 75, 46], fill='#8f7a5c'); apaga(i, [(1, 17), (2, 17), (1, 18), (90, 79), (89, 79)]); cx(d, 2, 30, 2, 5, ms)
    apaga(i, [(1, 17), (90, 17), (11, 1 + t), (80, 1 + t)])
    salvar(i, 'maquina-velha' if velha else 'maquina')

def alavanca():
    """4 quadros de 16×52: em cima, descendo, embaixo, voltando."""
    i, d = nova(64, 52)
    for q, topo in enumerate((0, 16, 32, 10)):
        x, base = q * 16, 42
        cx(d, x + 5, topo + 6, 6, max(4, base - topo), K); cx(d, x + 6, topo + 6, 4, max(3, base - topo - 1), '#8b9bb4'); cx(d, x + 6, topo + 6, 2, max(3, base - topo - 1), '#e6edf6')
        cx(d, x + 3, 44, 10, 8, K); cx(d, x + 4, 45, 8, 6, '#566379'); cx(d, x + 4, 45, 8, 2, '#8b9bb4')
        cx(d, x + 3, topo, 10, 12, K); cx(d, x + 2, topo + 1, 12, 10, K); cx(d, x + 4, topo + 1, 8, 10, '#e43b44'); cx(d, x + 3, topo + 2, 10, 8, '#e43b44')
        cx(d, x + 4, topo + 8, 8, 3, '#a22633'); cx(d, x + 5, topo + 2, 3, 2, '#f6b5b0'); cx(d, x + 4, topo + 4, 1, 2, '#f6757a')
    salvar(i, 'alavanca')

COR = {'k': K, 'r': '#e43b44', 'R': '#a22633', 'l': '#f6757a', 'w': '#ffffff', 'y': '#fee761', 'o': '#feae34', 'O': '#c4681c',
       'e': '#63c74d', 'E': '#3e8948', 'd': '#26483b', 'n': '#743f39', 's': '#f6e7c8'}
# 20×20. O 7 tem o corte reto dos números do jogo (Jersey 20).
SIMB = {
 'sete': ['....................', '..kkkkkkkkkkkkkkkk..', '..kyyyyyyyyyyyyyyk..', '..kyllllllllllllok..', '..kylrrrrrrrrrrrok..', '..kylrrrrrrrrrrrok..', '..kyooookylrrrrrok..',
          '..kkkkkkkylrrrrook..', '.......kylrrrrRok...', '.......kylrrrRok....', '......kylrrrrRok....', '......kylrrrRok.....', '.....kylrrrrRok.....', '.....kylrrrRok......',
          '....kylrrrrRok......', '....kylrrrRok.......', '....kyoooooOk.......', '....kkkkkkkkk.......', '....................', '....................'],
 'cereja': ['...........kkkkkk...', '..........keeeeeEk..', '.........kkeeeeEEk..', '........knkkEEEEk...', '.......knkknkkkk....', '......knk..knk......', '.....knk....knk.....',
            '....knk.....knk.....', '..kkkkkk....knk.....', '.krrrrrrk.kkkkkkk...', 'krlwrrrrRkrrrrrrrk..', 'krwrrrrrRkrlwrrrrRk.', 'krrrrrrrRkrwrrrrrRk.', 'krrrrrrRRkrrrrrrrRk.',
            '.kRrrRRRkkrrrrrrRRk.', '..kkkkkk..kRrrRRRk..', '...........kkkkkk...', '....................', '....................', '....................'],
 'limao': ['....................', '...........kkkkk....', '..........keeeEk....', '.........kkeEEk.....', '......kkkkkkkk......', '....kkyyyyyyyokk....', '...kyyyyyyyyyyook...',
           '..kyywwyyyyyyyyook..', '..kywwyyyyyyyyyoook.', '.kkywyyyyyyyyyyoookk', 'kyyyyyyyyyyyyyyooook', 'kkyyyyyyyyyyyyyooOkk', '.kkyyyyyyyyyyyoooOk.', '..kyyyyyyyyyyooOOk..',
           '...kooyyyyyyooOOk...', '....kkoooooOOOkk....', '......kkkkkkkk......', '....................', '....................', '....................'],
 'sino': ['.........kk.........', '........kyyk........', '.......kkkkkk.......', '.....kkyyyyookk.....', '....kyywyyyyoook....', '....kywwyyyyoook....', '....kywyyyyyoook....',
          '...kyywyyyyyyoook...', '...kyywyyyyyyoook...', '...kyyyyyyyyyoook...', '...kyyyyyyyyyoook...', '..kyyyyyyyyyyyoook..', '..kyyyyyyyyyyyoook..', '.kkkkkkkkkkkkkkkkkk.',
          '.kyyyyyyyyyyyyooook.', '.kkkkkkkkkkkkkkkkkk.', '.......kOOOOk.......', '........kkkk........', '....................', '....................'],
}
LETRA = {'B': ['www.', 'w..w', 'www.', 'w..w', 'w..w', 'www.'], 'A': ['.ww.', 'w..w', 'w..w', 'wwww', 'w..w', 'w..w'], 'R': ['www.', 'w..w', 'w..w', 'www.', 'w.w.', 'w..w']}
def simbolos():
    prontos = {}
    for nome, linhas in SIMB.items():
        i, _ = nova(20, 20)
        for y, l in enumerate(linhas):
            assert len(l) == 20, (nome, y, len(l))
            for x, c in enumerate(l):
                if c != '.': i.putpixel((x, y + 1 if y < 19 else y), tuple(int(COR[c][j:j + 2], 16) for j in (1, 3, 5)) + (255,))
        prontos[nome] = i
    i, d = nova(20, 20)
    B_ = ('#e59a2a', '#fee761', '#9a5a1c'); moldura(d, 0, 4, 20, 13, *B_); cx(d, 2, 6, 16, 9, K); cx(d, 3, 7, 14, 7, '#2b2233')
    for k, l in enumerate('BAR'):
        for y, lin in enumerate(LETRA[l]):
            for x, c in enumerate(lin):
                if c == 'w': d.point((3 + k * 5 + x, 8 + y - 0), '#ffffff')
    prontos['bar'] = i
    for n, im in prontos.items(): salvar(im, n)
    # tira do rolo girando: os símbolos um embaixo do outro, borrados na vertical, em laço
    ordem = ['sete', 'limao', 'sino', 'bar', 'cereja']; tira = Image.new('RGBA', (24, 120), (0, 0, 0, 0))
    for k, n in enumerate(ordem):
        im = prontos[n]
        for dy, a in ((-3, 70), (3, 70), (0, 170)):
            c = im.copy(); c.putalpha(im.getchannel('A').point(lambda v, a=a: a if v else 0))
            for y0 in (k * 24 + 2 + dy, k * 24 + 2 + dy - 120, k * 24 + 2 + dy + 120):
                if -20 < y0 < 120: tira.alpha_composite(c.crop((0, max(0, -y0), 20, 20)), (2, max(0, y0)))
    salvar(tira, 'tira')

def ganhou():
    """Faixa do 7-7-7: três setes numa fita de latão."""
    i, d = nova(74, 26)
    for x in (0, 60): cx(d, x, 8, 14, 15, K); cx(d, x + 1, 9, 12, 13, '#6a2135')
    for k in range(5): apaga(i, [(x, 15 + s * k) for s in (-1, 1) for x in list(range(0, 5 - k)) + list(range(69 + k, 74))])
    moldura(d, 7, 0, 60, 24, '#e59a2a', '#fee761', '#9a5a1c'); cx(d, 10, 3, 54, 18, K); cx(d, 11, 4, 52, 16, '#8e2f45')
    s = Image.open(os.path.join(SAI, 'sete.png')).crop((2, 2, 18, 19)).resize((16, 17), Image.NEAREST)
    for k in range(3): i.alpha_composite(s.crop((0, 0, 16, 17)), (12 + k * 17, 3))
    salvar(i, 'ganhou')

if __name__ == '__main__':
    maquina(False); maquina(True); alavanca(); simbolos(); ganhou()
