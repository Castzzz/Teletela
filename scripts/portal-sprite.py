#!/usr/bin/env python3
"""Desenha o Portal Wild (public/portais/portal.png): 8 quadros de 32x32, ampliados 5x.
Aro de pedra com runas e um redemoinho de fogo que fecha o ciclo. Rodar: python3 scripts/portal-sprite.py"""
import math, os
from PIL import Image
N=8; T=32; c=15.5
h=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))+(255,)
K=h('17070f'); PEDRA=[h(x) for x in('3a2433','5a3a48','7d5560','a87a78')]
FOGO=[h(x) for x in('2a0616','5e0f22','a31f24','e0471f','ff8a1f','ffc93c','fff3b0')]
folha=Image.new('RGBA',(T*N,T))
for q in range(N):
    im=Image.new('RGBA',(T,T)); p=im.load(); f=2*math.pi*q/N
    for y in range(T):
        for x in range(T):
            dx,dy=x-c,y-c; r=math.hypot(dx,dy); a=math.atan2(dy,dx)
            if r>15.6: continue
            if r>14.6: p[x,y]=K
            elif r>11.2:
                # aro em 8 blocos, luz de cima à esquerda, rejunte escuro
                bloco=((a+math.pi/8)%(math.pi/4))*r
                luz=(-dx-dy)/r/1.42
                i=1+(luz>.25)+(luz>.75)-(luz<-.55)
                p[x,y]=K if bloco<.95 else PEDRA[max(0,min(3,i))]
            elif r>10.3: p[x,y]=K
            else:
                # espiral de 3 braços: gira 1/3 de volta em N quadros, então o ciclo fecha
                v=math.sin(3*a+r*.95-f)
                v2=math.sin(2*a-r*1.3)*.25
                n=(1-r/10.3)*3.6+1.5+1.7*(v+v2)
                p[x,y]=FOGO[max(0,min(6,int(n)))]
    # runas acesas nos 4 lados
    for k in range(8):
        a=k*math.pi/4; x=round(c+math.cos(a)*12.9); y=round(c+math.sin(a)*12.9)
        p[x,y]=FOGO[6] if (k+q)%4==0 else FOGO[4]
        x2=round(c+math.cos(a)*12.9-math.sin(a)); y2=round(c+math.sin(a)*12.9+math.cos(a)); p[x2,y2]=FOGO[4] if (k+q)%4==0 else FOGO[3]
    folha.paste(im,(q*T,0))
saida = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'portais', 'portal.png')
folha.resize((T * N * 5, T * 5), 0).save(saida, optimize=True)
