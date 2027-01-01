# 📺 Teletela

App de voz e transmissão de tela que eu faço pra usar com meus amigos. Pensa num
Discord pequeno e caseiro: canais de voz, chat, tela compartilhada com o som do PC e
umas atividades pra jogar junto na call.

É um projeto pessoal, mantido só por mim. A sala é nossa, então o código fica aberto
mais pra consulta do que pra contribuição.

## O que tem

- 🔊 Canais de voz e de texto, com cargos e canais privados
- 📢 Avisos gerais: o dono deixa até 3 em Configurações → Avisos; todo mundo vê no topo do app, com contagem quando é uma atualização, e relê pelo ícone ao lado de Membros. Dá pra mandar foto ou vídeo junto
- 🐞 Bugs e ideias: qualquer pessoa escreve em Configurações → Bugs e ideias; com foto ou vídeo curto se quiser; só o dono e o cargo que ele escolher leem
- 🖼️ Fotos no chat: abra pra dar zoom e clique com o botão direito pra copiar ou baixar (call, canais de texto e mensagem privada)
- 🙈 Spoiler: escreva `||assim||` ou marque a foto/vídeo no envio, e só vê quem clicar (chat da call, canais de texto, mensagem privada e avisos)
- 🖥️ Transmissão de tela com o som do PC separado do microfone (dá pra mandar só o som de um app)
- 🎮 Passar o controle: um amigo joga pelo seu PC, com controle ou teclado e mouse (só no app, Windows ou Linux; até 4 pessoas no mesmo PC)
- 📌 Transmissão ou câmera numa janela à parte que pode ficar fixada por cima das outras (Windows), com o volume da transmissão ali mesmo
- 🧠 Cancelamento de ruído (RNNoise) e volume de cada amigo só pra você
- 🎵 K7, o bot de música da call (YouTube e Spotify, com fila compartilhada)
- 🎲 Atividades: 21, Poker, Roleta, Aviãozinho, Dados, Cavalos, Bacará, Xadrez, Paraguaios, Portais, Apostas da call e o Seu cassino, com Colheita Coins (o Seu cassino, os caça-níqueis e o Desafio do Chefão no Xadrez também abrem fora da call, pelo botão Atividades da barra lateral)
  - No Aviãozinho, a call aposta junta, o avião decola e o multiplicador sobe até ele voar pra longe. Quem sacar antes leva a aposta vezes o multiplicador; dá pra deixar um saque automático marcado.
  - Nos Dados, a call aposta na soma (baixo, sete, alto, par, ímpar, dupla ou o número certo) e alguém da call joga. Quem está com os dados continua até sair um 7.
  - Nos Cavalos são seis por páreo, com cotação nova a cada corrida: aposte em quem vence ou em quem chega no pódio, e todo mundo da call vê a mesma corrida.
  - No Bacará a call aposta no jogador, na banca, no empate ou nos pares, e as cartas saem sozinhas: ganha quem chegar mais perto de 9. No empate, quem apostou no jogador ou na banca recebe a ficha de volta.
  - Todo dia tem uma missão, a mesma pra turma toda (ex.: apostar em 5 páreos). Vale com qualquer ficha e paga em F$ o que o seu cassino fatura em 1 hora, até 10% de tudo que ele já faturou.
  - No 21 contra a banca dá pra dividir um par (duas cartas do mesmo valor) em duas mãos, pagando outra aposta igual; dá até pra dobrar depois.
  - Cada call pode ter até 4 mesas de 21 ao mesmo tempo: se alguém fica parado numa, os outros abrem outra nas abas embaixo da mesa.
  - No 21 contra a banca, ás + carta de valor 10 na mão inicial paga 3:2 quando vence, arredondado pra cima.
  - No 21, na roleta, nos Dados, nos Cavalos, no Bacará e no Aviãozinho tem fichas de 5 a 500 mil (1k, 5k, 10k, 100k e 500k pra quem tem muito coin), e o All-in do 21 funciona com qualquer saldo. No poker, os valores prontos vão até 1 milhão e o − / + anda em passos maiores com muito coin.
  - O 21 contra a banca, a roleta, os Dados, os Cavalos e o Bacará mostram quanto a casa ganhou ou perdeu hoje (horário de Brasília) e no total, separado por jogo.
  - O Ranking das Atividades tem abas de **Temporada**, **Semana** (zera toda segunda às 00h de Brasília) e **Carteira**. São três disputas de até 1.000 pontos: a renda do Seu cassino, os ganhos nas rodadas vencidas e a maior sorte, que é quantas vezes a aposta voltou numa jogada (a partir de 100 coins). O 21 entre amigos, as apostas da call e os palpites no xadrez valem coins, mas não pontos. No fim da temporada, os três primeiros levam medalha pro perfil e o primeiro (o Colhedor) usa a coroa ao lado do nome até a próxima.
  - Apostar no 21 contra a banca, na roleta, no poker, nos Dados, nos Cavalos, no Bacará ou nos caça-níqueis dá fama àquele jogo no Seu cassino: cada nível rende +25% de F$. Com 3 pessoas ou mais apostando na mesma mesa, a fama sobe 1,5× mais rápido. Nas mesas de fichas conta o que você arrisca de verdade (vermelho e preto juntos quase não contam).
  - Depois das 5 estrelas a fama continua: cada vez que o total apostado dobra, a casa toda rende +3%. Com o Poker VIP, dá pra trocar 1 hora de produção por um bônus por dia nos Portais ou nos Paraguaios.
  - Quem começa ganha um tutorial curto com o Doorman, que passa pelo cassino e pela fazenda. Depois ele dá dicas na hora certa, e tudo fica no Caderninho, no botão "?".
  - Na fazenda do Seu cassino, o fazendeiro colhe e replanta sozinho e o Tratador, contratado, cuida dos bichos (galinha, vaca, abelha e porco). Tem pomar e seis fábricas, do moinho à cozinha, e ela cresce em cinco Marcos, cada um com metas e coisas novas pra liberar. Canteiros, cercados e enfeites mudam de lugar no editor.
  - A fazenda pode ficar em tela cheia ou com um menu do lado, pelo botão Menu: coins, próxima coisa a fazer, Marco, produção, pedidos e estoque, com os botões de colher, produzir e atender. O app lembra a sua escolha.
  - A fazenda tem 60 conquistas, separadas por tipo no Jornal, e o botão Amigos abre uma aba com quem está jogando ou jogou nos últimos 30 dias e quem precisa de ajuda. A aba Conquistas junta as da fazenda e as do cassino, com data, ranking da turma e comparação com um amigo.
  - O bar vende o que você põe no cardápio (de 3 a 20 itens), da colheita e dos pratos da despensa. O coin/h mostrado é a média das próximas 3 horas.
  - Dá pra jogar a fazenda junto: cargas do comboio que os amigos ajudam a encher, trocas 1 por 1, barraquinha com o preço que você escolher, balcão com pedidos dos vizinhos, mutirão da semana e a Vila, tudo no Jornal. No salão, clientes deixam gorjetas em cima das máquinas (às vezes um VIP).
  - Nos Paraguaios (caça-níquel), quatro amigos seguem as pedras da sua cor pelo tabuleiro; três trevos dão 5 giros grátis (o 4º trevo em diante enche um baú, e no bônus cada trevo dá mais um giro), o Bônus e o Super terminam com uma saideira se pagarem pouco, e dá pra comprar giros especiais de 3× a 500× a aposta. Ganho grande toca música dos amigos. Cada conta tem um Super bônus grátis (aposta 5), uma vez só, no botão dourado ao lado de Comprar.
  - Em **Portais** (2º caça-níquel, inspirado em Fire Portals), 5 ou mais símbolos iguais encostados na grade 7×7 explodem em cascata; cada cluster sem Portal cria um **Portal Wild (×1)** que sobe **+1×** e salta a cada vitória — e quando **2 ou mais Portais** vencem no mesmo cluster, cada um soma o seu +1× e depois eles se **fundem multiplicando os multiplicadores** (4× com 5× vira 30×)! 3 a 7 Chaves abrem 10 a 18 giros grátis, que começam sem Portal e guardam os que nascerem até o fim (cada um vai até 500×, e o prêmio até 5.000× a aposta); também tem **Aposta Ante (+25%)** e **Comprar Bônus (100×)**, que devolve pelo menos 30% do preço, com aposta de 5 a 10.000.
  - No **Xadrez**, dá pra jogar contra amigos na call valendo Colheita Coins (de 0 a 5.000 coins por lado, com relógio opcional `1+0`, `3+2`, `5+0`, `10+0`, empate, revanche e regras oficiais completas) ou encarar o **Desafio do Chefão** (Stockfish na força máxima, valendo um bolão de **100 milhões de coins** com entrada de 100 coins, 1× por conta, ou treino grátis), com 3 temas de tabuleiro e 2 estilos de peças. Quem assiste pode **apostar em um dos dois** nos 5 primeiros lances (o pote da plateia é dividido entre quem acertou) e quem cai no meio tem **60 segundos pra voltar** pra mesma cadeira.
  - Temporada 2 do Seu cassino: as máquinas faturam fichas do cassino (F$) sem limite, a alavanca gira os rolos (7-7-7 dobra o clique), o prédio começa num boteco (dominó, truco e sinuca) e sobe até a Sala VIP, o lugar das mesas muda quanto elas rendem, o câmbio troca F$ por coins e o bar vende o que você põe no cardápio. Jazz de fundo no cassino.
  - O Seu cassino, a fazenda e as mesas cabem no notebook e no celular, sem botão em cima de canteiro nem de mesa.
  - No celular, as Atividades têm layout próprio: a mesa ocupa a tela, fichas e Girar ficam embaixo, no polegar, a roleta vira de pé, a fazenda e a árvore das estrelas aceitam zoom com dois dedos, e o resto fica no menu "⋯". Deitado, as fichas vão pro lado da mesa.
  - O Seu cassino tem temporadas de um mês, que começam todo dia 1 às 03h. No fim, tudo recomeça, a carteira volta pra 5.000 e você ganha estrelas: 1 garantida e mais pelo Marco 5, por 30 das 60 conquistas da fazenda, por cada lado (cassino e fazenda) completo, pela Vila e pelo faturamento em F$. Elas são gastas na **Árvore das estrelas**, um mapa de 47 poderes que ficam pra sempre, em três galhos (cassino, império e fazenda).
- 💬 Amigos, mensagens privadas, ligações, clipes de voz e soundboard
- 🔴 Gravar reunião: uma faixa de áudio por pessoa e a lista de quem falou quando, num .zip enviado no canal de texto escolhido (ajuda a fazer a ata)
- 🔔 Toques padrão do app na entrada e na saída da call, pra quem prefere não ouvir os áudios dos amigos nem os sons dos perfis (Configurações → Som), e um aviso sonoro quando a gravação começa e termina
- 🕷️ Companhia da tela parada (opcional, em Configurações → Aparência): depois de alguns minutos sem mexer no app, uma aranha aparece num canto e vai tecendo a teia, ou um gatinho chega pela borda de baixo, se lambe, deita e dorme; os dois somem quando você volta
- 🔎 Tamanho do texto do chat e zoom do app em Configurações → Aparência (no app, também Ctrl com +, − e 0).
- 🎨 Três visuais: Clássico, Terminal e Vidro (painéis de vidro fosco, com cores do fundo e estilo do vidro à escolha)
- 🔄 Atualização automática no Windows e no Linux

O que mudou em cada versão fica nas [Releases](https://github.com/Castzzz/Teletela/releases)
e no botão **Novidades** dentro do app.

## ⬇️ Baixar

| Sistema | Arquivo | Atualiza sozinho? |
|---|---|---|
| **Windows** 10/11 | **[Teletela-Setup.exe](https://github.com/Castzzz/Teletela/releases/latest/download/Teletela-Setup.exe)** | ✅ |
| **Linux** | **[Teletela.AppImage](https://github.com/Castzzz/Teletela/releases/latest/download/Teletela.AppImage)** | ✅ |
| Android (teste) | [Teletela-Android-teste.apk](https://github.com/Castzzz/Teletela/releases/latest/download/Teletela-Android-teste.apk) | ❌ |

<details>
<summary>Outras opções (não se atualizam sozinhas)</summary>

- [Teletela-Portatil.exe](https://github.com/Castzzz/Teletela/releases/latest/download/Teletela-Portatil.exe): Windows sem instalar nada
- [Teletela.tar.gz](https://github.com/Castzzz/Teletela/releases/latest/download/Teletela.tar.gz): Linux, se o AppImage não abrir
- [Teletela.flatpak](https://github.com/Castzzz/Teletela/releases/latest/download/Teletela.flatpak): Linux pelo Flatpak (experimental)
</details>

### Windows

Abra o `Teletela-Setup.exe` com duplo clique, sem "Executar como administrador".
O app não tem assinatura digital paga, então o Windows desconfia:

- **"O Windows protegeu o computador"**: clique em **Mais informações → Executar assim mesmo**.
- **"Deseja permitir que este aplicativo de um fornecedor desconhecido…"**: clique em **Sim**.
- **Firewall**: clique em **Permitir**.

### Linux

```bash
chmod +x Teletela.AppImage
./Teletela.AppImage
```

Se reclamar de `libfuse.so.2`, instale o fuse2 (`sudo pacman -S fuse2`,
`sudo apt install libfuse2t64` ou `sudo dnf install fuse fuse-libs`). Deixe o AppImage
numa pasta fixa: se mover o arquivo, o atalho e a atualização se perdem.

No Wayland (Hyprland, Sway…), atalhos com o jogo em foco precisam passar pelo
compositor. No Hyprland:

```
bindn = , F8, exec, curl -s --unix-socket $XDG_RUNTIME_DIR/telinha.sock http://telinha/mute
```

(`/deafen` no lugar de `/mute` pra ensurdecer, `/clip` pra clipar e `/tomar` pra tomar o PC de volta
quando um amigo está jogando nele.)

### Emprestar o PC no Linux

Pra um amigo jogar no seu PC, seu usuário precisa poder usar o `/dev/uinput`. Uma vez só:

```bash
echo 'KERNEL=="uinput", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/70-teletela-uinput.rules
echo uinput | sudo tee /etc/modules-load.d/teletela-uinput.conf
```

Reinicie o PC depois. Isso deixa qualquer programa do seu usuário criar teclado, mouse e controle
virtuais. Só o AppImage consegue: o Flatpak não enxerga o `/dev/uinput`.

## 🛠️ Deu problema?

| Problema | O que fazer |
|---|---|
| Não atualiza / pede permissão toda hora (Windows) | Desinstale em **Configurações → Aplicativos**, baixe o Setup de novo e abra sem "como administrador". O login e as preferências ficam salvos |
| Ninguém me ouve | Confira se o 🎙️ não está riscado e o microfone certo em ⚙️ → **Microfone → Testar microfone** |
| Amigos não ouvem o som da tela | Linux: ⚙️ → *Áudio da Transmissão*. Windows: me mande um print do aviso que aparece ao transmitir |
| Transmissão travando | ⚙️ → **Transmissão → Diagnóstico**, ou desligue a aceleração por hardware ali mesmo |
| Tela branca / travou | `Ctrl+R` recarrega; `Ctrl+Shift+H` volta pro início |
| O app fechou sozinho | ⚙️ → **Transmissão → Abrir registro de falhas** e me mande o arquivo |

## Créditos

As cartas e fichas em pixel art são do pacote [(Pixel) Poker Cards](https://ivoryred.itch.io/pixel-poker-cards),
de IvoryRed (CC BY 4.0). As peças de xadrez são [Chessnut](https://github.com/lichess-org/lila/tree/master/public/piece/chessnut)
(Apache 2.0) e [rhosgfx](https://github.com/lichess-org/lila/tree/master/public/piece/rhosgfx) (CC0 1.0), via Lichess. Os ícones do Portais são do
[Fantasy Inventory](https://kelano-studio.itch.io/fantasy-inventory-50-items-32x32), de Kelano Studio; o cenário é nosso, com as fontes Jersey 20 e Jacquard 24 (OFL). Os sons da mesa são do Casino Audio da [Kenney](https://www.kenney.nl) (CC0).

---

<details>
<summary>👨‍💻 Anotações de desenvolvimento</summary>

A documentação de verdade fica em [docs/PROJETO.md](docs/PROJETO.md) (arquitetura, deploy,
dados, armadilhas). As anotações pessoais (pendências, diagnósticos) e as instruções dos agentes
de IA ficam em `notas/`, fora do git.

```bash
npm install
npm run app            # app desktop (Electron do sistema)
npm start              # servidor em http://localhost:8080
npm test               # testes
npm run release        # publica uma versão nova no GitHub
npm run deploy:oracle  # atualiza o servidor (faz backup antes)
npm run backup         # baixa os dados da sala pra ~/Teletela-backups
```

- Mudou `public/`: precisa de **release** (a interface vem instalada no app) e de deploy.
- Mudou só `server/` ou `sfu/`: só **deploy**.
- Antes de lançar: subir o `version` no `package.json` e atualizar as novidades
  (`WHATS_NEW_VERSION` em `public/app.js` e `#modal-whats-new` no `index.html`).
- `public/sounds/` nunca vai pro git: `git add -A -- . ':!public/sounds'`.
- Servidor sumiu: [docs/RECUPERAR-SERVIDOR.md](docs/RECUPERAR-SERVIDOR.md).
  Trocar de VM: [docs/MIGRAR-SERVIDOR.md](docs/MIGRAR-SERVIDOR.md).

**Estrutura:** `server/` (sinalização, canais e jogos, Socket.IO), `sfu/` (repasse de voz e
vídeo em Go), `public/` (interface), `electron/` (app desktop), `native/win-audio/`
(captura do som de um app só no Windows), `android/` (APK).
</details>

Nos **Paraguaios**, cada amigo segue as pedras da sua cor e volta pelas pegadas para explorar bifurcações. As pedras mudam a cada nível, dos cacos (nível 1) à caveira (nível 7). Qualquer amigo pode recolher moedas de 2×, 5×, 10×, 25×, 50×, 100× ou 500× o valor da aposta. Recolha três trevos no mesmo giro para ganhar 5 giros grátis, ou compre um giro especial: Caça ao bônus (3× a aposta), Festa da pipoca (10×), Grade máxima (25×), Fuga do Urubu (25×), Bônus (100×) ou Super bônus (500×). Quem para num túnel, ou cai na frente dele, atravessa a grade de trem se tiver o que comer do outro lado. A chave solta o Urubu, que come as pedras até alguém vencer o duelo e levar a Recompensa dele; se ele derrubar os quatro, começa o Jogo das Moedas.
