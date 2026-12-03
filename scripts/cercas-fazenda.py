"""Gera as cercas do galinheiro e do curral em tamanhos maiores a partir de
cerca-fundo.png / cerca-frente.png (112×47, peças do pacote VectoRaith, fora do git).
A cerca repete a cada 8 px, então dá pra esticar sem desenhar nada novo.
Também faz as placas da padaria e do laticínio.
Uso: python3 -I scripts/cercas-fazenda.py public/cassino-local/fazenda public/cassino"""
import sys
from PIL import Image

pasta = sys.argv[1]
fundo = Image.open(f'{pasta}/cerca-fundo.png').convert('RGBA')
frente = Image.open(f'{pasta}/cerca-frente.png').convert('RGBA')
TAMANHOS = {'galinheiro': (128, 55), 'curral': (176, 71)}  # largura 112+8n, altura 47+8n

def esticar_fundo(w, h):
    # 9 fatias: canto 8 px, meio repete a cada 8 px (na largura e na altura)
    out = Image.new('RGBA', (w, h))
    xs = [(0, 0, 8)] + [(x, 8, 16) for x in range(8, w - 8, 8)] + [(w - 8, 104, 112)]
    ys = [(0, 0, 20)] + [(y, 20, 28) for y in range(20, h - 19, 8)] + [(h - 19, 28, 47)]
    for dx, x0, x1 in xs:
        for dy, y0, y1 in ys:
            out.alpha_composite(fundo.crop((x0, y0, x1, y1)), (dx, dy))
    return out

def esticar_frente(w, h):
    out = Image.new('RGBA', (w, h))
    base = frente.crop((0, 30, 112, 47))  # só a fileira de baixo
    for x in range(0, w - 8, 8):
        out.alpha_composite(base.crop((0, 0, 8, 17)), (x, h - 17))
    out.alpha_composite(base.crop((104, 0, 112, 17)), (w - 8, h - 17))
    porteira = (w // 2 - 16) // 8 * 8  # porteira de 32 px no meio, alinhada às estacas
    out.paste(base.crop((40, 0, 72, 17)), (porteira, h - 17))
    return out

for tipo, (w, h) in TAMANHOS.items():
    esticar_fundo(w, h).save(f'{pasta}/cerca-fundo-{tipo}.png')
    esticar_frente(w, h).save(f'{pasta}/cerca-frente-{tipo}.png')
    print(tipo, w, h)

# Placas da padaria e do laticínio: a placa da galinha sem o desenho, alargada pra
# caber o ícone 16×16 do pão (pastry_bread) e do leite (coffee_milkjug).
placa = Image.open(f'{pasta}/placa-galinha.png').convert('RGBA')
papel = placa.getpixel((10, 10))
for x in range(2, 14):
    for y in range(2, 10):
        placa.putpixel((x, y), papel)
larga = Image.new('RGBA', (24, 15))
larga.paste(placa.crop((0, 0, 8, 15)), (0, 0))
for x in range(8, 16):
    larga.paste(placa.crop((7, 0, 8, 15)), (x, 0))
larga.paste(placa.crop((8, 0, 16, 15)), (16, 0))
alta = Image.new('RGBA', (24, 22))
alta.paste(larga.crop((0, 0, 24, 6)), (0, 0))
for y in range(6, 13):
    alta.paste(larga.crop((0, 5, 24, 6)), (0, y))
alta.paste(larga.crop((0, 6, 24, 15)), (0, 13))
icones = sys.argv[2] if len(sys.argv) > 2 else 'public/cassino'
for nome, icone in (('pao', 'pastry_bread'), ('leite', 'coffee_milkjug')):
    p = alta.copy()
    p.alpha_composite(Image.open(f'{icones}/{icone}.png').convert('RGBA'), (4, 2))
    p.save(f'{pasta}/placa-{nome}.png')
    print('placa', nome)
