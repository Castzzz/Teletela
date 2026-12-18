#!/usr/bin/env python3
# Folha da aranha da tela parada, a partir do pacote "Fiery Spider + Free Top Down" do Engvee
# (engvee.itch.io/animated-isometric-yellow-spider, grátis, uso livre e modificação permitida).
# Usa a vista de cima (gira pra qualquer direção no canvas), recolore em caramelo e junta
# Walk (20) + Idle (20) numa folha só. O resultado fica em public/cassino-local/ocioso/
# (fora do git, vai no instalador) porque a licença não fala de redistribuir os arquivos.
#   python3 scripts/aranha-sprite.py <pasta TOP-DOWN extraída do "FREE TOP-DOWN.zip">
import sys
from pathlib import Path
from PIL import Image, ImageOps

CELULA = 112  # 2× o tamanho na tela, pra ficar nítida em monitor com escala
COLUNAS = 10
# A aranha ocupa (60..198, 49..218) dos quadros de 256: recorte quadrado no centro do corpo.
RECORTE = (38, 40, 218, 220)
# Escuro → claro, como a aranha do print do dono.
TONS = [(0, (25, 12, 4)), (0.4, (138, 72, 30)), (0.75, (214, 140, 72)), (1, (252, 220, 170))]


def tabela():
    lut = []
    for canal in range(3):
        for v in range(256):
            x = v / 255
            for (p0, c0), (p1, c1) in zip(TONS, TONS[1:]):
                if p0 <= x <= p1:
                    t = (x - p0) / (p1 - p0)
                    lut.append(round(c0[canal] + (c1[canal] - c0[canal]) * t))
                    break
    return lut


def main():
    raiz = Path(sys.argv[1]) / '256x256'
    destino = Path(__file__).resolve().parent.parent / 'public' / 'cassino-local' / 'ocioso'
    destino.mkdir(parents=True, exist_ok=True)
    quadros = sorted((raiz / 'Walk').glob('*.png')) + sorted((raiz / 'Idle').glob('*.png'))
    assert len(quadros) == 40, len(quadros)
    lut = tabela()
    linhas = -(-len(quadros) // COLUNAS)
    folha = Image.new('RGBA', (CELULA * COLUNAS, CELULA * linhas))
    for i, arq in enumerate(quadros):
        im = Image.open(arq).convert('RGBA').crop(RECORTE)
        cinza = ImageOps.grayscale(im)
        cor = Image.merge('RGB', [cinza] * 3).point(lut).convert('RGBA')
        cor.putalpha(im.getchannel('A'))
        folha.paste(cor.resize((CELULA, CELULA), Image.LANCZOS), ((i % COLUNAS) * CELULA, (i // COLUNAS) * CELULA))
    folha.save(destino / 'aranha.png', optimize=True)
    (destino / 'LICENCA.txt').write_text(
        'aranha.png: recolorida e recortada do "Animated Isometric Fiery Spider + Free Top Down" do Engvee\n'
        '(https://engvee.itch.io/animated-isometric-yellow-spider). Pacote grátis; o autor permite uso em\n'
        'projetos comerciais e não comerciais e modificação. Gerada por scripts/aranha-sprite.py.\n'
        'Fica fora do git (o repositório é público); vai no instalador.\n', encoding='utf8')
    print(destino / 'aranha.png', folha.size)


if __name__ == '__main__':
    main()
