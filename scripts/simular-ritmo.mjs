// Ritmo da temporada no cassino com quatro jeitos de jogar: em que dia cada jogo abre.
// 8h = o dia inteiro; 2h = todo dia; irregular = 3 h, nada, 40 min, 7 h, nada, 1 h; 15min = uma vez por dia.
// Uso: node scripts/simular-ritmo.mjs [contas por perfil]   (PRECOS='{"poker":9e11}' testa outros preços)
// Só o cassino, com bônus da fazenda supostos: serve pra comparar preços rápido. O ritmo de verdade, com a
// fazenda junto, sai de RESUMO=1 node scripts/simular-temporada.mjs 8h,2h,irregular,15min

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as K from '../public/cassino-clicker.js';

const PERFIS={ '8h':{d:[[[10,150],[15,150],[21,180]]],cps:3,c:2},'2h':{d:[[[12,30],[18,45],[22,45]]],cps:2,c:1},'15min':{d:[[[20,17]]],cps:1.5,c:0},
 irregular:{d:[[[19,180]],[],[[21,40]],[[13,240],[20,180]],[],[[20,60]]],cps:2,c:1}};
const M = JSON.parse(process.env.PRECOS || '{}');
for(const [k,v] of Object.entries(M)){if(K.ANDAR[k]){K.ANDAR[k].custo=v;continue;}const f=v/K.MAQ[k].custo;K.MAQ[k].custo=v;for(const m of Object.values(K.MELHORIAS))if(m.maq===k&&m.tipo==='maq')m.custo*=f;}
const t0=Date.UTC(2027,0,1,6);
let P;
function comprar(c,ctx){for(let v=0;v<200;v++){const base=K.fpsBase(c,ctx),o=[];const d=(f,g)=>{f();const x=K.fpsBase(c,ctx)-base;g();return x;};
 for(const id of K.IDS)if(K.maqLiberada(c,id)){const q=K.custoMaq(c,id);o.push([q/d(()=>c.maq[id]++,()=>c.maq[id]--),q,'comprar',[id,1]]);const g=K.custoGerente(id);if(c.maq[id]&&!c.ger[id]&&g<=c.fat&&g<K.fpsMaquina(c,id,ctx)*8*3600)o.push([0,g,'gerente',[id]]);}
 for(const [id,m] of Object.entries(K.MELHORIAS))if(!c.mel[id]&&K.melhoriaLiberada(c,id)){if(m.tipo==='maq'||m.tipo==='guarda')o.push([m.custo/d(()=>c.mel[id]=true,()=>delete c.mel[id]),m.custo,'melhoria',[id]]);else if(m.custo<=c.fat*.2)o.push([0,m.custo,'melhoria',[id]]);}
 const p=K.proximoAndar(c);if(p){const j=K.jogosDo(p.id)[0];const x=d(()=>{p.vip?c.vip=true:c.andares++;c.maq[j]++},()=>{p.vip?c.vip=false:c.andares--;c.maq[j]--});o.push([(p.custo+K.MAQ[j].custo)/x,p.custo+K.MAQ[j].custo,'andar',[]]);}
 const m=o.sort((x,y)=>x[0]-y[0])[0];if(m[1]>c.fat||!K.acoesClicker[m[2]](c,...m[3]).ok)return;}}
function mes(sem){const c=K.novoClicker(t0+sem*7919e3);let visto=t0,ac=0;const r={};const marca=(k,ok,t)=>{if(ok&&r[k]==null)r[k]=(t-t0)/864e5+1;};let ctx,totais=[];
 for(let d=0;d<31;d++){const f=Math.min(3,Math.floor(d/4)),n=P.c;const h=[[.2,.3,.4,.45],[.3,.5,.6,.65],[.65,.65,.65,.65]][n][f],card=[[.12,.3,.5,.7],[.25,.55,.85,1.1],[.5,.85,1.1,1.25]][n][f];
  ctx={cardapioBonus:card,harm:{terreo:h,a1:h,a2:h,vip:h},imperioFps:d>14?.5:d>7?.3:d>1?.18:0,arvoreClique:1.1,lugar:Object.fromEntries(K.IDS.map(i=>[i,n?.28:.18]))};
  for(const [hora,min] of P.d[d%P.d.length]){const ini=t0+d*864e5+(hora-3)*36e5;K.avancarClicker(c,ini,ctx,visto);K.chegar(c,ini-visto,ini);
   for(let s=0;s<min*60;s+=4){const t=ini+s*1e3;K.avancarClicker(c,t,ctx,t);ac+=P.cps*4;const q=Math.floor(ac);ac-=q;if(q){c.ultLote=t-3000;K.acoesClicker.cliques(c,q,ctx,t);}
    if(s%12===0)for(const ev of K.eventosEm(c,t))K.acoesClicker.evento(c,ev.id,ctx,t);
    if(s%60===0){comprar(c,ctx);for(const i of K.IDS)marca(i,c.maq[i]>0,t);marca('tri',c.total>=1e12,t);marca('quatri',c.total>=1e15,t);marca('quinti',c.total>=1e18,t);}}
   visto=ini+min*6e4;}totais.push(c.total);}
 r.maq=Object.values(c.maq).join('/');r.conq=Object.keys(c.conq).length;r.geral=K.multGeral(c,ctx);r.casa=K.bonusCasa(c);r.t=totais;r.dom=K.fpsMaquina(c,'domino',ctx)/K.fpsBase(c,ctx);return r;}

const COLUNAS=['caca','vinte','roleta','mesadados','cavalos','poker','bacara','roletavip','pokervip','tri','quatri'];
if(!isMainThread){P=PERFIS[workerData.perfil];parentPort.postMessage(mes(workerData.semente));}
else{
 const contas=Number(process.argv[2])||3,fila=Object.keys(PERFIS).flatMap(perfil=>Array.from({length:contas},(_,i)=>({perfil,semente:i+1}))),res={};
 await Promise.all(Array.from({length:Math.min(6,fila.length)},async()=>{for(let w;(w=fila.shift());)await new Promise((ok,erro)=>new Worker(new URL(import.meta.url),{workerData:w}).on('message',r=>{(res[w.perfil]??=[]).push(r);ok();}).on('error',erro));}));
 const t={};
 for(const perfil of Object.keys(PERFIS)){const l=res[perfil];t[perfil]=Object.fromEntries(COLUNAS.map(k=>{const v=l.map(r=>r[k]??99).reduce((a,b)=>a+b)/l.length;return [k,v>32?'—':v.toFixed(1)];}));t[perfil]['F$ no fim']=l[0].t.at(-1).toExponential(1);t[perfil].mesas=l[0].maq;}
 console.table(t);
}
