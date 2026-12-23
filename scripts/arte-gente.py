#!/usr/bin/env python3
"""Veste as pessoas do salão: põe roupa, cabelo e chapéu no corpo base da Franuka (corpo01–03.png,
CC BY 4.0) e salva uma folha 4×4 de 16×24 por personagem em public/cassino/gente/.
Linhas da folha: frente, esquerda, direita, costas. Uso: python3 scripts/arte-gente.py   (precisa do Pillow)"""
import os
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/cassino')
K = '#241826'
def rgb(c): return tuple(int(c[a:a + 2], 16) for a in (1, 3, 5)) + (255,)
def tom(c, f): r, g, b, a = rgb(c); return '#%02x%02x%02x' % tuple(max(0, min(255, round(v * f + (18 if f > 1 else 0)))) for v in (r, g, b))

# Moldes de 12 de largura; a 1ª linha de cada um é a altura em relação ao topo da cabeça (0 = topo).
# h cabelo, H sombra, l brilho, k contorno | c chapéu, C sombra, f faixa. '.' deixa o que estava.
CHEIO, LADO = '.khhhhhhhhk.', '.khhhhhhhhk.'
TOPO = ['...kkkkkk...', '..khhhhhhk..', '.khhlllhhhk.', CHEIO, CHEIO]
CABELO = {
    'curto': {'f': (-1, TOPO + ['.khH....Hhk.', '.kh......hk.']), 'c': (-1, TOPO + [CHEIO, CHEIO, CHEIO, '.kHhHhhHhHk.']),
              'l': (-1, TOPO + ['.k..hhhhhhk.', '.....hhhhhk.', '......hHhhk.', '.......Hhk..'])},
    'longo': {'f': (-1, TOPO + ['.khh....hhk.', '.kh......hk.', 'khh......hhk', 'khh......hhk', 'khh......hhk', 'khH......Hhk', '.kk......kk.']),
              'c': (-1, TOPO + [CHEIO, CHEIO, 'khhhhhhhhhhk', 'khhhhhhhhhhk', 'khhhhhhhhhhk', 'khhHhhhhHhhk', '.kHkHhhHkHk.', '...kkkkkk...']),
              'l': (-1, TOPO + ['.k..hhhhhhk.', '....hhhhhhk.', '.....hhhhhhk', '.....hhhhhhk', '.....Hhhhhhk', '......Hhhhk.', '......kHHk..'])},
    'franja': {'f': (-1, TOPO + ['.khhhhhhhhk.', '.khHHhHHhhk.', 'khh......hhk', 'khH......Hhk', '.kk......kk.']), 'c': (-1, TOPO + [CHEIO, CHEIO, 'khhhhhhhhhhk', 'khhhhhhhhhhk', '.kHHHHHHHHk.']),
               'l': (-1, TOPO + ['.khhhhhhhhk.', '..hHhhhhhhk.', '.....hhhhhhk', '.....hhhhhhk', '......HHHHk.'])},
    'afro': {'f': (-3, ['....kkkk....', '..kkhhhhkk..', '.khhlhhhhhk.', 'khhlhhhhhhhk', 'khhhhhhhhhhk', 'khhhhhhhhhhk', 'khhhhhhhhhhk', 'khhH....Hhhk', 'khh......hhk', '.kH......Hk.']),
             'c': (-3, ['....kkkk....', '..kkhhhhkk..', '.khhlhhhhhk.', 'khhlhhhhhhhk'] + ['khhhhhhhhhhk'] * 6 + ['.kHhHhhHhHk.']),
             'l': (-3, ['....kkkk....', '..kkhhhhkk..', '.khhlhhhhhk.', 'khhlhhhhhhhk', 'khhhhhhhhhhk', 'khhhhhhhhhhk', 'khhhhhhhhhhk', '.k..hhhhhhhk', '.....hhhhhhk', '......hhhHk.', '.......HHk..'])},
    'coque': {'f': (-4, ['....kkkk....', '...khlhhk...', '...khhhHk...', '...kHHHHk...', '..khhhhhhk..', '.khhlllhhhk.', CHEIO, CHEIO, '.khH....Hhk.', '.kh......hk.']),
              'c': (-4, ['....kkkk....', '...khlhhk...', '...khhhHk...', '...kHHHHk...', '..khhhhhhk..', '.khhlllhhhk.'] + [CHEIO] * 5 + ['.kHHHHHHHHk.']),
              'l': (-4, ['......kkkk..', '.....khlhhk.', '.....khhhHk.', '...kkkHHHHk.', '..khhhhhhk..', '.khhlllhhhk.', CHEIO, CHEIO, '.k..hhhhhhk.', '.....hhhhhk.', '......hHhhk.', '.......Hhk..'])},
    'rabo': {'f': (-1, TOPO + ['.khhH...Hhk.', '.kh......hk.']), 'c': (-1, TOPO + [CHEIO, CHEIO, '.khhHffHhhk.', '.kHkhhhhkHk.', '...khhhhk...', '...khlhhk...', '...khhhHk...', '....kHHk....']),
             'l': (-1, TOPO + ['.k..hhhhhhk.', '.....hhhhffk', '......hHkhhk', '.......kkhhk', '.........hhk', '.........kk.'])},
    'topete': {'f': (-3, ['....kkkkkk..', '..kkhhlhhhk.', '.khhhlhhhhk.', '.khhhhhhhhk.', '.khhhhhhhhk.', '.kHhhhhHHhk.', '.khHH....hk.', '.kh......hk.']), 'c': (-2, ['...kkkkkk...', '..khhhhhhk..', '.khhlllhhhk.'] + [CHEIO] * 6 + ['.kHhHhhHhHk.']),
               'l': (-3, ['..kkkkk.....', '.khhlhhkk...', 'khhlhhhhhk..', 'khhhhhhhhhk.', '.kHhhhhhhhk.', '.khHhhhhhhk.', '.k...hhhhhk.', '.....hhhhhk.', '......hHhhk.', '.......Hhk..'])},
    'calvo': {'f': (3, ['.kh......hk.', '.kh......hk.', '.kH......Hk.']), 'c': (3, ['.khhhhhhhhk.'] * 4 + ['.kHHHHHHHHk.']), 'l': (3, ['......hhhhk.', '.....hhhhhk.', '.....hhhhhk.', '......HHHk..'])},
    None: {'f': (0, []), 'c': (0, []), 'l': (0, [])},
}
CHAPEU = {
    'bone': {'f': (-2, ['...kkkkkk...', '..kcclccck..', '.kccclcccck.', '.kcccffccck.', '.kccccccCck.', '.kCCCCCCCCk.', '..kkkkkkkk..']), 'c': (-2, ['...kkkkkk...', '..kccccCck..'] + ['.kccccccCck.'] * 3 + ['.kCCkkkkCCk.']),
             'l': (-2, ['...kkkkkk...', '..kcclcccck.', '.kcclccccck.', '.kccccccccck', 'kkCccccccCck', 'kCCCCCCCCCk.', '.kkkkkk.....'])},
    'cartola': {'f': (-7, ['..kkkkkkkk..', '..kclcccck..', '..kclcccck..', '..kclcccCk..', '..kclcccCk..', '..kffffffk..', '..kffffffk..', 'kkcccccccckk', 'kCCCCCCCCCCk', '.kkkkkkkkkk.']), 'c': None, 'l': None},
    'chapeu': {'f': (-4, ['...kkkkkk...', '..kclccCck..', '..kclcccCk..', '..kcccccCk..', '.kkffffffkk.', 'kccccccccCCk', '.kkkkkkkkkk.']), 'c': None, 'l': None},
    'palha': {'f': (-3, ['...kkkkkk...', '..kclccCck..', '..kcccccCk..', '..kffffffk..', 'kcclcccccCCk', '.kkkkkkkkkk.']), 'c': None, 'l': None},
    'capuz': {'f': (-2, ['....kkkk....', '..kkcccckk..', '.kcclccccck.', '.kccccccCck.', 'kccCCCCCCcck', 'kcCkkkkkkCck', 'kcC......Cck', 'kcC......Cck', 'kcC......Cck', '.kcC....Cck.', '..kcCCCCck..']), 'c': (-2, ['....kkkk....', '..kkcccckk..', '.kcclccccck.'] + ['kccccccccCck'] * 6 + ['.kcccccCck..', '..kCCCCCk...']),
              'l': (-2, ['....kkkk....', '..kkccccckk.', '.kcclcccccck', '.kCcccccccck', '.kkCccccccck', '...kCcccccck', '....Ccccccck', '....Ccccccck', '....Ccccccck', '....CccccCk.', '...kCCCCCk..'])},
    None: {'f': (0, []), 'c': (0, []), 'l': (0, [])},
}
for v in CHAPEU.values():
    for lado in 'cl': v[lado] = v[lado] or v['f']

def vestir(nome, pele=1, cabelo='curto', cor='#5a3825', chapeu=None, cc='#a22633', faixa='#fee761', camisa='#2b7fd0', manga=None, calca='#33415c',
           saia=False, gravata=None, peito=None, barba=None, oculos=None, tirante=None, colar=None):
    base = Image.open(os.path.join(RAIZ, f'corpo0{min(pele, 3)}.png')).convert('RGBA'); claro = Image.open(os.path.join(RAIZ, 'corpo01.png')).convert('RGBA')
    if pele == 4:  # tom escuro, que o pacote não traz
        troca = {rgb('#bd6a62'): rgb('#96604a'), rgb('#8f4d57'): rgb('#7a4a38'), rgb('#7d3833'): rgb('#5e3630'), rgb('#633d4c'): rgb('#3d2228')}
        for y in range(96):
            for x in range(64): base.putpixel((x, y), troca.get(base.getpixel((x, y)), base.getpixel((x, y))))
    manga = manga or camisa; folha = Image.new('RGBA', (64, 96), (0, 0, 0, 0))
    paleta = {'h': cor, 'H': tom(cor, .68), 'l': tom(cor, 1.22), 'k': K, 'c': cc, 'C': tom(cc, .68), 'f': faixa}
    for linha, lado in ((0, 'f'), (1, 'l'), (3, 'c')):
        for col in range(4):
            q = base.crop((col * 16, linha * 24, col * 16 + 16, linha * 24 + 24)); ref = claro.crop((col * 16, linha * 24, col * 16 + 16, linha * 24 + 24))
            t = next(y for y in range(24) if any(ref.getpixel((x, y))[3] > 200 for x in range(16)))
            x0 = 1 if lado == 'l' else 2
            def p(x, y, c):
                if 0 <= x < 16 and 0 <= y < 24: q.putpixel((x, y), rgb(c))
            # roupa: usa a luz do próprio corpo (claro, médio, escuro) e deixa as mãos de fora
            for y in range(t + 9, 22):
                r = y - t
                for x in range(16):
                    c = ref.getpixel((x, y))
                    if c[3] < 200 or c[:3] == (82, 51, 63): continue
                    luz = 1 if c[:3] == (255, 194, 161) else .86 if c[:3] == (208, 156, 142) else .7
                    if lado == 'l':
                        pano = calca if r >= 12 else camisa
                        if r == 12 and x == 5 or r == 11 and x == 5: continue
                        if manga != camisa and r in (10, 11) and 5 <= x <= 7: pano = manga
                    else:
                        fora = x <= 4 or x >= 11
                        if r in (11, 12) and (x <= 3 or x >= 12): continue
                        pano = calca if r >= 12 else manga if fora else camisa
                        if saia and r >= 12: pano = camisa
                    p(x, y, tom(pano, luz) if luz != 1 else pano)
                    if saia and lado == 'l' and r >= 12: p(x, y, tom(camisa, luz * .95))
            if lado == 'f':
                if peito:
                    for x, y in ((7, 9), (8, 9), (7, 10), (8, 10)): p(x, t + y, peito)
                if tirante:
                    for y in (9, 10, 11): p(6, t + y, tirante); p(9, t + y, tirante)
                if gravata == 'borboleta': p(6, t + 9, '#a22633'); p(9, t + 9, '#a22633'); p(7, t + 9, '#d63a45'); p(8, t + 9, '#d63a45')
                elif gravata: p(7, t + 9, gravata); p(8, t + 9, gravata); p(7, t + 10, gravata); p(8, t + 10, tom(gravata, .75)); p(7, t + 11, gravata)
                if colar: [p(x, t + 9 + (x in (7, 8)), colar) for x in (5, 6, 7, 8, 9, 10)]
                if barba:
                    for x in range(4, 12): p(x, t + 8, barba)
                    for x in (4, 11): p(x, t + 7, barba)
            if lado == 'l' and barba:
                for x in range(4, 9): p(x, t + 8, barba)
                p(8, t + 7, barba)
            if lado == 'l' and gravata: p(4, t + 9, '#d63a45' if gravata == 'borboleta' else gravata)
            for molde in (CABELO[cabelo][lado], CHAPEU[chapeu][lado]):
                for ly, faixa_ in enumerate(molde[1]):
                    for lx, ch in enumerate(faixa_):
                        if ch != '.': p(x0 + lx, t + molde[0] + ly, paleta[ch])
            if oculos and lado == 'f':
                for x in (5, 6, 9, 10): p(x, t + 6, oculos)
                for x in (6, 9): p(x, t + 7, oculos)
                p(7, t + 6, K); p(8, t + 6, K); p(4, t + 6, K); p(11, t + 6, K); p(5, t + 6, tom(oculos, 1.5))
            if oculos and lado == 'l':
                for x in (3, 4, 5): p(x, t + 6, oculos)
                p(4, t + 7, oculos); p(6, t + 6, K); p(7, t + 6, K)
            folha.paste(q, (col * 16, linha * 24))
            if lado == 'l': folha.paste(q.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (col * 16, 48))
    folha.save(os.path.join(RAIZ, 'gente', nome + '.png'), optimize=True)

if __name__ == '__main__':
    os.makedirs(os.path.join(RAIZ, 'gente'), exist_ok=True)
    B, P = '#f4efe2', '#2b2636'
    # equipe
    vestir('barman', 1, 'topete', '#3a241c', camisa='#2f2b3d', manga=B, calca=P, gravata='borboleta', barba='#4a2f24')
    vestir('crupie', 2, 'coque', '#7a2f22', camisa='#a22633', manga=B, calca=P, gravata='borboleta')
    vestir('seguranca', 3, 'curto', '#3a2c30', camisa='#474463', calca='#3a3752', peito=B, gravata='#a22633', oculos='#16121c')
    vestir('gerente', 1, 'curto', '#b9bccb', camisa='#2f5fa8', calca='#26457a', peito=B, gravata='#fee761')
    # clientes especiais
    vestir('fiado', 2, 'calvo', '#6b4a35', chapeu='bone', cc='#e9e4d6', faixa='#2b7fd0', camisa='#e9e4d6', manga='#d09c8e', calca='#4f7a9c', barba='#6b4a35')
    vestir('baleia', 1, 'curto', '#d8d3c4', chapeu='cartola', cc='#2b2636', faixa='#fee761', camisa='#5b2a86', calca='#3d1c5c', peito=B, gravata='#fee761', barba='#e9e4d6', oculos=None)
    vestir('trapaceiro', 1, None, chapeu='capuz', cc='#3f4a5e', camisa='#3f4a5e', calca='#23283a', oculos='#16121c')
    vestir('azarao', 2, 'curto', '#d9702b', chapeu='chapeu', cc='#2f9a57', faixa='#fee761', camisa='#2f9a57', calca='#6b3f26', barba='#d9702b')
    vestir('fiscal', 1, 'calvo', '#4a4452', camisa='#7d8799', calca='#565f72', peito=B, gravata='#a22633', oculos='#bfe6f5')
    # fregueses
    vestir('cliente1', 1, 'curto', '#5a3825', camisa='#e8b53a', calca='#3a5a8c')
    vestir('cliente2', 2, 'longo', '#2f2230', camisa='#d63a72', saia=True, colar='#fee761')
    vestir('cliente3', 3, 'afro', '#241a1e', camisa='#f08a35', calca='#3c4460', colar='#fee761')
    vestir('cliente4', 1, 'rabo', '#e0b04a', faixa='#d63a45', camisa='#4fae9a', calca='#5a4a7a')
    vestir('cliente5', 4, 'curto', '#1c1518', camisa='#f4efe2', calca='#2b7fd0', tirante='#d63a45')
    vestir('cliente6', 2, 'calvo', '#a9a4a0', chapeu='palha', cc='#e8c878', faixa='#a22633', camisa='#7fb4d6', calca='#8a6a4a', barba='#d8d3c4')
    vestir('cliente7', 1, 'franja', '#b5482a', camisa='#5f9a45', saia=True)
    vestir('cliente8', 4, 'coque', '#1c1518', camisa='#a35bc4', saia=True, colar='#f4efe2')
    vestir('cliente9', 3, 'curto', '#2a1d20', chapeu='bone', cc='#d63a45', faixa='#f4efe2', camisa='#d63a45', manga='#f4efe2', calca='#33415c')
    vestir('cliente10', 1, 'topete', '#241f2e', camisa='#241f2e', calca='#3a5a8c', peito='#f4efe2', oculos='#16121c')
    vestir('cliente11', 2, 'coque', '#d8d3dc', camisa='#8a5f9e', saia=True, oculos='#bfe6f5')
    vestir('cliente12', 4, 'afro', '#3a2420', camisa='#2b9a8a', calca='#7a4a2a', barba='#2a1a18')
    vestir('cliente13', 1, 'curto', '#8a5a34', camisa='#4a6b3a', manga='#3b562e', calca='#5a4632', barba='#8a5a34')
    vestir('cliente14', 3, 'longo', '#4a2a22', camisa='#f4efe2', calca='#a23a5a', colar='#2b9a8a')
    vestir('cliente15', 2, 'curto', '#3a2a26', camisa='#3f9a57', manga='#fee761', calca='#2b4f8c')
    vestir('cliente16', 1, 'franja', '#3b6fb5', camisa='#2b2636', calca='#7a3f8c', colar='#d63a72')
