#!/usr/bin/env python3
"""Desenha o letreiro do popup da temporada em public/temporada/<número>/ (nome.png e numero.png; na 2, também o sol).
Letra Jersey 20 em pixel, com faixas de cor, brilho, contorno e lateral; a tela mostra em 3×.
Temporada nova: acrescente as cores dela em CORES e rode de novo.
Uso: python3 scripts/letreiro-temporada.py 2   (precisa do Pillow)"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# face: faixas de cima pra baixo; brilho: fio de luz no topo; lado: a grossura da letra; fora: contorno
CORES = {
    2: dict(nome=dict(face=['#fff6cf', '#ffe78a', '#fec94a', '#f0a02e'], brilho='#ffffff', lado=['#a8501f', '#7a3219'], fora='#2a1020'),
            numero=dict(face=['#ff8f7a', '#ee5350', '#d8343f', '#b3243a'], brilho='#ffd9c2', lado=['#6f1a30', '#4c1226'], fora='#2a1020')),
}

def mascara(texto, escala):
    fonte = ImageFont.truetype(os.path.join(RAIZ, 'public/fonts/jersey/jersey-20-latin.woff2'), 20)
    i = Image.new('1', (len(texto) * 14 + 8, 30)); d = ImageDraw.Draw(i); d.fontmode = '1'; d.text((2, 2), texto, 1, font=fonte)
    i = i.crop(i.getbbox())
    return i.resize((i.width * escala, i.height * escala), 0)

def letreiro(texto, escala, fundo, cor):
    m = mascara(texto, escala); w, h = m.size; B = 2                      # B: contorno
    cheio = {(x, y) for x in range(w) for y in range(h) if m.getpixel((x, y))}
    # a lateral desce da letra; dentro de um vão (o buraco do P, do O) ela é mais rasa, senão tapa o vão
    def desce(x, y): return 2 if any((x, y + k) in cheio for k in range(1, 7 * escala)) else fundo
    lado = {}
    for x, y in cheio:
        if (x, y + 1) not in cheio:
            for k in range(1, desce(x, y) + 1): lado[x, y + k] = k
    tudo = cheio | set(lado)
    sai = Image.new('RGBA', (w + 2 * B, h + fundo + 2 * B), (0, 0, 0, 0))
    def p(x, y, c): sai.putpixel((x + B, y + B), tuple(int(c[k:k + 2], 16) for k in (1, 3, 5)) + (255,))
    for x, y in tudo:
        for dx in range(-B, B + 1):
            for dy in range(-B, B + 1):
                if abs(dx) + abs(dy) <= B + 1: p(x + dx, y + dy, cor['fora'])
    for (x, y), k in lado.items(): p(x, y, cor['lado'][0 if k <= (fundo + 1) // 2 else 1])
    faces = cor['face']; n = len(faces)
    for x, y in cheio:
        f = y * n / h; k = int(f)
        # troca de faixa em xadrez, como no céu do fundo
        if f - k > 1 - 2.2 * n / h and k + 1 < n and (x + y) % 2: k += 1
        p(x, y, faces[k])
        if (x, y - 1) not in cheio: p(x, y, cor['brilho'])
    return sai

def cena_2(pasta):
    """O sol grande da temporada 2 e a máscara do morro, tirada do próprio fundo da fazenda (1 pixel da arte = 4 do arquivo)."""
    R = 40; sol = Image.new('RGBA', (2 * R, 2 * R))
    for y in range(2 * R):
        for x in range(2 * R):
            d = ((x - R + .5) ** 2 + (y - R + .5) ** 2) ** .5
            if d > R - .5 or (d > R - 6 and (x + y) % 2) or (d > R - 3 and (x % 2 or y % 2)): continue
            sol.putpixel((x, y), (255, 240, 184, 255) if d < R - 7 and x + y < 2 * R + 14 else (255, 224, 138, 255))
    sol.save(os.path.join(pasta, 'sol.png'), optimize=True)
    fundo = Image.open(os.path.join(RAIZ, 'public/colheita/fundo.png')).convert('RGB').resize((480, 270), 0)
    X, Y, W, H = 62, 62, 100, 84                                          # igual ao .tmp-sol do CSS
    mascara = Image.new('RGBA', (W, H))
    for x in range(W):
        for y in range(H):
            if fundo.getpixel((X + x, Y + y)) in ((169, 121, 128), (143, 101, 119)): break
            mascara.putpixel((x, y), (255, 255, 255, 255))
    mascara.save(os.path.join(pasta, 'horizonte.png'), optimize=True)

if __name__ == '__main__':
    n = int(sys.argv[1]); cor = CORES[n]
    pasta = os.path.join(RAIZ, 'public/temporada', str(n)); os.makedirs(pasta, exist_ok=True)
    for nome, i in (('nome', letreiro('TEMPORADA', 2, 5, cor['nome'])), ('numero', letreiro(str(n), 6, 6, cor['numero']))):
        i.save(os.path.join(pasta, nome + '.png'), optimize=True); print(nome, i.size)
    if n == 2: cena_2(pasta)
