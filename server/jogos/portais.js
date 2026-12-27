// Portais: 2º caça-níquel solo de cada conta (grade 7×7 de grupos + Portais que se fundem),
// usando a mesma carteira das mesas. O servidor sorteia a jogada inteira com o motor puro
// de public/portais-motor.js, acerta a carteira de uma vez e devolve os eventos pro app animar.
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FichasStore } from './fichas-store.js';
import { criarMotor, precoCompra, COMPRAS } from '../../public/portais-motor.js';

export const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
export const INTERVALO = 250; // ms entre giros da mesma conta
export const PITY_SECOS = 5;  // após 5 giros normais secos seguidos na mesma aposta, evita giro morto

// Presente: um bônus de graça por conta (aposta 5, vale 500), uma vez só. Trocar o nome dá outro
// pra todo mundo, como nos Paraguaios. Refeito na 6.0.1 porque o da 6.0 podia voltar quase nada.
export const PRESENTE = { nome: '6.0.1', modo: 'bonus', aposta: 5 };

const aleatorioSeguro = () => randomInt(2 ** 47) / 2 ** 47;

export function criarPortais({
  fichas = new FichasStore(),
  diretorio = '',
  aoMudarFichas = () => {},
  aleatorio = aleatorioSeguro,
  agora = Date.now,
  aoApostar = () => {},
  aoAcertar = () => {},
  bonusDia = { aposta: 0, tem: () => false, usar: () => false }, // comprado com F$ no Seu cassino
} = {}) {
  const motor = criarMotor({ aleatorio });
  const ultimoGiro = new Map();
  // chave -> { aposta, n }: trocar a aposta zera pra impedir abuso no giro garantido
  const secosSeguidos = new Map();

  const arquivo = diretorio ? path.join(diretorio, 'portais.json') : null;
  let usaram = new Set(); // contas que já abriram o presente
  if (arquivo && fs.existsSync(arquivo)) {
    const d = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    if (d?.presente === PRESENTE.nome && Array.isArray(d.usaram)) usaram = new Set(d.usaram);
  }
  function gravar() {
    if (!arquivo) return;
    fs.writeFileSync(arquivo + '.tmp', JSON.stringify({ version: 1, presente: PRESENTE.nome, usaram: [...usaram] }), { mode: 0o600 });
    fs.renameSync(arquivo + '.tmp', arquivo);
  }

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    socket.on('portais', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      if (!chave) return cb({ erro: 'Entre na sua conta pra jogar.' });
      const carteira = () => fichas.resumo(chave, user.name);
      // Bônus grátis guardado: primeiro o presente da versão, depois o bônus do dia
      const guardado = () => {
        const doDia = usaram.has(chave) && bonusDia.tem(chave);
        return { presente: !usaram.has(chave) || doDia, presenteDia: doDia, presenteAposta: doDia ? bonusDia.aposta : PRESENTE.aposta };
      };
      if (pedido?.acao === 'ver') return cb({ carteira: carteira(), ...guardado() });

      const brinde = pedido?.acao === 'presente' ? guardado() : null;
      if (brinde && !brinde.presente) return cb({ erro: 'Você já abriu o seu presente.', ...brinde });
      const modo = brinde ? PRESENTE.modo
        : pedido?.acao === 'girar' ? 'girar'
        : pedido?.acao === 'comprar' ? pedido.modo
        : null;
      if (modo !== 'girar' && !Object.hasOwn(COMPRAS, modo ?? '')) {
        return cb({ erro: 'Ação desconhecida.' });
      }
      const aposta = brinde ? brinde.presenteAposta : pedido.aposta;
      if (!APOSTAS.includes(aposta)) return cb({ erro: 'Escolha a aposta.' });

      const custo = brinde ? 0 : modo === 'girar' ? aposta : precoCompra(modo, aposta);
      const t = agora();
      if (t - (ultimoGiro.get(chave) || 0) < INTERVALO) {
        return cb({ erro: 'Calma, os portais ainda estão estabilizando.' });
      }
      if (fichas.pegar(chave, user.name).saldo < custo) {
        return cb({ erro: 'Você não tem coins pra essa aposta.', carteira: carteira() });
      }

      ultimoGiro.set(chave, t);
      if (brinde?.presenteDia) bonusDia.usar(chave);
      else if (brinde) { usaram.add(chave); gravar(); }
      const secos = secosSeguidos.get(chave)?.aposta === aposta ? secosSeguidos.get(chave).n : 0;
      const semMorto = modo === 'girar' && secos >= PITY_SECOS;
      const jogada = motor.jogar(aposta, modo, { semMorto });
      const premio = Math.round(jogada.total);
      if (modo === 'girar') {
        secosSeguidos.set(chave, { aposta, n: premio === 0 ? secos + 1 : 0 });
      }

      fichas.mover(chave, premio - custo);
      if (!brinde) aoApostar(chave, 'caca', custo); // sobe a fama dos caça-níqueis no Seu cassino
      if (!brinde?.presenteDia) aoAcertar(chave, 'portais', custo, premio); // o do dia é produção, não sorte
      aoMudarFichas();

      cb({
        carteira: carteira(),
        premio,
        ...guardado(),
        jogada: {
          base: { eventos: jogada.base.eventos },
          bonus: jogada.bonus.map(r => ({ eventos: r.eventos })),
          fator: jogada.fator,
          dourado: jogada.dourado,
          modo,
        },
      });
    });
  }

  // Presente de novo pra todo mundo (a temporada recomeçou)
  return { conectar, renovarPresente: () => { usaram.clear(); gravar(); } };
}
