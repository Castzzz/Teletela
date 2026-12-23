#!/usr/bin/env python3
"""Sapato de cartas e bandeja de fichas da mesa de bacará, em pixel art (desenhados aqui).
Uso: python3 scripts/arte-bacara.py"""
from pathlib import Path
from PIL import Image, ImageDraw
RAIZ = Path(__file__).resolve().parent.parent / 'public'
PRETO = (20, 14, 30)

def sapato():
    """Caixa de acrílico escuro vista de cima e de lado, com a próxima carta saindo pela frente."""
    i = Image.new('RGBA', (60, 44)); d = ImageDraw.Draw(i)
    d.polygon([(14, 2), (57, 2), (57, 30), (14, 30)], PRETO)                 # tampo
    d.polygon([(16, 4), (55, 4), (55, 28), (16, 28)], (58, 52, 78))
    d.rectangle((20, 8, 51, 24), (32, 27, 46))                              # abertura: as cartas de pé
    for x in range(22, 51, 2):
        d.line((x, 9, x, 23), (235, 237, 233) if x % 4 else (168, 181, 178))
    d.rectangle((44, 9, 50, 23), (165, 48, 48)); d.line((44, 9, 44, 23), (207, 87, 60))  # carta de corte
    d.polygon([(14, 30), (57, 30), (57, 40), (14, 40)], PRETO)              # lateral
    d.rectangle((16, 31, 55, 38), (40, 34, 56)); d.line((16, 31, 55, 31), (98, 90, 122))
    d.polygon([(14, 2), (3, 14), (3, 40), (14, 40)], PRETO)                 # frente inclinada
    d.polygon([(13, 6), (5, 15), (5, 38), (13, 38)], (76, 69, 99))
    d.rectangle((0, 24, 9, 37), PRETO); d.rectangle((1, 25, 8, 36), (235, 237, 233))     # a próxima carta
    d.rectangle((3, 27, 6, 34), (165, 48, 48))
    i.save(RAIZ / 'bacara' / 'sapato.png', optimize=True)

def bandeja():
    """Bandeja do crupiê: uma canaleta por cor, com as fichas deitadas de lado."""
    cores = ['vermelha', 'azul', 'roxa', 'verde', 'preta', 'amarela', 'rosa', 'laranja', 'branca', 'ciano']
    i = Image.new('RGBA', (8 * len(cores) + 6, 34)); d = ImageDraw.Draw(i)
    d.rectangle((0, 0, i.width - 1, 33), PRETO)
    d.rectangle((1, 1, i.width - 2, 32), (122, 72, 65)); d.rectangle((2, 2, i.width - 3, 31), (52, 32, 38))
    for n, cor in enumerate(cores):
        ficha = Image.open(RAIZ / 'fichas' / f'{cor}-1.png').convert('RGBA')
        tons = [c for _, c in sorted(ficha.getcolors(), reverse=True) if c[3] and c[:3] != PRETO][:2]
        x = 4 + n * 8
        d.rectangle((x - 1, 3, x + 6, 30), PRETO)
        for y in range(4 + (n * 5) % 7, 30, 3):                            # cada cor com um tanto de fichas
            d.rectangle((x, y, x + 5, y + 1), tons[0]); d.rectangle((x + 2, y, x + 3, y + 1), tons[1])
    i.save(RAIZ / 'bacara' / 'bandeja.png', optimize=True)

(RAIZ / 'bacara').mkdir(exist_ok=True)
sapato(); bandeja()
