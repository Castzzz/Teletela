#!/usr/bin/env python3
# Folha dos gatos da tela parada, a partir do "Pet Cats Pack" do LuizMelo
# (luizmelo.itch.io/pet-cat-pack, CC0: uso comercial e modificação livres, sem crédito obrigatório).
# Junta as animações dos 6 gatos numa folha só (uma linha por gato), recortada no menor
# retângulo que cabe todos os quadros, com os pés na última linha. O resultado vai pra
# public/cassino-local/ocioso/gatos.png (fora do git, vai no instalador, igual à aranha).
#   python3 scripts/gato-sprite.py <pasta "Pet Cats Pack" extraída>
import sys
from pathlib import Path
from PIL import Image

QUADRO = 50
# Ordem e quantidade de quadros: tem que bater com ANIM em public/ocioso-gato.js.
ANIM = [('Walk', 8), ('Run', 8), ('Laying', 8), ('Sitting', 1), ('Licking 1', 5), ('Stretching', 13),
        ('Sleeping1', 1), ('Sleeping2', 1), ('Idle', 10)]
GATOS = 6


def abrir(pasta, gato, nome):
    for n in (nome, nome.replace(' ', '%20')):
        f = pasta / f'Cat-{gato}' / f'Cat-{gato}-{n}.png'
        if f.exists():
            return Image.open(f).convert('RGBA')
    raise SystemExit(f'faltou Cat-{gato}-{nome}.png')


def main():
    pasta = Path(sys.argv[1])
    quadros = {}
    caixa = [QUADRO, QUADRO, 0, 0]
    for g in range(1, GATOS + 1):
        for nome, n in ANIM:
            folha = abrir(pasta, g, nome)
            for i in range(n):
                q = folha.crop((i * QUADRO, 0, (i + 1) * QUADRO, QUADRO))
                quadros[g, nome, i] = q
                b = q.getbbox()
                if b:
                    caixa = [min(caixa[0], b[0]), min(caixa[1], b[1]), max(caixa[2], b[2]), max(caixa[3], b[3])]
    l, t, r, b = caixa
    w, h = r - l, b - t
    total = sum(n for _, n in ANIM)
    saida = Image.new('RGBA', (w * total, h * GATOS))
    for g in range(1, GATOS + 1):
        col = 0
        for nome, n in ANIM:
            for i in range(n):
                saida.paste(quadros[g, nome, i].crop(caixa), (col * w, (g - 1) * h))
                col += 1
    destino = Path(__file__).resolve().parent.parent / 'public/cassino-local/ocioso/gatos.png'
    saida.save(destino, optimize=True)
    print(f'{destino}: célula {w}x{h}, {total} colunas, {GATOS} gatos')


main()
