#!/usr/bin/env python3
"""Peças do menu lateral da fazenda em public/cassino/ui/: os cartões de madeira (os do cassino são de feltro
verde) e o ícone do botão que liga o menu. Mesmas fatias de 6 px dos outros cartões.
Uso: python3 scripts/arte-painel-fazenda.py   (precisa do Pillow)"""
import os
from PIL import Image, ImageDraw

SAI = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/cassino/ui')
TINTA = '#120e16'
def salvar(i, n): i.save(os.path.join(SAI, n + '.png'), optimize=True)

# contorno, brilho em cima e à esquerda, aro, sombra embaixo e à direita, miolo; cantos comidos em 1 px
def cartao(nome, luz, aro, sombra, miolo, veio=None, prego=None):
    i = Image.new('RGBA', (24, 24)); d = ImageDraw.Draw(i)
    d.rectangle((0, 0, 23, 23), TINTA)
    d.rectangle((1, 1, 22, 22), aro)
    d.line((1, 1, 22, 1), luz); d.line((1, 1, 1, 22), luz)
    d.line((1, 22, 22, 22), sombra); d.line((22, 2, 22, 22), sombra)
    d.rectangle((3, 3, 20, 20), miolo)
    if veio: d.line((3, 3, 20, 3), veio)
    if prego:
        for x, y in ((2, 2), (21, 2), (2, 21), (21, 21)): i.putpixel((x, y), prego)
    for x, y in ((0, 0), (23, 0), (0, 23), (23, 23)): i.putpixel((x, y), (0, 0, 0, 0))
    salvar(i, nome)

rgb = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)) + (255,)
cartao('card-faz', '#8a5a30', '#5f3b1c', '#3a2210', '#33210f', '#291a0b', rgb('#b98a4e'))
cartao('card-faz-pode', '#c7e278', '#5fa83a', '#2f6420', '#3b2812', '#2f1f0d', rgb('#f3f7b0'))
cartao('card-faz-claro', '#e9c894', '#c2935a', '#8a5f31', '#fdf5e2', '#f0e2c4', rgb('#7a4b23'))
cartao('card-faz-pode-claro', '#d6ee93', '#6cb043', '#3a7327', '#fffbea', '#eef0cd', rgb('#2f6420'))
# quadro-negro da venda: onde ficam as coins
cartao('card-lousa', '#a26a37', '#7a4b23', '#45270f', '#15211b', '#0f1914', rgb('#e0b868'))

# Ícone: a tela com o menu do lado
i = Image.new('RGBA', (16, 16)); d = ImageDraw.Draw(i)
d.rectangle((1, 2, 14, 13), TINTA)
d.rectangle((2, 3, 8, 12), '#7fb84e'); d.line((2, 3, 8, 3), '#a9d874')
d.rectangle((3, 8, 5, 10), '#d9483b'); d.point((4, 7), '#7a6a58')
d.rectangle((10, 3, 13, 12), '#b87c44'); d.line((10, 3, 13, 3), '#e0b868')
for y in (5, 7, 9, 11): d.line((11, y, 12, y), '#fff1cf')
salvar(i, 'ic-painel')
