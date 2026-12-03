"""Cenário da Colheita com o celeiro do pacote VectoRaith (que não pode ir pro git).
Lê public/colheita/campo.png (no git) e grava em public/cassino-local/colheita/campo.png
(vai só no instalador). Sem esse arquivo, o CSS cai no campo.png original.
Uso: python3 -I scripts/celeiro-colheita.py public/colheita/campo.png public/cassino-local/fazenda/celeiro.png public/cassino-local/colheita/campo.png box"""
import sys
from PIL import Image, ImageEnhance
campo_p, celeiro_p, saida, modo = sys.argv[1:5]
campo = Image.open(campo_p).convert('RGBA')
# apaga o celeiro antigo: cada metade da linha repete o céu/morro do lado dela
# (o meio fica atrás do celeiro novo); depois devolve o silo original
orig = campo.copy()
x0, x1, y0, y1 = 404, 476, 118, 206
for y in range(y0, y1):
    a, b = campo.getpixel((x0, y)), campo.getpixel((x1, y))
    for x in range(x0 + 1, x1):
        campo.putpixel((x, y), a if x < 436 else b)
campo.paste(orig.crop((461, 150, 476, 195)), (461, 150))
cel = Image.open(celeiro_p).convert('RGBA')
w, h = 64, 73
cel = cel.resize((w, h), Image.Resampling.BOX if modo == 'box' else Image.Resampling.NEAREST)
cel.putalpha(cel.getchannel('A').point(lambda v: 255 if v >= 128 else 0))
# luz de fim de tarde: menos saturado e puxado pro tom quente do cenário
rgb = ImageEnhance.Color(cel.convert('RGB')).enhance(0.75)
rgb = ImageEnhance.Brightness(rgb).enhance(0.88)
quente = Image.new('RGB', (w, h), (255, 214, 170))
rgb = Image.blend(rgb, Image.composite(quente, rgb, Image.new('L', (w, h), 255)), 0.12)
cel = Image.merge('RGBA', (*rgb.split(), cel.getchannel('A')))
campo.alpha_composite(cel, (436 - w // 2, 206 - h))
campo.save(saida)
