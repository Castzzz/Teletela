# Corta o trecho da música de cada amigo pro Big Win da Colheita (14 s, com fade).
# Sem tempo dado, pega a janela mais alta da música (costuma ser o refrão).
# Uso: python3 -I scripts/musicas-colheita.py <pasta com musica_win_<cor>_*.mp3> <saída> [cor=segundos ...]
# Ex.: ... ~/Downloads/colheita_imagens public/cassino-local/colheita/memes azul=12.5
import json, re, subprocess, sys
from pathlib import Path

DURA, FADE_IN, FADE_OUT = 14, .25, 1.5
origem, saida = Path(sys.argv[1]), Path(sys.argv[2])
dados = dict(a.split('=') for a in sys.argv[3:])

def volume_por_segundo(arq):
    # RMS de cada segundo (blocos de 8000 amostras a 8 kHz), lido do stdout do ametadata
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(arq), '-ac', '1', '-ar', '8000', '-af',
                          'aresample=8000,asetnsamples=8000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-',
                          '-f', 'null', '-'], capture_output=True, text=True).stdout
    vals = [float(v) if v != '-inf' else -90.0 for v in re.findall(r'RMS_level=(-?[\d.]+|-inf)', out)]
    return [10 ** (v / 20) for v in vals]

escolhas = {}
for arq in sorted(origem.glob('musica_win_*.mp3')):
    cor = arq.stem.split('_')[2]
    if cor in dados:
        inicio = float(dados[cor])
    else:
        v = volume_por_segundo(arq)
        janelas = [sum(v[i:i + DURA]) for i in range(max(1, len(v) - DURA))]
        inicio = float(max(range(len(janelas)), key=janelas.__getitem__))
    escolhas[cor] = inicio
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(inicio), '-t', str(DURA), '-i', str(arq),
                    '-af', f'afade=t=in:d={FADE_IN},afade=t=out:st={DURA - FADE_OUT}:d={FADE_OUT},loudnorm=I=-16:TP=-1.5',
                    '-c:a', 'libopus', '-b:a', '96k', str(saida / f'{cor}.ogg')], check=True)
print(json.dumps(escolhas))
