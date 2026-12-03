# Gera o Tratador (5.2) recolorindo só a roupa do fazendeiro da VectoRaith:
# azul (macacão) vira verde-oliva e vermelho (camisa) vira mostarda; pele e cabelo ficam.
# Uso: python3 -I scripts/tratador-sprite.py public/cassino-local/fazenda
import colorsys, sys
from pathlib import Path
from PIL import Image

pasta = Path(sys.argv[1])
for nome in ('andar', 'enxada'):
    im = Image.open(pasta / f'fazendeiro-{nome}.png').convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < .25: continue
            if .5 < h < .75: h, s = .23, s * .75          # azul -> verde-oliva
            elif h > .94 or h < .02: h = .12               # vermelho -> mostarda
            else: continue
            r, g, b = (round(c * 255) for c in colorsys.hsv_to_rgb(h, s, v))
            px[x, y] = (r, g, b, a)
    im.save(pasta / f'tratador-{nome}.png')
