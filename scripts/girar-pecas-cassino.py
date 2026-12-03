"""Recorta do pacote original (2D Top Down Pixel Art Tileset Casino, VectoRaith)
as artes de outras direções usadas ao girar peças no salão do cassino.
Não sobrescreve nenhum arquivo já existente; grava só os recortes novos em
public/cassino-local/ (fora do git).

Uso:
  python3 scripts/girar-pecas-cassino.py <folha-1024x512.png ou .zip> [pasta-saida]
"""
import io
import os
import sys
import zipfile
from PIL import Image

PADRAO_ZIP = os.path.expanduser('~/Downloads/2D Top Down Pixel Art Tileset Casino.zip')
PADRAO_SAIDA = 'public/cassino-local'
NOME_FOLHA = '2D_TopDown_Tileset_Casino_1024x512.png'


def carregar_folha(origem):
    if origem.lower().endswith('.zip'):
        with zipfile.ZipFile(origem) as zf:
            alvo = next((n for n in zf.namelist() if n.endswith(NOME_FOLHA)), None)
            if not alvo:
                raise SystemExit(f'Folha {NOME_FOLHA} não encontrada em {origem}')
            return Image.open(io.BytesIO(zf.read(alvo))).convert('RGBA')
    return Image.open(origem).convert('RGBA')


def alinhar_base(img, w, h, base_y):
    """Centraliza na horizontal e apoia a base do sprite em base_y dentro de (w, h)."""
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    x = (w - img.width) // 2
    y = base_y - img.height
    out.alpha_composite(img, (x, y))
    return out


def montar_grade_vertical(folha, altura=64):
    """Monta a divisória vertical de 8×64 px usando os trechos verticais da grade
    cinza da folha (x=654..690, y=192..243): ponta superior, corrimão repetido e pé."""
    topo_esq = folha.crop((654, 192, 656, 197))     # 2×5
    topo_dir = folha.crop((688, 192, 690, 197))     # 2×5
    barra = folha.crop((654, 197, 658, 223))        # 4×26 (corrimão vertical)
    base_esq = folha.crop((654, 223, 656, 227))     # 2×4 (quina antes do pé)
    base_dir = folha.crop((688, 223, 690, 227))     # 2×4
    pe = folha.crop((654, 227, 658, 243))           # 4×16 (poste até o chão)

    out = Image.new('RGBA', (8, altura), (0, 0, 0, 0))
    out.alpha_composite(topo_esq, (2, 0))
    out.alpha_composite(topo_dir, (4, 0))
    y = 5
    fim_barra = altura - 20
    while y < fim_barra:
        pedaco = min(barra.height, fim_barra - y)
        out.alpha_composite(barra.crop((0, 0, 4, pedaco)), (2, y))
        y += pedaco
    out.alpha_composite(base_esq, (2, fim_barra))
    out.alpha_composite(base_dir, (4, fim_barra))
    out.alpha_composite(pe, (2, altura - 16))
    return out


def main():
    origem = sys.argv[1] if len(sys.argv) > 1 else PADRAO_ZIP
    saida = sys.argv[2] if len(sys.argv) > 2 else PADRAO_SAIDA
    os.makedirs(saida, exist_ok=True)
    folha = carregar_folha(origem)

    # Caça-níquel: alinhado na mesma base (y=43 dentro de 16×48) que slots1.png,
    # pra fileiras com peças viradas ficarem no mesmo chão e com o mesmo retângulo 2×6.
    artes = {
        'caca-esq.png':     alinhar_base(folha.crop((865, 15, 880, 54)), 16, 48, 43),
        'caca-costas.png':  alinhar_base(folha.crop((688, 20, 704, 61)), 16, 48, 43),
        'caca-dir.png':     alinhar_base(folha.crop((960, 15, 973, 54)), 16, 48, 43),
        # Segunda roleta real da folha: roda à esquerda, ressalto pra cima (112×60)
        'roleta-esq.png':   folha.crop((912, 196, 1024, 256)),
        # Meias-mesas de 21 voltadas pra esquerda e pra direita (48×83)
        'blackjack-esq.png': folha.crop((912, 269, 960, 352)),
        'blackjack-dir.png': folha.crop((976, 269, 1024, 352)),
        # Cadeiras nas outras 3 direções (costas alinhada pela base em 13×27)
        'cadeira-esq.png':    folha.crop((706, 293, 720, 320)),
        'cadeira-costas.png': alinhar_base(folha.crop((674, 297, 687, 320)), 13, 27, 27),
        'cadeira-dir.png':    folha.crop((688, 293, 703, 320)),
        # Divisória vertical da grade metálica (8×64)
        'grade-vert.png':     montar_grade_vertical(folha, 64),
    }

    for nome, img in artes.items():
        destino = os.path.join(saida, nome)
        img.save(destino)
        print(f'{nome}: {img.size[0]}x{img.size[1]} -> {destino}')


if __name__ == '__main__':
    main()
