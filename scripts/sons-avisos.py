#!/usr/bin/env python3
"""Gera os toques padrão da call (entrada, saída, gravação) em public/avisos.
São sintetizados aqui, sem áudio de ninguém. Rodar: python3 scripts/sons-avisos.py"""
import os
import wave
import numpy as np

TAXA = 24000
PASTA = os.path.join(os.path.dirname(__file__), '..', 'public', 'avisos')


def nota(freq, dur, harmonicos, queda):
    t = np.arange(int(TAXA * dur)) / TAXA
    som = sum(g * np.sin(2 * np.pi * freq * n * t) * np.exp(-t * queda * (1 + .5 * (n - 1))) for n, g in harmonicos)
    ataque = np.minimum(1, t / .006)          # sem estalo no começo
    solta = np.minimum(1, (dur - t) / .03)    # nem no fim
    return som * ataque * solta


def montar(nome, partes, total, pico):
    som = np.zeros(int(TAXA * total))
    for inicio, n in partes:
        i = int(TAXA * inicio)
        som[i:i + len(n)] += n[:len(som) - i]
    som *= pico / np.abs(som).max()
    with wave.open(os.path.join(PASTA, nome), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(TAXA)
        f.writeframes((som * 32767).astype('<i2').tobytes())


# Entrada sobe, saída desce: dá pra saber qual é sem olhar. Timbre macio, de marimba.
MACIO = [(1, 1), (2, .18), (4, .12)]
def macia(f, d): return nota(f, d, MACIO, 11)
montar('chamada-entrada.wav', [(0, macia(523.25, .3)), (.11, macia(783.99, .38))], .5, .24)
montar('chamada-saida.wav', [(0, macia(783.99, .3)), (.11, macia(523.25, .38))], .5, .24)

# Gravação é outro timbre (bipe reto, de gravador), pra ninguém confundir com alguém entrando.
BIPE = [(1, 1), (3, .16)]
def bipe(f, d): return nota(f, d, BIPE, 2.5)
montar('gravacao-inicio.wav', [(0, bipe(880, .11)), (.17, bipe(880, .11)), (.34, bipe(1174.66, .24))], .6, .16)
montar('gravacao-fim.wav', [(0, bipe(880, .13)), (.18, bipe(587.33, .32))], .52, .16)
