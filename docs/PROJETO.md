**[4.8.0 publicada em 19/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.8.0)** — controle de acesso por transmissão, novo visual do bot de música e mudanças visuais no Teletela. Release desktop publicada com sete artefatos conferidos e atualização automática de Windows/Linux validada pelos manifestos públicos. Deploy na Oracle concluído com backup prévio íntegro, serviços ativos e hashes conferidos.

**[4.7.0 publicada em 17/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.7.0)** — clipes de voz de 10 a 60 segundos com envio para um canal de texto. Teste entre dois clientes Electron aprovado. APK de teste 4.7.0 (código 18), dez anexos conferidos e atualização automática de Windows/Linux validada pelos manifestos públicos. Deploy na Oracle concluído com backup íntegro, serviços ativos e hashes de servidor, interface e gravador iguais aos locais.

**[4.6.0 publicada em 14/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.6.0):** Assistir juntos experimental, download da extensão, volume de transmissão até 300% e compatibilidade do bot de música. Release e deploy concluídos; reprodução real entre navegadores e Netflix ainda precisam de validação.

**[4.5.1 publicada em 13/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.5.1):** correções de segurança e ajustes no SFU. Testes anteriores aproveitados a pedido do dono; pacotes, popup de novidades e saúde dos serviços conferidos.

**[4.5.0 publicada em 09/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.5.0):** mensagens privadas e temporárias, marcações com foto, prévia arrastável e fotos dos amigos. Cliente e servidor atualizados; testes anteriores aproveitados a pedido do dono.

# Teletela: documentação do projeto

**[4.4.0 publicada em 09/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.4.0):** presença, atividades, redesign, avatares do histórico, teste de microfone e Membros redimensionável. Cliente e servidor atualizados; testes anteriores aproveitados a pedido do dono.

**[4.3.3 publicada em 05/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.3.3):** canal de Ausentes bloqueia o microfone de todos,
inclusive administradores, e restaura o estado anterior ao sair. Novo bundle Flatpak
experimental nos downloads do GitHub, com atualização manual. APK 4.3.3/código 13.
Release e servidor atualizados a pedido do dono, com backup prévio e saúde pública conferida.

**[Versão 4.3.2 publicada em 02/11/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.3.2):** correção da conexão alternativa HTTP quando WebSocket falha.
Validação na interface instalada: conexão normal, bloqueio de WebSocket, entrada no canal e
retomada após queda. Release desktop e servidor atualizado para navegador, com backup prévio
e saúde pública conferida. Android permanece na 4.3.1/código 12.

Tudo o que precisa pra entender, rodar, mudar, publicar e manter o Teletela. Escrito pra quem
for mexer no código, inclusive agentes de IA (Claude Code, Antigravity, etc.) em outra conversa.

**[4.3.1 publicada em 31/10/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.3.1):** transmissão em janela normal no desktop,
tela cheia em outro monitor, cabeçalho integrado e controles flutuantes com ocultação
automática. APK 4.3.1/código 12 acompanha a interface; PiP móvel preservado.

**[4.3.0 publicada em 31/10/2026](https://github.com/Castzzz/Teletela/releases/tag/v4.3.0):**
amigos, membros na lateral, tempo individual por canal, exclusão do Geral, barra em tela
cheia e captura nativa Android. APK 4.3.0/código 11. Servidor atualizado e saudável.
Os registros abaixo de desenvolvimento local descrevem as etapas anteriores à publicação.

**Pedidos e andamento:** pendências atuais (`notas/PENDENCIAS.md`, fora do git) e ideias futuras (`notas/IDEIAS-FUTURAS.md`, fora do git).
Registros antigos dessas listas ficam em `notas/historico/`; datas e branches citadas no
histórico descrevem a situação daquela época. Contas/amigos já estão publicados desde a 4.3.0.

**Versão 4.1.0 (28/10/2026):** miniplayer, modo cinema, privacidade inclusive para o dono,
dados de RPG, início/ícones renovados, chat central e contas opcionais. O APK acompanha
a atualização e permite alternar câmera frontal/traseira. Múltiplos servidores ficam para depois.

**Versão 4.2.0 publicada (30/10/2026):** inicialização
com o PC, busca, diagnóstico, categorias/ordenação, apelido só em voz pelo próprio perfil,
download de imagens, ausentes e personalização. O APK passa a 4.2.0/código 9. Os registros
abaixo sobre branches e testes locais descrevem as etapas anteriores à publicação.

**Versão 4.2.1 publicada (30/10/2026):** tempo diário de call por pessoa,
com pausa fora da voz, persistência e reset à meia-noite de Brasília. APK código 10.

**Incluído na 4.3.0 (31/10/2026):** amigos por conta, barra inferior com ocultação automática
em tela cheia e captura nativa de tela/áudio no Android. Lista de membros do servidor na
lateral, com online/offline e busca, e exclusão do Geral por quem gerencia canais.

> O nome antigo era **Telinha**. O app virou **Teletela** na 2.0, mas muita coisa por dentro
> continua com o nome antigo de propósito (pasta do repositório, `appId`, serviços da VM,
> chaves de preferências). Veja [Nomes que não podem mudar](#nomes-que-não-podem-mudar).

---

## Sumário

1. [O que é](#1-o-que-é)
2. [Como funciona (arquitetura)](#2-como-funciona-arquitetura)
3. [Organização das pastas](#3-organização-das-pastas)
4. [Rodar no seu PC](#4-rodar-no-seu-pc)
5. [Testes](#5-testes)
6. [Publicar uma versão (release)](#6-publicar-uma-versão-release)
7. [Atualizar o servidor (deploy)](#7-atualizar-o-servidor-deploy)
8. [O servidor na nuvem (VM da Oracle)](#8-o-servidor-na-nuvem-vm-da-oracle)
9. [Dados guardados](#9-dados-guardados)
10. [Protocolo: eventos do Socket.IO](#10-protocolo-eventos-do-socketio)
11. [Onde fica cada funcionalidade no código](#11-onde-fica-cada-funcionalidade-no-código)
12. [Convenções](#12-convenções)
13. [Armadilhas conhecidas](#13-armadilhas-conhecidas)
14. [Checklist pra uma mudança](#14-checklist-pra-uma-mudança)

---

## 1. O que é

Um "Discord pequeno" pra um grupo de amigos: canais de voz, transmissão de tela com o som do PC
separado do microfone, chat, canais de texto que ficam salvos, soundboard, perfil personalizado
e um admin pra moderar.

- **App desktop** (Electron) pra Windows e Linux, com atualização automática pelo GitHub Releases.
- **Android em teste** (`android/`): APK com a mesma interface empacotada em WebView e serviço
  nativo para a chamada. Veja [ANDROID.md](ANDROID.md) para compilar, instalar e testar.
- **Servidor** (Node + Socket.IO) que cuida de canais, chat, presença e moderação.
- **SFU** (Go + Pion WebRTC) que repassa voz, tela e câmera: cada um manda uma vez só pro
  servidor e ele distribui pra quem está assistindo.
- A sala "oficial" roda numa VM grátis da Oracle em **https://colheitafartus.duckdns.org**.
- **Protótipo de 09/11/2026:** a abertura prioriza a sala oficial e os amigos online.
  A hospedagem pelo app foi retirada; o servidor ainda pode ser executado manualmente
  com `npm start` para desenvolvimento, sem SFU e com mídia P2P. Na branch
  `prototipo/comandos-chat-e-fotos-amigos`, a miniatura da transmissão em canais de texto é
  arrastável, o chat suporta `/t <1..600> <msg>` (temporária) e `/w` / `/whisper @pessoa <msg>`
  (privada sem persistência em disco), e as fotos dos amigos (inclusive WebP/GIF) são
  resolvidas na tela inicial e na aba Amigos via `resolveFriendAvatar` (`server.js`).

Repositório público: https://github.com/Castzzz/Teletela

## 2. Como funciona (arquitetura)

```
        App desktop (Electron)                          VM Oracle (colheitafartus.duckdns.org)
 ┌──────────────────────────────────┐            ┌──────────────────────────────────────────┐
 │ electron/main.cjs                │            │ Caddy :443 (HTTPS automático)             │
 │  - janela, atalhos, atualização  │            │   /sfu/*  → telinha-sfu   :8081 (Go)      │
 │  - serve public/ em telinha://app│  Socket.IO │   resto   → telinha-server:8080 (Node)    │
 │                                  │ ─────────► │                                          │
 │ public/ (a interface da sala)    │            │ server.js: canais, chat, texto, perfil,   │
 │  app.js, audio-manager.js, ...   │  WebRTC    │   admin, soundboard, senhas pro SFU       │
 │                                  │ ─────────► │ sfu/main.go: repassa voz/tela/câmera      │
 └──────────────────────────────────┘ (UDP/TCP   │   (porta de mídia 50000 UDP/TCP)          │
                                        50000)   └──────────────────────────────────────────┘
```

Pontos importantes:

- **Conexão em redes com bloqueio de WebSocket (4.3.2):**
  `public/app.js` usa `transports: ['websocket', 'polling']` com `tryAllTransports: true`.
  Só listar os dois transportes não ativa a alternativa quando o primeiro falha: sem
  essa opção o app repetia WebSocket e nunca tentava HTTP, mesmo com HTTPS acessível.
  A alternativa usa o mesmo domínio/certificado e mantém autenticação; não substitui
  WebRTC para voz/tela. Teste na interface instalada com bloqueio real de requisições
  WebSocket e reconexão: `electron tests/connection-fallback-browser.cjs`.
- **A interface vem instalada no app.** O Electron serve a pasta `public/` empacotada pelo
  protocolo `telinha://app` (`electron/app-protocol.cjs`) e passa o endereço da sala em
  `?server=https://...`. Do servidor só vem a conexão Socket.IO e os arquivos de mídia
  (`/api/avatar/...`, `/api/banner/...`, etc.). **Mudou `public/`? Precisa de release**, não
  basta o deploy.
- Pelo navegador também funciona: aí a página vem do próprio `server.js` (que serve `public/`).
- Abrir o site ou a sala pelo app começa **fora da call**, inclusive ao recarregar e com
  `?channel=` ou um canal salvo por versões antigas. O perfil é enviado ao conectar para
  usar texto sem voz. `prefs.micOn` guarda a escolha de mutado/desmutado entre aberturas;
  sem preferência salva, começa mutado. Restaurar o botão não abre a captura: ao entrar na
  call, ela é aberta se o mic estiver ligado. Clicar num canal preserva o estado escolhido
  no dock, inclusive ao sair e entrar de novo. Moderação não sobrescreve a escolha salva;
  ensurdecer pelo botão salva o mic desligado e restaurar o áudio salva o estado recuperado.
  Falha ao abrir o microfone volta ao mute e salva esse estado. Reconectar após uma queda
  de rede retoma apenas a call já escolhida nessa janela, mantendo o estado do microfone.
- **Sala na nuvem:** voz, tela e câmera passam pelo SFU. O `server.js` dá uma senha temporária
  (HMAC com `SFU_SECRET`) pra cada conexão no SFU (evento `sfu-token`). Salas do SFU:
  `<canal>__<id>` (tela 1), `<canal>__<id>__cam`, `<canal>__<id>__voz`, `<canal>__<id>__s2`,
  `<canal>__<id>__s3` (telas extras).
- **Servidor local de desenvolvimento:** `npm start`, sem SFU (`SFU_SECRET` vazio),
  usa mídia P2P. O Electron não inicia mais servidor local nem túnel; na abertura, o fluxo
  principal entra na sala oficial e **Entrar por outro link** aceita outro endereço.
- **Áudio no cliente:** Web Audio. Vozes passam por um ganho que o "ensurdecer" zera; as
  transmissões passam por outro (dá pra continuar ouvindo as telas ensurdecido). Tudo termina
  no volume geral. Os avisos de entrada/saída da call vão direto ao `outputGain` e continuam
  audíveis ao ensurdecer, respeitando as preferências e o volume desses sons.
  Veja `VolumeMixerManager` em `public/audio-manager.js`.
- **Microfone (3.9.0):** revertido ao processamento da 3.7 por relato de áudio estranho.
  `microphone.js` usa RNNoise opcional → ganho manual → destino Web Audio, sem GTCRN,
  compressão, limitador ou reforço automático. Correção local de 08/11/2026: filtro e destino
  explicitamente mono para eliminar a perda de 6 dB causada por um canal vazio no RNNoise.
  `prefs.micOn` lembra o mute; `micGain` controla 0–300%. O modo antigo `ia-leve` é
  tratado como IA/RNNoise. A troca de filtro preserva o mute e libera a captura anterior.
  Os perfis opcionais de pausa usam a probabilidade de fala calculada pelo RNNoise a cada 10 ms. Após 200 ms sem fala detectada, o ganho desce gradualmente até −12 ou −24 dB antes do ganho manual.
  DIAGNOSTICO-MICROFONES.md (`notas/DIAGNOSTICO-MICROFONES.md`, fora do git) guarda o diagnóstico atual e o experimento histórico.
- **Celular:** `mobile.css` e `mobile.js` usam navegação própria: Canais e Você.
  A call e o chat abrem em telas separadas; uma faixa compacta mantém mute e saída da call
  disponíveis ao navegar. Os botões móveis disparam os controles originais, sem duplicar
  a lógica de WebRTC. Configurações abrem por assunto e ações de mensagem usam uma folha
  embaixo. O layout desktop continua em `style.css`/`redesign.css`.
  O APK usa `WebViewAssetLoader` em `https://appassets.androidplatform.net/` para
  servir os arquivos instalados, conectando ao mesmo Node/SFU do desktop. A ponte
  `TeletelaAndroid` recebe o estado da call e abre a escolha de saída de áudio.
  `CallService` mantém uma notificação e o serviço de microfone/reprodução enquanto há call.
  A saída nativa carrega um ID da chamada: o encerramento assíncrono de um serviço antigo
  não pode tirar a pessoa da call seguinte. Ao sair, a captura é fechada, preservando a
  escolha do botão para a próxima entrada.
  PiP nativo usa `mobile-pip.js` e `MainActivity`: vídeo remoto em uma janela do sistema
  ao minimizar, sem duplicar a captura ou mudar o mixer. Detalhes em [ANDROID.md](ANDROID.md).
  Compartilhar a tela do celular exige integração MediaProjection e ainda não existe.

### Assistir juntos por extensão (experimental, 4.6.0)

Implementação solicitada pelo dono para YouTube e Netflix com extensão ligada ao
Teletela. Na preparação da 4.6.0 foram conferidos o painel no Electron, pareamento,
autenticação, sincronização por HTTP e download do ZIP. Reprodução entre navegadores
reais, anúncios e Netflix ainda precisam de validação.

- `watch-together.js` no servidor mantém uma sessão efêmera por canal de voz, com guia,
  participantes, link canônico, posição, taxa, âncora temporal e revisão dos comandos.
  Não grava histórico nem credenciais em disco. Não usa o SFU nem retransmite mídia.
- `public/watch-together.js` e `.css` criam o painel **Assistir juntos** na barra superior,
  no chat e em Opções da chamada no celular. A sessão é descoberta pelos membros da call; participar é explícito.
  Qualquer participante pode assumir o guia. Quem guia pode encerrar para todos; sair
  da call, ser movido/expulso ou desconectar revoga os próprios códigos/tokens. Se o guia
  sair da sessão/call, ela termina. Não há retomada automática após reconectar o app.
- A extensão Manifest V3 fica em `public/watch-extension/`, para Chrome/Edge/Brave no
  computador; extensão 0.2.0 acrescenta Firefox 140+, disponível pelo download do
  servidor desde 14/11/2026 (instalação temporária, sem assinatura Mozilla).
  O manifesto combina `background.service_worker` para Chromium 121+ e
  `background.scripts` para Firefox, com ID fixo `assistir-juntos@teletela`.
  Os scripts escolhem `browser` quando disponível e usam `chrome` como alternativa.
  O popup solicita permissão apenas para o host do servidor informado no
  código (HTTPS, ou HTTP em localhost/127.0.0.1). Só a aba selecionada é sincronizada.
  As credenciais ficam em `chrome.storage.session`, acessível pelos contextos confiáveis
  da extensão, sem cookies/senhas dos serviços. Fechar o navegador exige parear de novo.
- Cada pessoa gera um código próprio com 32 bytes aleatórios, uso único e validade de
  cinco minutos, vinculado ao socket já autorizado na call. A troca entrega outro token,
  de até 12 horas, válido somente enquanto esse socket continuar participante da sessão.
  Gerar outro código revoga a conexão anterior. Nunca colocar códigos reais em logs/docs.
- `background.js` faz as requisições autenticadas; `content.js` lê/controla o vídeo e
  consulta a sessão uma vez por segundo. Eventos do guia também enviam atualização
  imediatamente. A revisão de comandos permite corrigir play/pausa e avanços pequenos;
  deriva acima de 1,25 s gera busca com intervalo mínimo. Não promete sincronismo exato.
  Ausência de relatos do guia por seis segundos suspende o estado reproduzindo.
- No YouTube, usa o elemento de vídeo no próprio site, detectando `.ad-showing` para
  suspender sincronização durante anúncios. Na Netflix, `netflix-bridge.js` roda no
  contexto da página e tenta a API interna do player, com alternativa no elemento de
  vídeo. Nenhum token do Teletela entra nessa ponte. Essa API pode mudar e **a Netflix
  ainda precisa de validação real**. Planos Netflix com anúncios e vídeos ao vivo não
  são suportados; autenticação, acesso ao título, idioma e legendas são individuais.
- Som/volume saem pelo navegador e não passam pelo mixer/ensurdecer do Teletela.
  Navegador pode exigir clique em play. Travamentos de um participante não pausam todos.
  Troca de vídeo acompanha o guia somente na aba escolhida, com player já aberto;
  o popup também oferece **Abrir vídeo da sessão**. Não abre abas sem ação do usuário.

Eventos Socket.IO (payload `{}`, com ack `{success, ...}`): `watch-together:state`,
`:join`, `:pair`, `:lead`, `:leave`, `:stop`. `watch-together:state` também é emitido
com `{channelId, session}` para os sockets da call; clientes fora dela não recebem a sessão.
HTTP: `POST /api/watch-together/pair` troca `{code}`; `POST .../sync` recebe `{report}`;
`POST .../status` consulta sem marcar uma aba como conectada; `POST .../disconnect`
revoga o token. Estes três últimos exigem `Authorization: Bearer <token>`, com nova
conferência do socket/membro/canal em cada requisição. Limites: JSON de 4 KiB, 20
requisições/s por token e 30 ações Socket.IO a cada dez segundos por socket.

`GET /api/watch-together/extension.zip` entrega somente os oito arquivos públicos
permitidos da extensão, em ZIP gerado sem ferramentas externas. `npm run watch:extension`
gera o mesmo pacote em `dist/Teletela-Assistir-Juntos.zip`, sem iniciar servidor.
[Instruções de instalação manual](../public/watch-extension/LEIA-ME.md).
`package.json` e `deploy/oracle/deploy.sh` incluem o novo módulo do servidor nos pacotes;
esta mudança exige **release + deploy**; publicação autorizada pelo dono em 14/11/2026.

### Transmissão em janela no desktop

O botão ⧉ / atalho P usa `public/stream-window.js` para abrir o player local
`stream-window.html` em uma janela Electron normal, com moldura, maximização e tela cheia. O cabeçalho arrastável usa `titleBarOverlay`
com botões nativos no Windows/Linux e `hiddenInset` no macOS; as cores acompanham
o tema da sala pelo processo principal. A barra flutuante do player usa tokens dos
três temas, SVGs e botões compactos em larguras menores que 540 px.
`electron/stream-window.cjs` libera somente esse endereço e nome de janela no
`setWindowOpenHandler`; links HTTP(S) continuam no navegador. A janela compartilha o
MediaStream já recebido, sem nova conexão WebRTC, e reproduz o vídeo sempre mutado:
o áudio continua no mixer da sala, sem duplicar som nem ignorar volume/ensurdecer.
Reabrir a mesma transmissão fecha a janela; escolher outra reutiliza o player. A remoção
da transmissão, navegação ou fechamento da sala fecha o player. Fechar só o player
não para tracks nem interrompe a call: o vídeo volta imediatamente ao palco. Enquanto o
player está aberto, o vídeo do palco recebe apenas as tracks de áudio (ou fica sem
`srcObject` se não houver áudio), preservando o mixer sem renderizar o vídeo duas vezes.
O palco mostra um aviso de transmissão no popup. Trocar a transmissão do player restaura
a anterior no palco; o áudio do popup continua audível mesmo ao focar outra aba.
Navegador e Android mantêm o PiP anterior.

**Volume da transmissão.** Na barra da call é um botão como os outros (`#btn-stage-volume`), que abre o controle em
cima dele; no palco com menos de 640 px o controle fica direto na barra. A rodinha em cima do botão muda de 5 em 5%.
A janela separada tem o mesmo controle (barra, rodinha no vídeo, setas e M): quem mexe no som é a sala
(`lerVolume`/`mudarVolume` em `createStreamWindow`), então os dois lados andam juntos.
Os controles do player somem após 3 segundos sem interação, inclusive com foco ou
ponteiro parado nos botões. Eventos de mouse, foco e teclado revelam a barra novamente.
**Fixar por cima** (5.5.0): botão de alfinete (`#pin-on-top`) na barra do player. O player
não tem preload, então quem liga o botão é a sala (`ligarFixar` em `stream-window.js`), que chama
`electronAPI.fixarTransmissao` → IPC `fixar-transmissao` → `setAlwaysOnTop(…, 'floating')` nas
janelas filhas (`stream-window.cjs`, só aceita pedido da janela dona). O botão mostra o que
`isAlwaysOnTop()` devolveu e o selo "Por cima" na barra de título fica visível com os controles
escondidos. A escolha fica em `localStorage` (`teletela_transmissao_fixada`) e vale pra próxima
janela. No Wayland o botão nem aparece (o compositor não deixa); no headless dos testes
`isAlwaysOnTop()` volta falso.
Validação com dois clientes WebRTC reais: `npm run test:stream:ui`.

Os controles de volume usam `public/stream-volume-control.js` na barra do palco e nos
vídeos do mosaico. No palco individual o controle sobre o vídeo fica oculto, evitando
duplicação. O alto-falante alterna mute/restauração do último volume positivo por
transmissão, guardado só durante a sessão; o percentual restaura 100%. O volume salvo por
perfil continua no fluxo existente. A barra usa escala de 0–300 e os três temas.
Correção local de 13/11/2026 (sem release/deploy): `attachScreenStream` e
`applyStreamGain` ainda limitavam o ganho a 2, embora o controle e `setStreamVolume`
aceitassem 300%. Ambos agora usam `MAX_STREAM_VOLUME_PERCENT`. Testes precisam conferir
o ganho aplicado e a amplitude na saída, além do percentual/retorno do setter.
`npm run test:stream:ui` mede o áudio recebido por WebRTC após o `outputGain` com os
sliders da interface: transmissão em 50/100/150/200/250/300% e geral em 0/50/100/200%.
Isso verifica o sinal antes da saída do sistema; não simula o mixer do Windows/Linux
nem a rede dos amigos. O relato de não mudar acima de 100% e de falhar ao reduzir
o geral ainda não foi reproduzido nesses testes locais.
Redesign local de 12/11/2026: validado posteriormente no Electron com SFU/P2P,
incluindo mute, restauração do volume anterior, retorno a 100% e os três temas.

O diagnóstico diferencia resolução recebida, enviada e da captura (`media-source`, quando
disponível). Em recepção, a limitação de envio só pode ser conferida no cliente emissor.
Se o envio estiver menor que a captura, o painel mostra um aviso sem presumir CPU/banda.
Essa melhoria é informativa: não altera presets nem a adaptação da transmissão.
O painel também mostra meta do encoder, banda estimada da conexão (somente no envio)
e transporte UDP/TCP; os valores vêm de `getStats`, sem presumir capacidade da internet.
Também mostra quem codifica/decodifica (`encoderImplementation`/`decoderImplementation` e
`powerEfficientEncoder`/`Decoder`): "Placa de vídeo" ou "Processador".

**Codec da transmissão (5.0).** `public/video-codec.js` consulta
`navigator.mediaCapabilities.encodingInfo({ type: 'webrtc' })` uma vez por sessão e só prefere
H.264 (`setCodecPreferences`, básico 42e01f com packetization-mode=1 na frente) quando o H.264
é `powerEfficient` (placa de vídeo) e o VP8 não. Sem placa, o H.264 cairia no OpenH264 do
processador e não ganharia do VP8, então fica VP8. Vale pra tela e câmera, em SFU e P2P; a voz
não muda. O SFU registra H.264 (PT 102) além do VP8 (PT 96) e repassa sem recodificar; todo
espectador recebe o codec que o emissor escolheu (Electron e WebView do Android decodificam os
dois). Cliente antigo continua oferecendo VP8 primeiro; SFU antigo responde VP8 ao cliente novo.
Para testar: `localStorage['teletela-codec-video'] = 'h264'` ou `'vp8'` força um deles;
`TEST_SFU=1 TEST_CODEC=h264` no `tests/stream-window-browser.cjs` confere o H.264 chegando.

A oferta inicial de vídeo usa `public/stream-start-bitrate.js` em SFU e P2P para indicar
`x-google-start-bitrate`: metade do teto escolhido, limitada a 2 Mbps para tela e
600 kbps para câmera. Redes identificadas como 3G limitam a dica a 500 kbps; em
2G/slow-2g ela não é aplicada. Áudio, RTX, seções rejeitadas/inativas e de recepção
ficam fora do ajuste. Se o navegador rejeitar a dica e a sinalização continuar estável,
a negociação tenta a oferta original. Nenhum piso de bitrate é imposto; o navegador
continua adaptando e o teto existente permanece. A indicação é aplicada na criação
da conexão, sem temporizador de reinício do estimador. Mudança só no cliente: precisa
de release para o desktop. Testes autorizados depois pelo dono: o Chromium aceitou as
indicações de 600 kbps na câmera e 2 Mbps na tela, sem recorrer à oferta alternativa.
Com fonte sintética 1080p60 e SFU local recompilado, primeiro quadro em 700 ms e
1920 × 1080 recebidos após 2,5 s; em P2P, 454 ms e 640 × 360 após 2,5 s. São medições
locais de uma execução, sem comparação antes/depois e sem simular a rede dos amigos;
não comprovam a correção do atraso relatado. Uma execução P2P teve timeout na ocultação
dos controles do popup; passou na repetição, sem causa confirmada. Testes gerais (62),
áudio/câmera/WebRTC (36) e bitrate/diagnóstico (8, incluindo duas regressões já contadas
nos 36) passaram. Ver `tests/stream-start-bitrate.test.js`,
`tests/transmission-diagnostics.test.js` e `tests/stream-window-browser.cjs`.

## 3. Organização das pastas

```
server/                    Servidor da sala (Node). Vai só pra VM, não entra no instalador do app.
  server.js                Express + Socket.IO: canais, sinalização e chat; liga os outros módulos
  permission-store.js      Identidade persistente, propriedade, cargos e regras dos canais sem conta
  account-store.js, accounts-protocol.js  Contas, amigos e login
  *-store.js, direct-messages.js, private-calls.js, watch-together.js...  Dados e recursos da sala
  jogos/                   Atividades: 21, poker, roleta, aviãozinho, apostas, cassino e a que está em teste (comilanca.js)
    fichas-store.js        Carteira de coins que todos os jogos usam
    placar-store.js        Ranking por temporada e semanal, pódios e medalhas (placar.json)
sfu/main.go                SFU em Go (Pion). Compilado no deploy.
go.mod, go.sum             Dependências do SFU.

public/                    A interface (vai dentro do app E é servida pelo server.js)
  index.html               Toda a estrutura da tela, modais e o popup de novidades
  app.js                   Toda a lógica do cliente (~6400 linhas, dividido em seções numeradas)
  permissions.js           Cargos, propriedade e configurações de voz/texto por pessoa/cargo
  profile-identity.js       Chave local Ed25519 e prova de identidade no handshake
  mobile-pip.js            Seleção de vídeo e apresentação compacta do PiP Android
  audio-manager.js         Mixer de volume, ensurdecer, captura de áudio, VAD por temporizador (independe dos quadros da janela)
  microphone.js            Envio mono, reforço nativo, ganho manual e proteção de picos (teste)
  mobile.css, mobile.js    Layout por toque e integração com o APK Android
  celular-jogos.css, .js   Atividades no celular: barra única, menu "⋯", "voltar" por passos e pinça (criarPinca)
  style.css                Estilos base + temas (escuro / preto / claro)
  redesign.css             O visual 3.0 (vale com <html data-look="novo">, fixo no index.html)
  icon.png                 Ícone (favicon, logo da barra de cima, janela)
  sounds/amigo-1..9.ogg    Áudios de entrar/sair gravados pelos amigos. FORA DO GIT (veja §13)
  sounds/microfone-*.ogg   Avisos locais de mutar/desmutar (também fora do git)
  sounds/audio-*.ogg       Avisos locais de desativar/restaurar o áudio (fora do git)
  sounds/controle-alternativo-*.ogg  Segunda dupla de avisos, compartilhada entre mic/áudio
  vendor/emoji-picker/     Seletor de emojis (emoji-picker-element, copiado; ver README.txt dele)
  vendor/noise-suppressor/ RNNoise, WASM local e licenças

electron/
  main.cjs                 Processo principal: janela, tela inicial e prévia de amigos,
                           captura de tela/áudio, atalhos globais, auto-update, preferências
  game-activity.cjs         Catálogo de jogos, leitura local dos processos e tempo da atividade
  preferences.cjs          Preferências atômicas e cópia independente da identidade
  preload.cjs              Ponte segura (window.electronAPI) entre a página e o main
  app-protocol.cjs         Protocolo telinha://app que serve public/ empacotado
  connect.html             Tela inicial (sala principal, amigos e outro endereço)
  connect.css / connect.js  Visual e interação da abertura
  launcher-preview.cjs      Consulta autenticada de amigos, sem anunciar presença
  bin/                     telinha-audio.exe compilado (FORA DO GIT, gerado no build)

native/win-audio/          Auxiliar do Windows que captura o som de UM programa só (C++)
native/controle-linux/     O mesmo no Linux, por /dev/uinput (Rust, sem dependências)
native/controle/           Auxiliar do Windows que repete controle, teclado e mouse do amigo (C++; vigem/ é o ViGEmClient, MIT)
android/                  APK Android (WebView local, permissões e serviço da call)
scripts/build-android.sh  Gera somente o APK de teste, sem publicar nem alterar a VM
build/                     Ícone do app pro electron-builder (icon.svg é a fonte; png/ico gerados)
  telinha.desktop          Atalho de menu pro Linux
deploy/oracle/
  deploy.sh                Roda no SEU PC: backup, compila, empacota, manda pra VM e chama o install
  config.sh                IP da VM, domínio e chave SSH (os outros scripts leem daqui)
  backup.sh / restore.sh   npm run backup / npm run restore (dados da sala ↔ ~/Teletela-backups)
  backup-auto.sh           npm run backup:auto (timer diário no seu PC)
  install.sh               Roda NA VM: instala Node/Caddy, serviços systemd, firewall, segredos

tests/
  *.test.js                Testes de lógica e de servidor (npm test roda todos)
  *-browser.cjs            Testes de tela, sempre por npm run teste:tela
  m4-channels-admin.test.js  Teste de integração grande: sobe o server.js de verdade
  helpers/                 Utilitários (mocks de WebRTC, páginas de teste)

README.md                  Curto: o que é, download, instalar, problemas comuns e anotações de dev
docs/PROJETO.md            Este arquivo
docs/RECUPERAR-SERVIDOR.md Passo a passo pra recriar a sala se a VM sumir
AGENTS.md / CLAUDE.md      Links pro guia dos agentes de IA, que fica em notas/ (fora do git)
```

## 4. Rodar no seu PC

Pré-requisitos: Node 20.11+ (o projeto usa Node 26 no PC do dono), **Electron instalado no
sistema** (o `npm run app` usa o `electron` do sistema; não há Electron em `node_modules`),
e Go (só pra mexer no SFU; está em `~/.local/go/bin` no PC do dono).

```bash
npm install
npm run app        # abre o app desktop (usa o Electron do sistema)
npm start          # só o servidor, em http://localhost:8080 (abra no navegador)
npm run dev        # servidor reiniciando ao salvar o server.js
npm run sfu        # SFU local (go run ./sfu), raramente necessário
```

Variáveis de ambiente do `server.js`:

| Variável | Pra quê | Padrão |
|---|---|---|
| `PORT` | Porta HTTP | `8080` |
| `TELINHA_DATA_DIR` | Pasta onde ficam canais, histórico de texto, soundboard | vazio = tudo temporário (some ao reiniciar) |
| `ADMIN_KEY` | Antiga chave de admin, mantida apenas para compatibilidade de entrada na sala | vazio = sem esse atalho |
| `OWNER_KEY` | Chave exclusiva para assumir/recuperar a propriedade | vazio = apenas proprietário já vinculado |
| `SFU_SECRET` | Liga o SFU e assina as senhas dele | vazio = sem SFU (P2P) |
| `SFU_PATH` | Caminho do websocket do SFU atrás do Caddy (mandado pro cliente junto com a senha) | `/sfu/ws` |
| `TELINHA_MUSIC` | Liga o bot experimental de música nos canais de voz | desligado; `1` liga |
| `MUSIC_PROXY` | Proxy opcional (ex: `socks5://127.0.0.1:40000`) passado ao `yt-dlp` para contornar bloqueios de IP de datacenter no YouTube | vazio = conexão direta |
| `MUSIC_COOKIES_BASE64` | Sessão opcional de uma conta dedicada do YouTube: arquivo Netscape codificado em base64, guardado somente no `telinha.env` da VM | vazio = sem autenticação |

Exemplo de servidor local completo pra testar admin e dados salvos:

```bash
PORT=3999 OWNER_KEY=segredo-dono TELINHA_DATA_DIR=/tmp/teletela-data node server/server.js
```

Sem `SFU_SECRET` a transmissão vai P2P, o que é ótimo pra testar no mesmo PC.

O **K7** aparece na call quando o servidor habilita música. O painel em `public/music.js` e `public/index.html` abre na lateral da sala e acompanha o palco em tela cheia. A conversa guarda até 60 mensagens no aparelho enquanto a pessoa estiver no canal. A troca de canal ou desconexão limpa os pedidos locais. As buscas e a fila usam o protocolo de música existente. O avatar compartilhado pela sala e pelo modo cinema fica em `public/k7.svg`.

### Laboratório isolado do bot de música

`npm run music:setup` instala o yt-dlp oficial em `.cache/music-lab/` (fora do git),
conferindo SHA-256. O laboratório exige Python 3.10+, Node 22+ para os desafios JavaScript
do YouTube e FFmpeg. Não modifica dependências nem pacotes do sistema.
Quando chamado dentro do Electron, o extrator deve usar `node` do PATH, nunca
`process.execPath` (que nesse caso abre outro Electron em vez do runtime de console).
`npm run music:lab` abre um Express independente em **127.0.0.1:3998**, sem importar
`server.js`, conectar à VM nem ler dados/perfis da sala. `MUSIC_LAB_PORT` troca a porta;
`MUSIC_YTDLP` pode indicar outro executável yt-dlp já instalado.

`music/source.mjs` (reexportado por `scripts/music-lab/resolver.mjs`) identifica vídeos e faixas Spotify pelo
oEmbed público, busca cinco versões no YouTube e prepara MP3 temporário usando yt-dlp +
FFmpeg; `broadcast.mjs` executa **uma reprodução central** no ritmo real e distribui os
mesmos blocos MP3 por HTTP para todos; `server.mjs` coordena busca, reprodução, parada,
eventos SSE e arquivos temporários. Os clientes só decodificam a transmissão recebida.
O ponto de entrada tardia é o ponto atual do bot, não o começo do arquivo. O volume é local.
O K7 e o laboratório aceitam vídeos gravados de até 90 minutos e 256 MB de áudio de entrada. O laboratório usa
uma preparação de áudio por vez e uma busca por vez. Limpa a faixa ao fechar seu FFmpeg e
o diretório temporário ao encerrar o processo por Ctrl+C/SIGTERM.

**Limites do laboratório HTTP:** oEmbed Spotify só informa o título, sem garantir o artista; mostrar
as versões e permitir ajuste manual evita prometer correspondência exata. Playlists/álbuns
ainda são recusados. Identificar o link ou encontrar uma versão não prova que o áudio
funciona: testar a preparação e a escuta. YouTube pode bloquear downloads, inclusive
dependendo do IP; sucesso no PC não valida a Oracle. HTTP MP3 central permite conferir a
distribuição, mas os buffers dos navegadores podem diferir em segundos. A integração das
calls descrita abaixo já transmite Opus por WebRTC/SFU, com permissões e fila por canal.

`npm run test:music` cobre a distribuição real com FFmpeg, dois ouvintes, entrada tardia,
validação de links, origem local e cancelamento. `npm run test:music:ui` verifica dois
ouvintes Electron, áudio efetivo, volume individual, temas e tela estreita com um tom
gerado localmente. `MUSIC_LAB_REAL=1 npm run test:music:ui` faz o mesmo percurso com uma
faixa Spotify pública e a versão correspondente no YouTube (usa internet).
Andamento e próximos passos: TESTE-BOT-MUSICA.md (`notas/TESTE-BOT-MUSICA.md`, fora do git).

### Bot experimental nas calls (teste local)

`npm run music:build` compila `cmd/music-publisher/` e o SFU para `.cache/music-lab/`.
`npm run music:call` inicia o servidor normal só em **127.0.0.1:3999**, com música habilitada,
dados/credenciais temporários e WebRTC direto. `npm run music:call:sfu` também sobe um SFU
isolado em portas livres, com segredo novo e ICE local. Nenhum dos comandos acessa a VM.
`MUSIC_CALL_PORT` troca a porta da sala. O SFU aceita `SFU_HOST` para limitar seu endereço
HTTP de escuta; o padrão de produção continua igual. Os comandos de teste usam `127.0.0.1`.

`music/manager.mjs` mantém uma fila em memória por canal (até 150 pedidos, até quatro canais
ativos), transmite uma faixa por vez, pré-carrega a próxima, descarta faixas que falham e avança após o fim. Parar
limpa a fila; pular preserva os próximos pedidos. Sair da última pessoa cancela preparação,
fecha as conexões do bot e limpa a fila. Faixas são apagadas após seus processos fecharem.
Pausa interrompe só o consumo de música na ponte Go e mantém Opus de silêncio a cada 20 ms.
O encoder não é suspenso por SIGSTOP e os receptores não ficam sem relógio RTP ao pausar.

`music/transport.mjs` executa um FFmpeg por canal para codificar Opus estéreo a 160 kbps,
48 kHz, pacotes de 20 ms. Opus em Ogg segue por TCP no loopback para a ponte Go/Pion.
`audio.go` separa os pacotes pelas tabelas de segmentos Ogg e controla a emissão com relógio
monotônico. Atrasos pulam posições RTP (perda/silêncio), sem enviar rajadas para recuperar
tempo. Pausa e falta de dados usam silêncio Opus, sem consumir a faixa nem acelerar depois.
Com SFU, a ponte
publica como host em `<canal>__musica` pelo protocolo existente: o SFU distribui aos ouvintes.
Sem SFU, a mesma faixa RTP é entregue a uma conexão WebRTC por ouvinte. O navegador nunca
abre um player de YouTube/Spotify; recebe apenas o áudio central do bot.

`prepareStream` resolve e guarda os metadados da fonte em cache por cinco minutos (até 64
entradas). Consultas simultâneas compartilham o trabalho; cancelar um consumidor não cancela
os outros. Após uma busca, a primeira versão pode adiantar a consulta em segundo plano.
Na primeira reprodução, o yt-dlp lê a fonte para stdout e o FFmpeg decodifica a partir do
pipe, sem MP3 intermediário nem espera pelo arquivo inteiro. `available_at` do YouTube é
respeitado: ignorar essa liberação causou 403 no teste com FFmpeg abrindo a URL diretamente.
A próxima faixa da fila pode ser baixada em formato original para evitar outra espera na
troca. Pular durante esse download o cancela e usa streaming. Cada operação tem sua pasta
temporária, removida ao terminar/cancelar. A pausa não pausa o encoder, e fim do encoder
não significa fim da música: a ponte avisa quando tocou todos os pacotes recebidos.
Ao encerrar, aguardar o evento `exit` e destruir os pipes: esperar somente `close` pode
travar se um stdout estiver pausado após o FFmpeg encerrar sua entrada.

Playlists YouTube usam extração plana paginada (`offset` e até 150 itens por página), sem baixar todas
as músicas para listar. Vídeo com `list=` mantém a opção de tocar só o vídeo ou carregar
a playlist explicitamente. Playlists/álbuns Spotify usam somente os dados públicos de
`open.spotify.com/embed/...`; não usam cookies de usuário nem credenciais. O leitor extrai
título/artista/URI de `__NEXT_DATA__`, ignora podcasts/arquivos locais e informa o limite
da leitura pública (listas grandes podem vir incompletas). Não pressupor que esse HTML é
uma API estável: falhas respondem com erro claro. Resolver as versões YouTube é adiado
para a reprodução/pré-carregamento, sem fazer 150 buscas antes de aceitar a lista. A fila aceita reordenação manual (`action: 'move'`) atualizando o pré-carregamento caso a primeira faixa mude.

`music/integration.mjs` registra eventos Socket.IO somente com `TELINHA_MUSIC=1`. Todos
derivam o canal da presença atual do socket; payloads não permitem escolher outro canal.
Buscar, adicionar e controlar exigem permissão de escrita e ausência de mute/deafen de
moderação. A busca guarda escolhas por socket/canal; adicionar exige uma dessas escolhas.
Consultar/assinar exige presença e visibilidade. Sinais usam a geração atual da faixa.
O token SFU de música é só de **viewer**, vinculado à identidade de mídia revogável já usada
pelas calls. O host só é criado pelo servidor; clientes não podem pedir esse papel.

`public/music.js` integra o botão de fone, o modal, a fila e a presença visual do bot, com
alternativa nas opções móveis. O áudio passa por `VolumeMixerManager.attachUserStream`
(`teletela-music-bot`), respeitando volume geral, saída de áudio e ensurdecer. O controle
individual é salvo como `musicVolume` nas preferências. Trocar de canal/desconectar fecha
a recepção. A interface continua escondida quando o backend não anuncia `music: true` em `me`.

Eventos: `music-get` → estado; `music-search` → versões; `music-enqueue` → pedido;
`music-control` (`pause`, `resume`, `skip`, `stop`, `remove`) → fila/reprodução;
`music-state` → atualização só aos membros da call; `music-subscribe`/`music-offer`/
`music-signal` → sinalização no modo direto; `sfu-token` com `kind: 'music'` → acesso pelo SFU.

`music-search` também retorna `playlist` com faixas e `nextOffset` quando o link é uma
coleção. `music-enqueue-playlist` aceita apenas IDs da página carregada pelo socket no
canal atual, com seleção e embaralhamento. A inclusão é atômica: se não couberem todas as
selecionadas, nenhuma entra. `music-control` aceita `shuffle` e `repeat` (`off`, `one`, `all`).
Repetir vale para fim natural; pular/erro não recolocam a faixa no início. Escolhas de
busca e cache da página são descartados ao desconectar.

Validação: `npm run test:music` testa laboratório, fila e autorização; `npm run test:music:call`
usa três janelas Electron, tom gerado, dois ouvintes no mesmo encoder, volume, deafen, pausa,
fila, isolamento e troca de canais. `MUSIC_TEST_SFU=1` repete pelo SFU;
`MUSIC_LAB_REAL=1 MUSIC_TEST_SFU=1` usa uma faixa Spotify real, buscando áudio no YouTube.
O teste mede cadência RTP e amostras alteradas por aceleração/desaceleração no receptor,
confere silêncio com relógio ativo durante a pausa e exercita seleção de playlist/repetição.
`go test -race ./cmd/music-publisher` testa páginas Ogg, pausa sem consumir música e atraso
do processo sem rajadas de recuperação.

O deploy compila a ponte para a arquitetura da VM e instala em
`/opt/telinha/bin/telinha-music-publisher`. Instala Python 3.10+ e FFmpeg/libopus via apt
na Ubuntu antes de parar a sala. Baixa o yt-dlp oficial com SHA-256, versão fixada em
`2026.11.23` (altere com `YTDLP_VERSION`), e instala em `/opt/telinha/bin/yt-dlp`.
Para evitar o bloqueio de IP de nuvem (`Sign in to confirm you're not a bot`) do YouTube na Oracle,
`install.sh` também instala `wireproxy` em `/opt/telinha/bin/wireproxy`, gera uma credencial
Cloudflare WARP em `/opt/telinha/data/warp.conf` (uma vez, modo `0600`) e sobe o serviço
`telinha-warp` (SOCKS5 em `127.0.0.1:40000`, em userspace, sem alterar rotas/interfaces da VM).
O serviço define `MUSIC_PUBLISHER`, `MUSIC_YTDLP`, `MUSIC_PROXY=socks5://127.0.0.1:40000` e
`TELINHA_MUSIC=1`; não altera os segredos da VM. `ENABLE_MUSIC=0` desativa o recurso e dispensa
as ferramentas no deploy. Após 3 falhas seguidas na fila, `music/manager.mjs` interrompe e limpa
o restante da fila para não tentar 50 faixas em cascata.
`MUSIC_ICE_SERVERS` usa o formato Pion: `urls` precisa ser uma lista, mesmo com um único
STUN (`[{"urls":["stun:stun.l.google.com:19302"]}]`). O formato string aceito pelo navegador
causava `invalid ICEServer` na ponte Go; a validação real na Oracle detectou e corrigiu isso.
Em 29/10/2026, o YouTube voltou a pedir confirmação de robô para parte das fontes mesmo
com WARP ativo e o yt-dlp estável atual. Outra faixa entregou áudio na mesma VM; não
tratar como bloqueio universal nem atribuir ao Chromium da interface. Resultados e limites
em DIAGNOSTICO-BOT-MUSICA.md (`notas/DIAGNOSTICO-BOT-MUSICA.md`, fora do git).
Nos testes posteriores, Firefox real e PO Tokens não resolveram a fonte bloqueada pelo
WARP. A ponte pelo PC entregou áudio, mas foi descartada pelo dono por depender dele ligado.
Uma sessão WARP nova entregou áudio inicialmente, mas voltou a falhar depois da ativação
autorizada e no controle isolado. A configuração anterior foi restaurada; somente WARP
foi reiniciado e o registro novo foi revogado. Renovar WARP não é uma correção validada.
O dono escolheu e autenticou uma conta Google separada num perfil exclusivo, sem acessar
o navegador pessoal. A sessão permitiu obter e decodificar as duas fontes e buscar cinco
resultados na Oracle, com o túnel do PC já encerrado. Com autorização, `music/source.mjs`
e o ambiente da VM foram atualizados em 29/10/2026, às 20:46 UTC; reiniciado somente Node.
A validação do código instalado com o ambiente do processo oficial confirmou busca e áudio;
saúde pública OK e clientes reconectados. SFU/WARP não foram reiniciados nessa ativação.

`MUSIC_COOKIES_BASE64` contém o arquivo Netscape da conta dedicada codificado em base64
(não é criptografia). O segredo persistente fica somente em `/etc/telinha/telinha.env`.
Cada execução do yt-dlp recebe um arquivo temporário `0600` em diretório `0700`, removido
ao encerrar o processo, inclusive em falha/cancelamento normais. Não passam cookies nos
argumentos, na interface nem em logs. O cache de fontes separa sessões por hash, além da
URL/busca/proxy. Sem a variável, permanece a extração anônima. Não usar cookies de conta
pessoal ou de outros sites; não reabrir a sessão exportada no navegador. Um encerramento
forçado do Node pode deixar cópias em `/tmp`; removê-las como operador com o bot parado.
Quando a sessão expirar, renovar via login manual e atualizar a variável com reinício
autorizado do servidor. Não há garantia contra novos bloqueios ou restrições da conta.
Em 13/11/2026, o dono relatou 403 em todas as músicas. A leitura isolada de uma música
falhou com o ambiente oficial, mesmo com extração fresca e serviços ativos; um vídeo
curto de controle entregou bytes. HLS não ofereceu formato e o acesso anônimo exigiu
confirmação de robô. O dono renovou o login em perfil Firefox exclusivo, mas a candidata
também retornou 403, inclusive sem WARP e em AAC/M4A; não foi aplicada. Perfil e cópias
temporárias removidos, serviços/configuração oficiais preservados. Após a pesquisa e
autorização para seguir só com alternativas gratuitas, excluir `web_embedded` resolveu
a leitura em processos isolados. A candidata de `music/source.mjs` usa
`youtube:player_client=default,-web_embedded` na extração e no download. Duas músicas
entregaram cinco segundos de áudio via `prepareStream` → `startMusicDownload` → FFmpeg,
com a conta/WARP atuais e sem instalar provedores. **Aplicada com autorização do dono
em 13/11/2026 às 22:14 de Brasília**, copiando somente esse módulo e reiniciando apenas
Node. Backup completo prévio e cópia da fonte anterior preservados. Código instalado
repetiu a obtenção/decodificação sem 403; saúde pública OK e quatro clientes reconectados.
Credenciais, SFU e WARP preservados; escuta na call ainda depende do grupo. Sem release
desktop ou publicação das outras mudanças locais. Detalhes em
DIAGNOSTICO-BOT-MUSICA.md (`notas/DIAGNOSTICO-BOT-MUSICA.md`, fora do git).
Servidores locais de desenvolvimento continuam com música desativada por padrão; as ferramentas
nativas não vão dentro dos instaladores desktop.

## 5. Testes

```bash
npm test                                   # todas as suítes de lógica e servidor (~1 min, Node 22+), devem passar todas
npm run teste:tela -- tests/reconexao-browser.cjs # mensagens da queda voltam depois de reconectar
node tests/m4-channels-admin.test.js       # integração: sobe o server.js de verdade
node --test tests/m4-permissions.test.js tests/identity-persistence.test.js # propriedade, hierarquia, texto/voz privados, provas e persistência
node --test tests/identity-upgrade.test.js # Electron real: dados da 3.7 → código novo, URL diferente e recuperação de prefs
npm run test:permissions                  # formulários reais de cargos/acesso, móvel e desktop
npm run teste:tela -- tests/ownership-browser.cjs # regressão: interface nova contra servidor 3.7 real
npm run test:mobile                       # navegação, chat, mute e tamanhos móvel/desktop
npm run test:microphone                   # áudio real: nível, Opus/mixer, mute e comparação com 3.7.0
npm run test:microphone:ui                # controles reais, três temas e avatares durante a fala
go test -race ./sfu                       # SFU: erro de espectador não interrompe os demais
```

- Todos os testes têm que passar. (O `M2.3` falhou por muito tempo porque esperava o AGC do
  microfone ligado; ele foi desligado de propósito e o teste foi corrigido na 3.2.)
- O `m4` cobre: canais salvos, apagar canal, admin (login, tirar da call, mutar/ensurdecer pra
  todos, mover de call), cor do nome, GIF de perfil, várias telas, imagens no chat, canais de
  texto (inclusive sobrevivendo a reinício), perfil 3.0 (banner, moldura, som de entrada),
  responder/editar/apagar/reagir, soundboard, fixar, "digitando" e senha da sala (com chave
  de membro), enquadramento de foto/banner (inclusive validação e preservação do GIF) e
  resposta de ping e atividade de jogos (validação, estado, chegada tardia, encerramento e
  desconexão). O `m3-image-crop` confere a geometria e os limites do recorte; o
  `m3-game-activity` cobre Windows/Linux/Proton, Minecraft, jogos manuais e o relógio.
  **Quando mexer no servidor, acrescente um caso
  lá.**
- **Teste de tela sempre por `npm run teste:tela -- tests/<nome>.cjs`** (`scripts/electron-teste.sh`): não abre janela
  no monitor, não toca som na caixa e não usa o D-Bus da sessão. Os `node --test` que abrem Electron
  (`m3-cinema-music-connect`, `identity-upgrade`) já passam por ele. A exceção é `npm run test:stream:ui`, que abre
  janela de verdade (veja §13): combine antes. No máximo uns 2 pesados por vez, senão os de microfone estouram o tempo.
- Pra conferir a interface sem abrir o app na mão, o jeito usado até agora foi um script
  Electron "headless" (janelas `offscreen: true`) com dois ou três clientes conectados num
  servidor local, simulando cliques com `executeJavaScript` e tirando prints com
  `capturePage()`. Esses scripts não ficam no repositório.

## 6. Publicar uma versão (release)

**Janela de lançamento.** Cada aprovação do dono vale para uma versão específica.
Prepare e teste essa versão com antecedência. Ao agendar, use o fuso `America/Sao_Paulo`
e programe as tentativas das 03h00 às 03h50, a cada 10 minutos. Preserve o commit e os
artefatos aprovados se o lançamento passar para outra noite.

Antes de iniciar a publicação e imediatamente antes de um deploy que reinicie o serviço,
confira se todos os canais de voz estão vazios, inclusive os privados. Em `/api/health`,
`status: ok` com `totalUsers: 0` confirma que ninguém está conectado. Um valor positivo
inclui quem só está lendo o chat. O servidor com ligações privadas também informa o booleano agregado `voiceOccupied`, que considera os canais de voz, os convites de ligação em andamento e as ligações atendidas. Nesse caso, use a ocupação completa de voz se disponível.
Se houver alguém em call ou faltar confirmação, aguarde a próxima tentativa. A partir das
04h, retome as etapas pendentes na próxima madrugada. Faça o backup antes do deploy e
confira a saúde da sala antes de publicar os instaladores.

O timer `teletela-madrugada.timer` roda no Ubuntu da VM mesmo com o PC desligado.
Sem pedido em `/var/lib/teletela-agenda/pendente`, o systemd pula o serviço. Para
reinstalar o timer após recuperar a VM, use `bash deploy/oracle/madrugada/instalar.sh`.
Os comandos manuais de deploy e release continuam tendo efeito imediato.

**Preparação de uma versão aprovada.** Faça o commit da versão e, para publicar o
cliente, envie esse commit ao repositório. Gere os instaladores com os sons locais
em uma pasta de saída limpa (`npm run dist -- --publish never`, confira também
os dois arquivos de atualização). Crie um release **draft** com a tag da versão,
o SHA completo como alvo (`gh release create "$tag" --draft --target "$commit"`)
e envie os artefatos para ele com `gh release upload`. Confira a lista abaixo.
O primeiro agendamento de cliente exige um token fine-grained de **Castzzz/Teletela**
com **Contents → Read and write**. Rode `bash deploy/oracle/madrugada/credencial.sh`
para digitá-lo no terminal. A credencial fica na VM, legível apenas por root.

Com o commit aprovado no PC, execute `bash deploy/oracle/madrugada/agendar.sh app`,
`servidor` ou `ambos` conforme o escopo aprovado. Com uma data no fim (`ambos 2026-12-26`)
a VM não tenta antes desse dia; sem data, sai já na próxima madrugada. O comando confere os arquivos do
rascunho e guarda seus identificadores e hashes. Para servidor, compila e envia o
pacote antes de armar a fila. Depois da confirmação o PC pode ser desligado. Há um
pedido por vez. O timer local pode ser consultado por SSH com
`systemctl list-timers teletela-madrugada.timer`; as tentativas ficam no journal de
`teletela-madrugada.service`. A agenda de servidor troca apenas a aplicação e os
binários sobre a instalação existente. Mudanças de infraestrutura ou das unidades
do sistema precisam do procedimento de instalação correspondente.

O pacote do servidor usa a lista explícita de módulos em `deploy/oracle/deploy.sh`. Inclua os módulos importados mesmo quando a atividade estiver desligada: o Node resolve os imports ao iniciar.

A VM faz backup de dados e segredos antes do deploy, confere ocupação novamente
antes do reinício e verifica os serviços e a saúde por HTTP local e HTTPS público.
Se a verificação falhar, repõe os arquivos anteriores. Depois do sucesso conserva
o backup mais recente em `/var/lib/teletela-agenda/ultimo-backup.tar.gz`. O backup
externo do PC continua independente. Com `ambos`, o cliente só é publicado depois
da confirmação do servidor. Uma tentativa que não consiga publicar mantém o rascunho
e retoma a etapa pendente na janela seguinte.

**Flatpak experimental:** `npm run dist:flatpak` usa `scripts/build-flatpak.sh`
e `build.flatpak` no `package.json`, sem publicar. Exige `flatpak`, `flatpak-builder`
e o remoto Flathub do usuário; o empacotador instala runtime/SDK/BaseApp 25.08.
O destino continua `com.castzin.telinha` e gera `dist/Teletela.flatpak`, separado dos
alvos padrão AppImage/tar.gz e do comando de release. Para publicar, gere também esse
bundle na versão nova e anexe `Teletela.flatpak` à release do GitHub. As permissões incluem rede,
PulseAudio, Wayland/X11, GPU, notificações e Downloads, sem acesso geral ao diretório pessoal.
Geração, instalação por bundle, abertura no Wayland, conexão e entrada mutada no canal
foram validadas na 4.3.3. Conferir especialmente portais de captura, `pactl`, jogos,
atalhos e autostart antes de distribuir. O updater atual só atende AppImage/Setup;
um bundle local precisa ser reinstalado para atualizar, até haver repositório próprio.


Uma versão nova é o que faz os apps da galera atualizarem sozinhos.

1. Aumente o `version` no `package.json` (ex: `3.1.0` → `3.2.0`). **Sem isso ninguém recebe.**
2. Atualize o popup de novidades:
   - `WHATS_NEW_VERSION` em `public/app.js` (ex: `'3.2'`);
   - o texto em `#modal-whats-new` no `public/index.html`: a parte de cima (`.nov-atual`) é a versão
     nova, com capa, cartões ilustrados e lista com ícones (`public/novidades.css`, só com arte que já vai no app); a
     anterior vira um bloco `<div id="whats-new-3-1" class="whats-new-older hidden">`;
   - inclua o identificador da versão anterior na lista de `openWhatsNew()` (`app.js`),
     que compara os componentes da versão para mostrar só as novidades ainda não vistas.
3. Commit (veja [Convenções](#12-convenções): **nunca** adicione `public/sounds/`).
4. Na tentativa autorizada pela janela acima, execute `npm run release`. Para preparar os instaladores antes, use `npm run dist -- --publish never`.

O `release` compila o `telinha-audio.exe` (precisa do `mingw-w64-gcc`), gera AppImage,
tar.gz, instalador e portátil do Windows, e publica no GitHub Releases usando o login do
`gh` (`gh auth token`). Leva uns 3 a 5 minutos. O release já sai publicado (não fica rascunho).

Confira:

```bash
gh release view v3.2.0 --json isDraft,assets -q '{draft: .isDraft, assets: [.assets[].name]}'
```

Precisa ter: `latest.yml`, `latest-linux.yml`, `Teletela-Setup.exe`(+`.blockmap`),
`Teletela-Portatil.exe`, `Teletela.AppImage`, `Teletela.tar.gz`.

Depois, se quiser, `git push` (o release não depende do push, mas o código no GitHub fica
atrás se esquecer).

### Quando precisa de release e quando de deploy

| Mudou | Release | Deploy |
|---|---|---|
| `public/` (interface) | **sim** | sim (pra quem usa pelo navegador) |
| `server.js` | não | **sim** |
| `permission-store.js` | **sim** (incluído no pacote desktop) | **sim** |
| `sfu/` | não | **sim** |
| `electron/`, `build/`, `package.json` (build) | **sim** | não |
| `android/` | APK Android separado (`npm run build:android`) | não |
| `deploy/oracle/install.sh` | não | **sim** |

Se mudou o protocolo entre os dois (evento novo), normalmente são os dois. O servidor novo
tem que continuar funcionando com o app antigo até todo mundo atualizar.

O APK também embute `public/`: gere outro APK para levar mudanças da interface ao Android.
O build de Android não executa o release desktop nem publica o APK. Os identificadores,
artefatos e atualização automática do desktop continuam independentes.

## 7. Atualizar o servidor (deploy)

```bash
npm run deploy:oracle
```

O que o `deploy/oracle/deploy.sh` faz, no seu PC:

1. Detecta a arquitetura da VM pelo SSH e compila o SFU e a ponte de música para `linux/amd64` ou `linux/arm64`.
2. Empacota `server.js`, `permission-store.js`, `package.json`, `package-lock.json`, `public/` e `music/` com
   `npm ci --omit=dev` (sem as dependências do app desktop).
3. Descobre a versão LTS mais nova do Node e a mais nova do Caddy (ou usa `NODE_VERSION` e
   `CADDY_VERSION`, se definidos).
4. Manda tudo por `scp` pra VM e roda o `install.sh` lá com `sudo`.

No fim ele mostra o endereço. A senha de admin continua em `/etc/telinha/telinha.env`, sem
ser exibida nos logs do deploy.

Precisa de:

- A chave SSH `~/.ssh/oracle_telinha_ampere`, que só existe no PC do dono. Sem ela não tem deploy.
- Go instalado. O script procura no PATH e, se não achar, em `~/.local/go/bin/go`.
- IP da VM, domínio e chave ficam em `deploy/oracle/config.sh` (dá pra sobrescrever com
  `VM=...`, `DOMAIN=...`, `SSH_KEY=...` na linha de comando).
- `DUCKDNS_TOKEN=xxxx`, só na primeira vez ou pra trocar o token.
- `ACTIVATE_DUCKDNS=0` no deploy **e** restore permite preparar uma VM sem mudar o domínio.
  Para uma troca planejada, siga [MIGRAR-SERVIDOR.md](MIGRAR-SERVIDOR.md).

**O deploy reinicia o servidor.** Isso derruba todo mundo por uns segundos (o app reconecta
sozinho) e perde o que só existe na memória (veja [§9](#9-dados-guardados)).

## 8. O servidor na nuvem (VM da Oracle)

- **VM:** Oracle Cloud Ampere `VM.Standard.A1.Flex`, 2 CPUs ARM64, 12 GB de RAM, disco de
  100 GB, Ubuntu 26.04 LTS, região São Paulo. Usuário `ubuntu`; o IP fica em `deploy/oracle/local.sh` (fora do git).
  Domínio DuckDNS (`colheitafartus.duckdns.org`), com timer que atualiza o IP a cada 30 min.
- O instalador usa binários oficiais de Node e Caddy com hash conferido e detecta ARM64 ou
  x86_64. No Ubuntu da Oracle, acrescenta regras de iptables antes do REJECT e salva com
  `netfilter-persistent`, preservando as regras existentes; também suporta ufw ativo e firewalld.
- **VM antiga:** `opc@` (IP em `notas/MIGRACAO-2026-10-22.md`), Oracle Linux 9, x86_64, 1 GB de RAM. Não rode `dnf`
  nela: trava por falta de memória. Depois da migração, Node/SFU e DuckDNS ficam desativados;
  o Caddy encaminha para a nova VM enquanto houver clientes com DNS antigo em cache.

Serviços (systemd):

| Serviço | O quê | Porta | Limite de RAM |
|---|---|---|---|
| `telinha-server` | `node server/server.js` | 8080 | 3 GB (`--max-old-space-size=2048`) |
| `telinha-sfu` | `/opt/telinha/bin/telinha-sfu` | 8081 + mídia 50000 UDP/TCP | 2 GB |
| `telinha-warp` | `/opt/telinha/bin/wireproxy -c /opt/telinha/data/warp.conf` (proxy SOCKS5 local pro `yt-dlp`) | `127.0.0.1:40000` | 64 MB |
| `caddy` | HTTPS, `/sfu/*` → 8081, resto → 8080 | 80/443 | 150 MB |
| `duckdns.timer` | atualiza o IP no DuckDNS | | |
| `telinha-keepalive.timer` | a cada 2 h, gasta meio núcleo por 20 min (só CPU, prioridade mínima) pra VM não ser "recuperada" pela Oracle por ficar parada. Desliga com `sudo touch /etc/telinha/keepalive.off` | | 16 MB |

Em máquinas com até 4 GB de RAM, o instalador mantém os limites menores: Node com heap de
192 MB e serviço de 300 MB, SFU com 200 MB.

Caminhos na VM:

| Caminho | O quê |
|---|---|
| `/opt/telinha/app/` | o servidor (apagado e recriado a cada deploy) |
| `/opt/telinha/data/` | **dados que ficam** (canais, texto, soundboard) |
| `/opt/telinha/bin/telinha-sfu` | SFU compilado |
| `/opt/telinha/node/` | Node |
| `/etc/telinha/telinha.env` | `SFU_SECRET`, `OWNER_KEY` e `ADMIN_KEY` legado (gerados uma vez, só ficam aqui) |
| `/etc/telinha/duckdns.env` | token do DuckDNS |
| `/etc/caddy/Caddyfile` | proxy |

Comandos úteis (pelo SSH):

```bash
source deploy/oracle/config.sh && ssh -i "$SSH_KEY" "$VM"
sudo systemctl status telinha-server telinha-sfu caddy
sudo journalctl -u telinha-server -n 100 --no-pager      # logs do servidor
sudo journalctl -u telinha-sfu -f                        # logs do SFU ao vivo
sudo systemctl restart telinha-server
```

**Chave de propriedade/recuperação (`OWNER_KEY`):** fica em `/etc/telinha/telinha.env` e não aparece nos logs do deploy. Pra
trocar: apague a linha `OWNER_KEY` desse arquivo e rode o deploy. **Ela nunca vai pro git.**

## 9. Dados guardados

**Salvos em disco** (`TELINHA_DATA_DIR`, na VM `/opt/telinha/data`):

| Arquivo | O quê |
|---|---|
| `channels.json` | `{ channels, textChannels, defaultSettings, deletedDefaultChannels }`: canais de voz/texto, regras de acesso/escrita, configurações do Geral inicial e registro da exclusão de canais iniciais |
| `text/<canal>.jsonl` | histórico de cada canal de texto (veja abaixo) |
| `text/images/` | imagens/GIFs dos canais de texto (15 MB por envio, até 15 GB no total) |
| `text/files/` | vídeos e arquivos dos canais de texto (20 MB por envio, até 20 GB no total; era 5 até 19/12/2026) |
| `soundboard/index.json` + arquivos | sons do soundboard (16 por pessoa, até 1 MB, 300 no total) |
| `room.json` | senha da sala (só o hash scrypt) e o segredo das chaves de membro |
| `member-avatars/<memberId>.json` | última foto/GIF, recorte, perfil público e versão por identidade; arquivo atômico, até 15 MB por arquivo/256 MB no conjunto; entra no backup |
| `conversas/anexos/` | mídia das DMs. Até 15 MB por imagem e 20 MB por arquivo. A cota compartilhada de 5 GB recusa novos anexos quando cheia e preserva os anteriores. |
| `accounts.json` | contas opcionais, accessId original, perfil completo, scrypt e hashes dos códigos/tokens; arquivo atômico 0600, falha fechada se ilegível |
| `banca.json` | lucro líquido por jogo (21 contra a banca e roleta), com total acumulado, data em Brasília e saldo desse dia |
| `fichas.json` | carteira de fichas virtuais por `accessId` (nome, saldo inteiro e `meioCoin` booleano para acumular frações do prêmio do 21, falso em carteiras antigas; o campo antigo `semana` é ignorado); vale pra todas as atividades; arquivo atômico 0600 |
| `cassino.json` | Seu cassino: `temporada` global (`numero`, `inicio`, `fim`) e o estado de cada conta em `jogadores` (com `fimTemporada` da última que acabou); arquivo atômico 0600 |
| (poker) | nada em disco: mesas em memória; as fichas já estão na carteira, só o pote da mão em andamento some num reinício |
| `apostas.json` | aposta ativa (ou o último resultado, por 15 min) de cada canal de voz, com os palpites; arquivo atômico 0600, recarregado no início pra um reinício não sumir com fichas |
| `dice.json` | últimas 30 rolagens gerais do servidor (formato v2); autor, horário, dados individuais, modificador e total; arquivo atômico 0600 |
| `permissions.json` | segredo HMAC, dono (`ownerId`), cargos, nomes, vínculos e hash das chaves públicas; acesso 0600 |
| `chat-images/` | imagens/GIFs da call (15 MB por envio, até 2 GB; **apagadas a cada reinício**) |
| `chat-files/` | vídeos e arquivos da call (20 MB por envio, até 1 GB; **apagados a cada reinício**) |

Nos canais, os limites de espaço removem os arquivos mais antigos, mantendo o histórico da mensagem;
o download de um arquivo removido responde 404. Apagar uma mensagem com anexo ou o canal de
texto também remove o arquivo correspondente. Anexos dos canais de texto entram no backup;
mídias da call ficam de fora.

Nas conversas entre amigos, `dm-send-file` grava o arquivo e associa o nome, tipo,
tamanho e identificador à mensagem da dupla. O histórico de texto anterior continua
legível. A rota `/api/dm-file/:file` exige a chave de mídia de um socket conectado,
sessão válida de um participante e amizade aceita, inclusive nas requisições Range.
O cliente reconhece o suporte pelo campo `dmFiles` de `room-info`.

Eventos `text-file` (canal de texto, funciona sem call) e `chat-file` (somente dentro da call)
recebem `{ data: Buffer, mime, name, text?, replyTo?, channelId? }`. A mensagem guarda
`attachment: { url, name, mime, size }` junto com os campos habituais. O servidor valida
tamanho, nome e assinatura de MP4/WebM; outros arquivos são servidos como download em
`application/octet-stream`, com `nosniff`. Rotas `/api/text-file/:file` e
`/api/chat-file/:file` só aceitam UUID gerado no servidor, nunca caminhos do cliente. Vídeos
aceitam Range para o player. Os eventos antigos de imagem continuam compatíveis.

Sons dos controles são locais: `playControlSound` usa gravações privadas e sai
pelo `outputGain`, seguindo o volume geral e permitindo ouvir o aviso mesmo ao ensurdecer.
Só ações nos botões/atalhos tocam esses sons; entrar na call e moderação não os disparam.
Entrar/sair da call e alternar microfone/áudio não exibem toast: o estado aparece nos ícones.
Toasts de erro e moderação continuam ativos.
`prefs.controlSounds` permite desligá-los. Trocar de aviso interrompe o anterior para evitar
sobreposição. A reprodução não envia evento de som para os outros usuários.
`prefs.controlSoundSet` escolhe `originais` (padrão, quatro sons) ou `alternativos` (a nova
dupla, com o mesmo mutar/desmutar para mic e deafen). Mudar de opção cancela o som atual e
qualquer decodificação pendente; a escolha fica salva por perfil, sem mudar áudio de terceiros.

Formato do `text/<canal>.jsonl`: uma linha por mensagem. Editar, apagar e reagir **não
reescrevem** o arquivo: viram uma linha nova com `op` (`{"op":"edit",...}`,
`{"op":"delete",...}`, `{"op":"reactions",...}`) que é aplicada na leitura
(`readTextMessages`). A cada 1000 ops, ou passando de 50 mil mensagens (fica com 90%), o
arquivo é reescrito limpo. As últimas 100 mensagens de cada canal ficam na memória.

Mensagem fixada também é uma op (`{"op":"pin",...}`), guardada no campo `pinned: { by, at }`.

**Backup:** `npm run backup` (`deploy/oracle/backup.sh`) baixa essa pasta (menos `chat-images/` e `chat-files/`)
e o `/etc/telinha` da VM (senha de admin, segredo do SFU, token do DuckDNS) pra
`~/Teletela-backups` no seu PC e guarda os 7 mais novos (eram 15 até 19/12/2026). `npm run backup:auto` liga um timer
do systemd do seu usuário que faz isso uma vez por dia (`-- off` desliga). No timer ele espera a call esvaziar (confere `/api/health` a cada 10 min, por até 6 h), porque são quase 5 GB e com gente falando o ping de todos sobe; à mão roda na hora. **Se a VM sumir:
[docs/RECUPERAR-SERVIDOR.md](RECUPERAR-SERVIDOR.md).** O deploy faz um backup antes de
mexer na VM (pule com `SKIP_BACKUP=1`). Pra voltar: `npm run restore -- <arquivo.tar.gz>`
(`deploy/oracle/restore.sh` pede confirmação, faz backup do estado atual, para o servidor,
troca a pasta e sobe de novo).

**Só na memória** (somem quando o servidor reinicia):

- o chat da call (últimas 50 mensagens por canal);
- quem está mutado/ensurdecido pelo admin;
- foto, banner e som de entrada de cada pessoa (cada app manda de novo quando conecta);
- atividade de jogo (`activity: { id, name, startedAt }` ou `null`), reenviada pelo app ao reconectar;
- canais de voz criados por link (temporários).

**No PC de cada um** (preferências): no app desktop, um arquivo JSON na pasta de dados do
Electron, lido e gravado pelo `main.cjs` (`prefs-get`/`prefs-set`). A pasta continua sendo a
antiga, **"Telinha"**, de propósito, pra ninguém perder perfil e configurações. No navegador
as preferências ficam no `localStorage` (`telinha_prefs`). O perfil (nome, foto, banner, som
de entrada, cor, moldura) fica nas preferências e é mandado pra sala a cada conexão.

A aba **Atividade** salva `shareGameActivity` (padrão ligado) e `customGames`
(`[{ name, executable }]`, até 20 jogos). `get-game-activity` no main consulta os processos
locais a pedido da interface, a cada 15 s, sem bloquear a janela. No Windows usa
[`tasklist /fo csv /nh`](https://learn.microsoft.com/windows-server/administration/windows-commands/tasklist)
e, apenas para Java, PowerShell/CIM para distinguir Minecraft de launchers. No Linux lê
[`/proc/<pid>/exe` e `cmdline`](https://www.kernel.org/doc/html/latest/filesystems/proc.html)
dos processos do próprio usuário; o primeiro argumento permite reconhecer jogos via Proton.
Launchers não entram no catálogo. O cadastro manual compara só o nome exato do executável.
O relógio começa na detecção, preserva o início enquanto o mesmo processo existe e reinicia
ao trocar de processo. Se houver dois jogos, mantém o já exibido até ele fechar.
Só `{ id, name, startedAt }` chega à interface e ao servidor: PID, caminhos e argumentos
ficam no main. Desligar limpa imediatamente a atividade compartilhada e interrompe a consulta.
No navegador a detecção fica indisponível, mas a atividade dos amigos continua visível.

O editor fica em **Configurações → Perfil**. Clicar no próprio nome/foto ou abrir o app
pela primeira vez leva à mesma aba (`openProfileSettings`), com um único `#form-profile`.
Em janelas largas a prévia fica ao lado dos campos; em janelas menores vai para cima.
Salvar e descartar ficam no rodapé fixo das configurações. Trocar de aba mantém o rascunho;
fechar as configurações o descarta. Salvar persiste e mantém a aba aberta.
Todas as abas usam o mesmo cartão (até 1120 × 820 px, limitado à janela), sem mudar
de tamanho ao trocar de tópico. `selectSettingsTab` controla o painel e os botões do rodapé;
`openSettings` inicia uma nova sessão de edição quando necessário. Os dispositivos de
áudio só são consultados ao entrar nas abas Microfone, Som ou Transmissão.

O enquadramento fica nos campos opcionais `avatarCrop` e `bannerCrop` do perfil:
`{ x, y, zoom }`, com posições de 0 a 1 sobre a sobra da imagem e zoom de 1 a 4.
Sem esses campos, usa o centro e zoom 1. `public/image-crop.js` compartilha a normalização
entre cliente e servidor e calcula o recorte do canvas e o estilo da imagem animada.
As imagens paradas novas são reduzidas mantendo a imagem inteira (lado maior de até
1024 px na foto e 1800 px no banner, respeitando os limites de 200 KB/1 MB); os GIFs
continuam nos bytes originais, até 10 MB cada. Assim dá para reenquadrar depois, inclusive
GIFs, sem congelar a animação. Fotos antigas já cortadas só podem ser ajustadas dentro da
área que ainda existe; para recuperar o resto, é preciso escolher o arquivo original.
O recorte também vai em `publicUser`, na exportação/importação e nos estados da sala;
clientes antigos ignoram esses campos e mostram o centro da imagem. Os banners da
prévia, do popup e do perfil grande usam proporção 3:1 para manter o mesmo enquadramento.

Identidade: cada pessoa tem um `profileId` aleatório gerado no primeiro uso e guardado nas
preferências. Dá pra levar pra outro PC com *Exportar/Importar perfil* (no modal do perfil):
o arquivo JSON tem o perfil inteiro, inclusive o `profileId`. É ele que identifica "quem criou o canal", "de quem é a mensagem", reações,
moderação do admin e o volume que você deu pra cada amigo. **Não existe conta nem senha
pessoal.**

### Senha da sala e chave de membro

- O dono ou quem tem `manageServer` define a senha pelo app (`admin-set-room-password`; vazio tira). O servidor guarda
  só o hash (scrypt + sal) em `room.json`.
- Um middleware do Socket.IO (`io.use`) barra a conexão sem uma destas, mandadas no
  `auth` do handshake: `roomPassword`, `adminKey` ou `profileId` + `memberKey`. O erro é
  `room-password` (com `data.reason` `required` ou `wrong`), e o app abre o modal de senha.
- **Chave de membro:** toda conexão aceita recebe `member-key` = HMAC-SHA256(`memberSecret`,
  `profileId`). O app guarda por sala (`prefs.roomAccess[servidor]`). Por isso quem já usou o
  app, ou estava online quando a senha foi colocada, não precisa digitar nada.
- `admin-reset-members` troca o `memberSecret`: quem não estiver online precisa da senha de
  novo (quem está online ganha a chave nova na hora).
- Com senha, `/api/channels` responde 401. As rotas de imagens/arquivos privados também exigem a chave efêmera da conexão e conferem a visibilidade do canal.
- App antigo (antes da 3.2) não sabe pedir senha: **só coloque senha depois que todo mundo
  atualizar**, senão quem estiver desatualizado fica preso.

### Identidade persistente, dono e cargos sem conta

Na 3.8.0, a identidade é vinculada ao perfil e há um único dono do servidor.
Na 3.7.0, o acesso administrativo vinha de uma senha compartilhada.

Cada perfil novo preserva uma semente privada Ed25519 de 32 bytes em
`prefs.profileCredentials[profileId]`. `public/profile-identity.js` gera/salva a chave antes
de conectar. Ela nunca entra em `profilePayload`, listagens ou mensagens. O backup de
perfil v2 inclui `accessIdentity`: é privado e permite usar o mesmo perfil em outro aparelho.
Backups v1, só com `profileId`, não comprovam a identidade e não recuperam cargos.

Antes do handshake, o cliente consulta `GET /api/identity` (CORS liberado, sem cache).
O servidor gera um desafio com expiração de 60 s, nonce e HMAC. O cliente assina
`teletela-profile|host:porta|desafio` e manda `profileProof: { publicKey, challenge, signature }`.
O Node verifica a assinatura e o host da conexão; uma sala não consegue reutilizar a prova
assinada para outro host. A chave privada permanece no aparelho. O hash da chave pública
fica no registro de membro; o UUID desse registro continua sendo usado em cargos e ACLs.

O `permissionToken` HMAC da 3.7.0 ainda é aceito. Na primeira conexão com os dados antigos,
a prova associa a chave pública ao mesmo membro, sem recriar cargos ou alterar as regras.
Depois, a prova assinada recupera o membro mesmo se mudar a URL da sala e o token por URL
não estiver disponível. Essa recuperação exige que o vínculo tenha sido migrado antes.
IDs públicos, nomes e chaves públicas sem assinatura não concedem poderes. Servidores
antigos continuam funcionando pelo token por sala, sem receber a semente privada.
A prova assinada requer WebCrypto Ed25519 (disponível no Electron atual e WebViews recentes);
sem esse suporte, o cliente mantém a identificação pelo token salvo por URL.

A aceleração por hardware fica em `config.json` (mesma pasta, chave
`disableHardwareAcceleration`), não em `prefs.json`: precisa ser lida em `main.cjs` antes do
`ready` (`app.disableHardwareAcceleration()` só vale aí), então mudar pede reiniciar
(`app-relaunch`, só pela interface local). Desligada, o Chromium não codifica na placa e
`video-codec.js` cai pro VP8.

Falhas do app: `main.cjs` grava `falhas.log` (mesma pasta, uma linha JSON por queda, últimas
200) para processo da GPU caído, página caída e página travada, e liga o `crashReporter` só
local (minidumps em `crashDumps`). Página que cai é recarregada (até 3 vezes por minuto, pra
não entrar em loop). Queda da GPU com aceleração ligada marca `gpuCrash` no `config.json`, e
ao reabrir a interface mostra `#modal-gpu-crash` oferecendo desligar a aceleração. **Armadilha:**
tela preta e o app fechando é o processo da GPU caindo várias vezes (o Chromium desiste e
encerra tudo), não bug de página; o registro sai em Configurações → Geral → Abrir
registro de falhas (`%APPDATA%\Telinha\falhas.log` no Windows).

No desktop, `electron/preferences.cjs` mantém a pasta **Telinha** e grava `prefs.json` com
arquivo temporário + rename (0600). `identities.json` mantém uma cópia pequena do ID do
perfil, chaves privadas e tokens por sala, independente das fotos/banners. A leitura recupera
a identidade se `prefs.json` estiver ilegível; dados visuais não são recuperados por essa
cópia. No navegador/Android, há também uma cópia da semente em uma chave própria do
localStorage. Apagar os dados do aplicativo remove essa proteção: use o backup de perfil.
A causa exata do relato original não foi reproduzida em uma atualização normal; a gravação
antiga direta e sem cópia era uma fragilidade, não um diagnóstico confirmado.

`permissions.json.ownerId` define um único dono. `owner-claim` com `OWNER_KEY` só assume
propriedade quando ainda não há dono. `ADMIN_KEY` antigo não concede propriedade nem cargos. Após assumir,
a identidade recupera o acesso automaticamente, inclusive em sala com senha. A chave do
servidor continua em `/etc/telinha/telinha.env` e inclui `OWNER_KEY`, usada em `owner-recover` explícito, que
substitui o dono anterior. `owner-transfer` só aceita o dono atual e um membro existente.
O protocolo anuncia `ownershipVersion: 2`. Em servidor 3.7, `permissions-state.owner`
representava admin por senha, não propriedade. O cliente distingue esse caso, mostra um
escudo de admin antigo e nunca inicia reivindicação automaticamente por senha salva.
`publicUser.isOwner` é o campo explícito para a coroa. `admin-login` continua compatível
para reconhecer a identidade que já é dona; a senha antiga não promove outros perfis. `isAdmin` continua no protocolo por compatibilidade, significando
**dono**, nunca um cargo do cliente. Propriedade inválida em disco impede iniciar o servidor.

Cargos têm posição de 1 a 99 e permissões `kickMembers`, `moveMembers`, `muteMembers`,
`deafenMembers`, `manageChannels`, `manageRoles`, `manageServer`, `manageMessages` e `readFeedback`.
O dono tem todos os poderes. Tirar e mover da call vale contra hierarquia igual ou menor;
mutar e ensurdecer exigem hierarquia maior que a do alvo. Ninguém modera o dono. `manageRoles` só altera cargos abaixo do ator, com poderes que ele já tem;
atribuições não podem alterar o próprio ator nem pessoas de hierarquia igual/maior.
`manageServer` administra senha e chaves de entrada; `manageMessages` modera mensagens
e soundboard. Os cargos ficam no popover/perfil. `displayRoleId` escolhe um cargo para
aparecer junto ao nome, sem alterar as permissões; vazio é o padrão.

### Configurações por canal e privacidade

Voz e texto guardam `description`, `access` e `writeAccess` em `channels.json`. Ambas as
regras usam `{ private, roles: [], members: [] }`. Em `access`, privado libera a visualização
por pessoa OU cargo, com exceção para o dono. `writeAccess` restringe mensagens/anexos
entre quem já tem acesso; não restringe o microfone. Sem restrição, todos com acesso podem
enviar. O Geral permanece público e salva nome, descrição, senha e escrita em
`defaultSettings.geral`. Regras inválidas carregadas do disco falham fechadas.

O botão de configurações fica no fim da linha, depois da lixeira, e aparece no hover,
foco pelo teclado ou canal ativo. O botão de configurações em cada canal usa `get-channel-settings` / `channel-settings`.
`manageChannels` exige que o ator veja o canal. A alteração valida todos os campos antes
de salvar; uma falha de gravação restaura as configurações anteriores. Senhas de voz são
scrypt com sal, não são retornadas pelo editor e continuam obrigatórias para todos.
Os eventos `get-channel-access` / `channel-access` continuam disponíveis para a 3.7.

Listas Socket.IO são individuais para voz e texto. Histórico, fixadas, edição, reações,
mensagens, anexos e digitação de texto verificam o acesso no servidor. REST público só
mostra voz pública. Cada conexão recebe `assetKey` efêmera em `room-info`; o cliente a usa
nas URLs de imagens/arquivos. O servidor mantém índice de anexo → canal (reconstruído do
histórico ao iniciar) e verifica o acesso atual em todo download privado. URLs privadas
sem chave válida respondem 404; mídia usa `Cache-Control: private, no-store`. Revogar o
acesso bloqueia novos downloads imediatamente, sem conseguir apagar cópias já recebidas.
O cliente fecha o texto revogado e descarta seu histórico em memória.

Mudar acesso, cargo ou propriedade reavalia a call atual. Quem perdeu acesso sai, recebe
`kicked` e deixa de obter sinalização ou tokens de mídia. Cada entrada tem um `mediaId`
aleatório. O Node chama `POST /revoke` no SFU (Bearer `SFU_SECRET`) para fechar conexões
WebSockets/WebRTC desse ID e impedir reutilização de tokens válidos. O token revogável é
`mediaId.assinatura`, com HMAC de `sala|role|exp|mediaId`. A próxima entrada usa outro ID.
`SFU_INTERNAL_URL` configura o endereço interno; padrão `http://127.0.0.1:8081`.
A revisão atual não muda o protocolo do SFU da 3.7.0.

Sem `TELINHA_DATA_DIR`, identidade, dono e cargos vivem só no processo. O backup do servidor
copia toda a pasta de dados, incluindo `permissions.json` e o índice dos canais. A revisão
requer o aplicativo e o Node da 3.8.0. O deploy pode vincular o proprietário antes da primeira conexão, conforme a migração abaixo.

## 10. Protocolo: eventos do Socket.IO

### Atividade 21 (5.0 em desenvolvimento)

Cada canal de voz comporta até `MAX_MESAS` (4) mesas em memória, chave `canal#número` (desde 01/12/2026: alguém parado sem apostar travava a única mesa). Cada pessoa senta em uma só (`criar`/`entrar` em outra é recusado) e escolhe qual vê nas abas `#abas-21` ("Mesa 1 · banca · 3/8", "+ Nova mesa"). O módulo `vinte-e-um.js` mantém o baralho e calcula os resultados. O evento `jogar-21` consulta ou altera a mesa aberta: o campo `mesa` (0 = tela de abrir uma nova) grava a aba em `vendo`; sem ele (salão, versão antiga do app) vale a última aba, senão a mesa em que a pessoa senta, senão a primeira. `criar` usa o menor número livre. O evento `mesa-21` envia a cada membro do canal sua visão da mesa que ele está vendo, com `numero` e `mesas` (resumo de todas: `numero`, `modo`, `fase`, `fichas`, `pessoas`, `voce`), que o salão soma no cartão do 21. Trocar de aba redesenha sem animar o que já estava na mesa. **Dividir** (desde 01/12/2026, só contra a banca): par do mesmo valor nas duas primeiras cartas (K e Q contam), uma divisão por rodada, custa outra aposta igual. A segunda mão fica em `p.segunda` (`cartas`, `aposta`, `pilha`, `parou`, `dobrou`, `resultado`, `ganho`); `maoDaVez` joga a primeira e depois a segunda, e `pedir`/`parar`/`dobrar` valem pra mão da vez (`quantidade` é o número de cartas dela). Par de ases recebe uma carta em cada mão e para. Mão dividida não é 21 de cara (paga 1:1). No `mesa-21`, `aposta`, `ganho`, `resultado` e `pilha` somam as duas mãos (a tela anima as fichas pelo total), `maoAposta` é a aposta da primeira, `segunda` traz a outra mão (com `primeira`/`ganhoPrimeira` pro placar) e `naSegunda` diz qual é a da vez. Só o próprio jogador recebe os valores da sua mão até o resultado, e a banca mostra uma carta. Depois do resultado a mesa espera `tempoDoResultado` (as compras da banca, que a tela anima antes do placar, mais `PAUSA_RESULTADO` de 5 s; timer pelo `relogio` injetável) e volta sozinha pra `espera` sem cartas, pote nem pilhas; só nessa fase se aposta (`iniciar`/`cancelar` exigem `espera`). A interface detecta `resultado → espera` na mesma rodada, devolve as cartas ao monte, voa as fichas dos círculos pras placas, zera `montando` e embaralha o monte (`embaralharMonte` em `mesa-pecas.js`: riffle em quadros, duas passadas, com o som de embaralhar, que aí não toca de novo ao dar as cartas). Sair ou desconectar libera o lugar. O último a sair desfaz a mesa (e cancela a limpeza). A interface está em `public/vinte-e-um.js` e `public/vinte-e-um.css`. A publicação requer release e deploy juntos.

As fichas ficam em `fichas-store.js` (`FichasStore`, arquivo `fichas.json`), uma carteira por `accessId` da conta autenticada, compartilhada por todas as atividades. Carteira nova começa com o `inicial` do `FichasStore` (5.000 no `server.js`, o começo de temporada do Seu cassino; o padrão da classe continua 1.000, que os testes antigos das mesas usam). O crédito de +1000 toda segunda saiu (27/11/2026): os coins novos vêm do Seu cassino. A mesa é criada com `fichas: true/false`. Cada pessoa manda a aposta como a pilha montada, contada: `pilha` é uma lista de `[valor, quantas]` na ordem em que pôs (fichas 5/10/25/50/100/1k/5k/10k/100k, `VALORES_FICHA`; até 300 levas), validada contra o saldo, sem limite de valor. Antes ia ficha por ficha: um all-in de 2 bilhões virava 20 milhões de itens, passava do `maxHttpBufferSize` e o servidor derrubava a conexão (e acima de 30 mil nem cabia nas 300 fichas). A lista solta antiga ainda é aceita. Fichas 1k/5k/10k/100k (amarela, rosa, laranja, branca) são recolorações da vermelha em `public/fichas/`; valem no 21, na roleta (botões em `#fichas-roleta`, marca do pano com total curto) e nas pilhas do poker. O poker aposta por número (não tem pilha de fichas no protocolo): atalhos até 1.000.000 e passo do −/+ de 1% do máximo. O servidor espera todas as confirmações, debita ao distribuir e liquida uma vez ao concluir. Contra a banca a vitória paga 2× e o empate devolve. Entre amigos o pote (incluindo apostas de quem saiu) é dividido entre os vencedores na proporção da aposta de cada um, com a sobra pela ordem dos assentos; se todos estourarem, ninguém recebe. Visitantes podem assistir, consultar o ranking e jogar só por diversão. O servidor exige conta para abrir apostas da call, palpitar e sentar em mesas valendo fichas. Ranking e lista administrativa filtram as carteiras pelos membros vinculados a contas. O evento `ranking-fichas` aceita `{ periodo: 'temporada' | 'semana' | 'carteira' }` (sem argumento = `'carteira'`, por compatibilidade) e devolve o top 20 (mais a posição de quem pediu): em `'carteira'`, o saldo atual; em `'temporada'` (a temporada do Seu cassino) e `'semana'` (zera segunda 00h de Brasília), os pontos de `PlacarStore` (`placar.json` em `TELINHA_DATA_DIR`, gravação atômica `.tmp` + `rename`): `lucro nos jogos (pago - apostado) + 5% do apostado + ganho do cassino`, arredondado, com o detalhe `apostado`, `lucro` e `cassino`. Os jogos avisam o placar via callback `aoAcertar(chave, jogo, apostado, pago)` (21 contra a banca e entre amigos, roleta, poker, Aviãozinho, Colheita e apostas da call resolvidas) e o Seu cassino via `aoGanhar(chave, valor)` quando a carteira sobe por renda (vender máquina não conta). O painel `#ranking-21` tem as abas Temporada (padrão), Semana e Carteira. `jogar-21` e `mesa-21` mandam também `carteira` (`saldo`). O dono do servidor (só `permissions.isOwner`) vê as carteiras em Configurações → Servidor e cargos (`public/fichas-admin.js`): `fichas-admin-lista` devolve todas e `fichas-admin-resetar` (`{ chave }` ou `{ todos: true }`) volta o saldo pro `inicial` (5.000) e reenvia as mesas abertas.

A interface compara cada `mesa-21` com o anterior para decidir o que animar: cartas novas voam de `#monte-21` (ordem de mesa de verdade na distribuição), a carta escondida da banca vira no estilo retrô (cada `.carta-21` tem frente e verso dentro de `.miolo-21`; `virarRetro` em `mesa-pecas.js`), as compras da banca saem uma a uma e o resultado (`#placar-21`, no lugar da frase do feltro) só aparece depois da última carta (`.revelando` esconde o resultado até lá). Os sons ficam em `public/mesa-sons/` (Kenney Casino Audio, CC0, ver `LICENCA.txt`; podem ir pro git, ao contrário de `public/sounds/`). Tocam pelo `masterDeafenGain` do mixer, só com a mesa aberta; o botão `#som-21` guarda a escolha em `localStorage` (`teletela-mesa-sons`). Os avatares dos assentos vêm do callback `pessoaDaCall` passado por `app.js`.

Os lugares ficam na borda da mesa numa elipse (`angulos()` em `public/vinte-e-um.js`, `--cos`/`--sin` no CSS): você sempre embaixo no meio; contra a banca a turma fica no arco de baixo, espaçada pelo comprimento da borda (passo fixo em graus empilhava os lados), com o seu lugar mais largo no meio; a partir de 5 pessoas o arco sobe pelos lados (até −38° com 8+) e os amigos viram assento compacto (`#maos-21[data-cheia]`: cartas em cima, ficha + crachá deitado embaixo, sem o saldo), e a partir de 6 as cartas deles saem em 1× (`data-cheia="lotada"`; 1,5× em mesa ≥1500 px). Entre amigos a roda fecha. Prints com N pessoas: `mesa21-cheia.cjs` (fora do repositório, ver notas). A banca, a bandeja de fichas (`#bandeja-21`) e o monte ficam no alto; entre amigos, o monte e o pote ficam no meio. Cada lugar tem um círculo de aposta (`.aposta-21`) com as fichas empilhadas por cor; `voarFichas()` leva pilhas temporárias pelo feltro (aposta pro pote ao distribuir, banca recolhendo de quem perdeu, pagamento pra quem ganhou) e `liquidar()` deixa o estado final. Abaixo de 600 px de largura a roda vira grade.


Cliente → servidor (com callback `cb({ success, error })` quando faz sentido):

| Evento | Pra quê |
|---|---|
| `join-channel` `{ channelId, profile, isMicOn, ... }` | entrar num canal de voz (o perfil vai junto) |
| `leave-channel` | sair da call |
| `update-profile` | mudou o perfil |
| `update-activity` `{ id, name, startedAt }` ou `null` | mudou/encerrou o jogo; valida nome (até 80 caracteres), identificador e início (até 30 dias atrás; tolera 1 min de relógio adiantado). Só os três campos públicos são aceitos; até 10 mudanças em 10 s, limpeza sempre permitida |
| `connection-ping` (só callback) | responde `{ success: true }` para medir a ida e volta até o servidor |
| `conexao-relato` | o app conta por que caiu ou ficou instável, quanto ficou fora e se estava travado (`public/saude-conexao.js`); vira uma linha no registro (`server/quedas.js`, sem IP, até 20 por hora por pessoa). Ver na VM: `journalctl -u telinha-server \| grep Conexão` |
| `user-state-changed` | mic, ensurdecer, transmitindo, câmera, telas extras, falando, o que está assistindo (`watching`) |
| `create-channel` / `delete-channel` | canais de voz |
| `create-text-channel` / `delete-text-channel` / `text-history` / `text-message` / `text-image` | canais de texto |
| `text-file` / `chat-file` | enviar vídeo/arquivo de até 20 MB para texto/call |
| `chat-message` / `chat-image` | chat da call (aceitam `replyTo`) |
| `message-edit` / `message-delete` / `message-react` | `{ scope: 'call'|'text', channelId?, messageId, ... }` |
| `message-pin` / `text-pins` | fixar/desfixar e listar as fixadas (só canal de texto) |
| `typing` `{ scope, channelId? }` | "está digitando" (o app manda a cada ~3 s enquanto digita) |
| `admin-set-room-password` / `admin-reset-members` | senha da sala e chaves de membro |
| `soundboard-add` / `soundboard-delete` / `soundboard-play` | soundboard |
| `reaction` | emoji flutuando na call |
| `sfu-token` | senha temporária pra entrar numa sala do SFU |
| `owner-claim` / `owner-recover` / `owner-transfer` | assumir, recuperar e transferir a propriedade com chave exclusiva |
| `admin-login` | compatibilidade antiga; não promove admin a dono |
| `role-save` / `role-delete` / `member-roles` | administrar cargos com hierarquia |
| `get-channel-settings` / `channel-settings` | configurações de um canal `{ type: 'voice'|'text', channelId, ... }` |
| `kick-user`, `admin-move-user`, `admin-mute-user`, `admin-deafen-user` | moderação autorizada pelos cargos |
| `webrtc-offer` / `webrtc-answer` / `webrtc-ice-candidate` / `webrtc-signal` / `request-stream` | sinalização P2P (sala no PC) |

Servidor → cliente (principais): `channels-list`, `channel-state`, `user-joined`, `user-left`,
`user-state-changed`, `user-profile-updated`, `user-activity-updated` (`{ userId, activity }`), `chat-message`, `chat-message-updated`,
`chat-message-deleted`, `text-channels`, `text-message`, `text-message-updated`,
`text-message-deleted`, `text-channel-deleted`, `soundboard-list`, `soundboard-played`,
`typing`, `member-key`, `room-info`, `room-password-changed`,
`server-moderation`, `moved-by-admin`, `kicked`, `reaction`.

`room-info` inclui `connectionPing: true` nos servidores com suporte ao ping. Durante
a call, o cliente mede uma vez e espera 5 s após cada resposta antes de medir de novo.
O limite de espera é 4 s: sem resposta, o painel fica vermelho; ao desconectar, mostra
“Reconectando…”. Verde para menos de 150 ms, amarelo de 150 a 299 ms e vermelho a partir
de 300 ms. Sair da call cancela as medições e respostas antigas são ignoradas.
O `title` nativo foi substituído por `#connection-tooltip`, um cartão com ping/qualidade e
cores dos temas, fora da barra lateral para evitar corte por overflow. Abre por hover ou
foco, permite passar o mouse sobre o cartão e fecha com Escape, blur da janela ou saída
da call. O cálculo de ping e o protocolo não mudaram; o visual não exige deploy do Node.
Sem a capacidade anunciada (servidor antigo), o indicador fica neutro e informa que o
ping está indisponível. A medida é da sinalização Socket.IO, não do trajeto de mídia
WebRTC/SFU nem da perda de pacotes de áudio.

Rotas HTTP: `/api/health`, `/api/channels`, `/api/avatar/:userId`, `/api/banner/:userId`,
`/api/join-sound/:userId`, `/api/soundboard/:id`, `/api/chat-image/:file`,
`/api/text-image/:file`.

## 11. Onde fica cada funcionalidade no código

`public/app.js` é dividido em seções numeradas (procure por `// 1.`, `// 2.`, etc.):
1 helpers, 2 estado (`appState`), 3 conexão, 4 eventos do servidor, 5 navegação de canais,
6 lista de canais e pessoas, 7 chat, 8 dock e configurações (8a tela cheia, 8b volume por
pessoa, 8c perfil, 8d atalhos), 9 WebRTC P2P, 10 áudio do sistema, depois SFU e cancelamento
de ruído, e 11 inicialização (`initApp`).

| Funcionalidade | Onde procurar |
|---|---|
| Lista de canais/pessoas (ordem alfabética, recolher, arrastar pra mover) | `renderChannelsTree`, `sortedUsers`, `setupCategoryCollapse`, `moveUserToChannel` |
| Contas opcionais | `account-store.js`, `accounts-protocol.js`, `public/accounts.js`/`.css`; auth `accountToken`, aba Conta e login HTTP antes da senha da sala |
| Dados de RPG | `dice-store.js`, `public/dice.js`/`.css`; eventos `dice-roll`, `dice-history`, `dice-rolled` |
| Cinema e miniplayer | `public/stage-social.js`/`.css` e API de estado/ações em `public/music.js`; integração em `app.js` |
| Visuais locais | A preferência `visual` escolhe Clássico (padrão) ou Terminal; qualquer outro valor salvo (`violeta`, `roda`, `aconchego`, os visuais de teste) cai no Clássico. O Clássico é `style.css` + `redesign.css` + `public/classico.css` (só com `data-visual="classico"`): grade de cartões da call, quem fala, controles com nome, mola ao apertar, chegada suave e as fontes Figtree e Bricolage Grotesque embutidas em `public/fonts/` (OFL). O Terminal usa a camada `alternativo` (`interface.css` + `sala.css`) mais `terminal.css`. Os visuais Roda, Aconchego, Pixel, Fita K7 e Personagens saíram na branch `visual-unico`; o código deles está no commit `f771c68`. Prints sem abrir janela: `VISUAL=classico OUT=/tmp/prints` + o prefixo headless do AGENTS.md + `tests/visual-capture.cjs`. `public/visual.js` ativa as folhas na entrada e na sala. Na janela de transmissão, `public/window-appearance.js` acompanha as mudanças de tema, visual e cores da janela principal. `public/personalization.js` aplica as cores locais de `appearanceExperiment`: `themeColor` para as superfícies geradas por `public/theme-color.css`, `accent` para ações e `secondary` para destaques. |
| Tela inicial e controles por contexto | `renderServerHome` e `setupServerHome`: cartões de voz/pessoas e atalhos de texto; `updateTextLayout` e `updateStageControls`: chat e controles apenas no contexto correspondente |
| Canais de texto | `renderTextChannels`, `openTextChannel`, `loadTextHistory`; servidor: `readTextMessages`, `appendTextMessage` |
| Chat (responder, reagir, editar, apagar) | `buildChatMessage`, `setupChatMessageActions`, `startEditMessage`; servidor: `message-edit/delete/react` |
| Prévia de links | `public/link-previews.js` monta um cartão por mensagem da call, de texto ou direta. O cliente pede o evento `link-preview` quando o cartão chega perto da tela. `link-previews.js` no servidor consulta oEmbed do YouTube ou o HTML e a imagem de páginas públicas, valida o IPv4 de cada conexão e mantém um cache em memória. A miniatura do YouTube vem de `i.ytimg.com` no cliente. Para clipes do Medal, o player nativo carrega o MP4 de `medal.tv/api/content/<id>/socialVideoUrl` e aguarda o play. Usa a capa retornada pelo servidor ou o primeiro quadro do vídeo quando a capa está indisponível. |
| @menção | `mentionify`, `mentionsMe`, `notifyMention`, `setupMentionAutocomplete` |
| Reações da call | `setupEmojiPicker`: hover/clique/teclado abre só os atalhos; **＋** carrega o seletor completo; `renderQuickReactions`, `countReactionUse`, `closeCallReactions` |
| Fixar mensagem | `pinMessage`, `renderPins`, `setupPins`; servidor: `message-pin`, `text-pins` |
| "Está digitando" | `setupTyping`, `renderTyping`; servidor: `typing` |
| Senha da sala | cliente: `roomAccess`, `openRoomPasswordModal`, `setupRoomPasswordAdmin`; servidor: `io.use`, `isMemberKey`, `setRoomPassword` |
| Cargos e canais invisíveis | `permission-store.js`, `public/permissions.js`; `permissions-state`, `channel-access`, listas individualizadas e revogação no SFU |
| Exportar/importar perfil | `setupProfileTransfer` |
| Soundboard | `setupSoundboard`, `renderSoundboard`, `playSoundboard`; servidor: bloco `SOUNDBOARD` |
| Gravar reunião (estilo Craig) | `public/gravacao.js` (botão, janela, REC; a escolha do canal sobrevive a cada `channels-list`); `server/gravacao.js` (estado, quem falou quando, zip no canal); `sfu/gravacao.go` (faixas `.ogg`, rota `POST /gravar`, recusada sem `SFU_SECRET`). **Licença:** o server.js manda `manter` com os ids que conhece a cada 20 s; o SFU descarta o que não foi renovado em 90 s ou que o server.js não conhece (reinício do Node) e o server.js avisa `perdida` se o SFU esqueceu (reinício do SFU). Parar durante o início fica guardado (`pararDepois`). O SFU monta o zip no disco antes de responder (erro vira 500, faixa com falha vem em `X-Gravacao-Incompleta`) e o Node baixa direto pro disco conferindo `Content-Length` (máx. 4 GB). Zips ficam em `text/files/rec-<uuid>.bin` com cota própria de 20 GB e 2 GB de folga no disco (sem espaço, recusa; nunca apaga anexos); canal de destino apagado/recriado ou sem permissão → `text/gravacoes-sem-destino/`. SFU apaga `teletela-gravacao-*` abandonadas ao iniciar |
| Companhia da tela parada (aranha e gato) | `public/ocioso.js` (opção em Aparência, tempo parado, vigia a cada 10 s, não aparece com vídeo tocando nem no celular); `public/ocioso-aranha.js` (teia em canvas só do tamanho do canto + meia aranha de margem; aranha da folha `public/cassino-local/ocioso/aranha.png`, fora do git, gerada por `scripts/aranha-sprite.py` do pacote grátis vista de cima do Engvee, recolorida; sem a folha cai no desenho por código; ~30 quadros/s e só enquanto algo muda; `window.__ociosoRitmo` acelera nos testes). Cada aparição sorteia a teia (`planoOrbicular`: raios, espiral e ancoragens aleatórios; `planoBaguncado`: teia velha de canto) e ela puxa fios novos nos passeios (até 15); fios com barriga (curva quadrática) e gotinhas de cola. `window.__ociosoTipo` força o tipo nos testes. Preferências `ociosoBicho`/`ociosoMinutos`. Bicho novo = outra entrada em `BICHOS` + `<option>` no `#ocioso-bicho`. Gato: `public/ocioso-gato.js` (canvas pequeno andando por `transform` na borda de baixo; roteiro chega → parado → senta e se lambe → espreguiça → deita → dorme com "z"; espantado levanta e corre pro lado mais perto; folha `public/cassino-local/ocioso/gatos.png`, fora do git, gerada por `scripts/gato-sprite.py` do "Pet Cats Pack" do LuizMelo, CC0; sorteia 1 de 6 gatos, sem o preto no escuro nem o branco no claro; `window.__ociosoGato` força o gato nos testes). Teste: `tests/ocioso-browser.cjs` |
| Vídeos e arquivos no chat | `sendChatImage`, `chatAttachmentHtml`; servidor: `attachmentStorage`, `prepareAttachment`, `text-file`/`chat-file` |
| Sons ao mutar/desmutar | `playControlSound`, `setupDockControls`, `prefs.controlSounds`; quatro `.ogg` privados em `public/sounds/` |
| Sons de entrar/sair | `playCallSound`, `callSoundChoiceUrl`, `joinSoundUrl` (som do perfil) |
| Perfil (banner, moldura, gradiente, perfil grande) | `renderProfileDraft`, `frameClass`, `nameCss`, `renderBanner`, `openProfileCard`; servidor: `applyProfile` |
| Editor do próprio perfil | `openProfileSettings`, `setupProfileSettings`, `resetProfileDraft`; `#form-profile` na aba `data-settings-section="perfil"` |
| Enquadramento de foto/banner | `editProfileImage`, `setupImageCrop`, `prepareProfileImage`, `renderBanner`; geometria/validação: `image-crop.js` |
| Ping e cores da conexão | `syncConnectionMonitor`, `showConnectionQuality`, `setupConnectionTooltip`; servidor: `connection-ping` e capacidade `room-info.connectionPing` |
| Jogo e tempo de atividade | `setupGameActivity`, `pollGameActivity`, `renderUserActivity`; relógio: `public/game-activity.js`; detecção: `electron/game-activity.cjs`, IPC `get-game-activity`; servidor: `update-activity` |
| Admin | `setupAdminSettings`, popup da pessoa (`openUserPopover`); servidor: `moderate`, `applyServerModeration` |
| Transmissão de tela/câmera, várias telas | `startExtraScreen`, `streamKey`, `updateStageLayout`, `layoutMosaic` (mosaico redimensionável) |
| Prévia própria sob demanda | `showLocalPreview` guarda o stream mesmo oculto; `openStream` registra a prévia local ao clicar no próprio selo; `removeScreenStream` fecha a prévia sem parar a captura |
| Quem está assistindo | `syncWatching`, `renderStreamViewers` |
| Volume / ensurdecer | `audio-manager.js`: `VolumeMixerManager`, `DeafenController` |
| Volume e IA do microfone | `microphone.js`: RNNoise e ganho manual como na 3.7; `app.js`: `setupMicGain`, `openMicrophone`, `restartMicrophone` |
| Atalhos de teclado | seção 8d (`eventToAccelerator`, `SOLO_KEY_CODES`); globais: `setGlobalHotkeys` no `main.cjs` (Ctrl/Shift/Alt sozinhos via `uiohook-napi`) |
| Temas e visual | `style.css` (tokens em `:root`, `[data-theme="preto"]`, `[data-theme="claro"]`), `redesign.css` |
| Modo leve e pausa de animações | `applyPerformancePrefs`, `syncAppVisibility`, `setupPerformanceSelect`, `freezeAvatar`; CSS: `light-mode`, `pause-in-background` |
| Configurações (abas) | `openSettings`, `selectSettingsTab`; `#modal-settings` no `index.html`, abas `data-settings-tab` |
| Popup de novidades | `showWhatsNewOnce` (automático), `openWhatsNew`/`setupWhatsNew` (reabertura no início e configurações), `#modal-whats-new` |
| Tela inicial e amigos online | `electron/connect.html`/`.css`/`.js`, `launcher-preview.cjs` e IPCs do início no `main.cjs` |
| Som de um app só | Linux: `routeAppAudio` (PipeWire/Pulse); Windows: `native/win-audio` + `start-win-audio` |
| Auto-update | `electron-updater` no `main.cjs` (lê o `latest*.yml` do release) |

### Poker (5.0 em desenvolvimento)

`poker.js` (servidor) e `public/poker.js` + `public/poker.css` (interface). Texas Hold'em, uma mesa por canal, ao lado da do 21 (as duas existem ao mesmo tempo). Blinds fixos `SMALL`/`BIG` = 5/10, até `LUGARES` = 8, `PRAZO_VEZ` = 60 s. Evento único `jogar-poker` com `{ canal, acao, passo, valor? }`: `ver`, `sentar` (`valor` de 10 até o saldo; sem mesa, cria com `fichas: true/false`; só diversão senta com 1000), `comecar` (só a primeira mão; depois as mãos saem sozinhas com duas pessoas com fichas), `largar`, `passar`, `pagar`, `aumentar` (`valor` = até quanto a aposta da rua vai), `tudo`, `repor` (fora de uma mão em andamento), `ausentar`, `voltar` e `sair`. `passo` sobe a cada mudança e o servidor recusa pedido com `passo` velho (clique duplo, tela atrasada). O servidor manda `mesa-poker` pra todo mundo do canal com a visão de cada um: cartas dos outros só no showdown, `jogadas` (pagar, mínimo, máximo, pode aumentar) só pra quem tem a vez, `maoAtual` (nome da sua melhor mão), `restante` do tempo e, no resultado, `proxima` (ms até a próxima mão; o app recolhe as cartas e embaralha o monte ~2,6 s antes, classe `.mesa-limpa`).

Dinheiro: a pilha da mesa é um teto, não um saque. As fichas só saem da carteira quando vão pro pote (`por()` chama `fichas.mover(-x)`) e o pote volta pra carteira de quem ganhou ao fim da mão. No começo de cada mão a pilha é limitada ao saldo (o 21 e as apostas podem ter gastado). Assim o ranking mostra o saldo real e um reinício do servidor só perde o pote da mão em andamento.

Regras: dealer gira entre quem joga; no mano a mano o dealer é o small blind e fala primeiro antes do flop. Aumento mínimo = último aumento completo (pelo menos o big blind). All-in curto não reabre o aumento pra quem já falou (`nivel`/`nivelVisto`). Ninguém mais pode apostar: a mesa abre até o river de uma vez. `montarPotes()` faz os potes paralelos pelo total que cada um pôs (quem largou paga, mas não concorre); a sobra de divisão vai pra quem senta primeiro depois do dealer. `melhorMao()` avalia as 21 combinações de 5 entre 7 cartas; o avaliador fica em `public/poker-maos.js` (importado pelo servidor e pela mesa) junto com `CATEGORIAS` (tabela do botão **Mãos**, `#maos-poker`, com exemplos conferidos pelo próprio avaliador) e `categoriaDe()` (royal flush vira a categoria 9). Armadilha: o 21 põe `data-fase` no palco inteiro (`#mesa-21`), então regras do poker por fase precisam começar em `#jogo-poker[data-fase=…]`; e a regra comum do monte (`:is(#monte-21, .monte-poker)`) usa id, por isso a posição do monte do poker vai com `#jogo-poker` na frente. No app, o selo `.mao-poker` sob o seu nome mostra `maoAtual` e só troca quando as cartas novas pousam. Tempo esgotado: passa se der, senão larga; `FALTAS_PRA_AUSENTE` = 2 seguidas deixa ausente (não recebe cartas; se estiver numa mão, joga sozinho na hora). Quem sai no meio da mão larga e libera o lugar quando ela acaba.

**Fora da call:** o botão `#atividades-open` da barra lateral (junto de Amigos) chama o mesmo `atividades.onclick` do `vinte-e-um.js` com `canal = null`: o palco abre no salão sem pedir a mesa, o botão do topo vira "Fechar", e o `salao.js` marca 21, poker, roleta e apostas com `aria-disabled` ("Entre numa call pra jogar"), porque essas mesas são por canal. O Seu cassino (e a Colheita, quando ligada) só pede conta no servidor. Por isso o app preenche `appState.myUser.accountId` pelo `account-state`, que antes só vinha ao entrar num canal. Entrar ou sair de uma call com o palco aberto fecha o palco (`sincronizar`).

Interface: a entrada das Atividades é o salão (`public/salao.js` + `public/salao.css`, painel `#salao-jogos`), com um cartão por jogo (21, Poker, Apostas) feito das cartas e fichas em pixel e o status ao vivo (quantos na mesa, "Sua vez!" em dourado, aposta aberta). A arte vai de 2× pra 3× (cartão ≥ 400 px) e 4× (cartão ≥ 540 px): a escala mede o próprio cartão (`container: cartao`), porque com 4 cartões lado a lado em 1080p/2K o salão é largo mas o cartão não, e a arte vazava; no layout de celular o cartão desliga esse contêiner e a arte fica em 1×. Espaçamento e letra usam o contêiner próprio `salao`, porque em tela cheia o palco sai do fluxo e a medida pelo palco não muda. A moeda aparece pro usuário como **Colheita Coins** ("coins"); no código continua `fichas`. O salão escuta `mesa-21`, `mesa-poker` e `aposta` e pede `ver` dos três ao entrar no canal e ao abrir o palco; o servidor não sabe do salão. Abrir o palco cai no salão, a não ser que você esteja sentado numa mesa (aí vai direto pra ela). Dentro de um jogo, `#voltar-salao` ("← Atividades") volta; o cartão de Apostas só abre o painel `#apostas-21`. `palco.dataset.jogo` é `salao`, `21` ou `poker`, e o evento `teletela-aba-jogo` avisa o 21 e o poker (cada um põe o próprio título e só toca som com o seu jogo na frente). O cabeçalho (carteira, apostas, ranking, som, tela cheia) é compartilhado; o 21 fica em `#jogo-21` e o poker em `#jogo-poker`. As peças comuns (carta, pilha de fichas, rosto, fichas voando) estão em `public/mesa-pecas.js`. Cartas e fichas são pixel art do pacote "(Pixel) Poker Cards" de IvoryRed (CC BY 4.0, crédito obrigatório em `public/baralho/LICENCA.txt`, no README e dentro do app: no pé do Ranking (`.creditos-21`) e na seção fixa **Créditos** no fim do `#modal-whats-new` (`.whats-new-creditos`), que não pode sumir quando as novidades forem reescritas a cada versão): `public/baralho/<valor>_of_<naipe>.png` (48×64, verso em `verso.png`) e `public/fichas/<cor>-<n>.png` (pilhas prontas de 1 a 10 fichas, 32 px de largura, 30 px + 2 px por ficha; as de 3, 5–7, 9 e 10 foram geradas repetindo a faixa lateral da pilha de 8 do pacote). `public/mesa-pixel.css` vem depois de `vinte-e-um.css`/`poker.css` e troca o desenho em CSS pelas imagens. As fichas ficam em 1× (32 px), porque menores que isso o pixel art perde pixel. `pilha()` monta uma coluna por cor (empilhar fichas soltas mostraria a emenda de cada uma); no círculo de aposta as colunas viram um montinho. Pixel art não pode inclinar (fica serrilhado): o leque é reto, as cartas voam sem girar e viram no estilo retrô (`virarRetro`: achata, troca a face e abre em quadros). Também em `mesa-pecas.js`: `voarFichas` (arco, uma coluna de cada vez), `cairFicha` (a ficha clicada cai na coluna da cor dela) e `brilhar` (estrelinhas em quem ganhou); tudo respeita o "reduzir movimento" do sistema e os sons em `public/sons-mesa.js` (mesmo botão de som; ensurdecer cala). Se a vez chega com o palco fechado, no salão ou no 21, aparece um toast. Testes: `tests/poker.test.js` (avaliador, potes, fluxo, tempo, saída e 300 mãos aleatórias conferindo que nenhuma ficha some; `POKER_SEMENTE=n` troca a semente) e `tests/poker-browser.cjs` (duas janelas e um celular de ponta a ponta; `PRINTS=/pasta` salva prints). Fechar Atividades (`recolher()` em `vinte-e-um.js`) dispara `teletela-aba-jogo` com `salao` **antes** de esconder o palco: jogo novo que toca som, aposta sozinho ou assiste alguém tem que parar nesse aviso (`tests/fechar-atividades-browser.cjs`).

### Apostas estilo Twitch (5.0 em desenvolvimento)

`apostas.js` (servidor) e `public/apostas.js` + `public/apostas.css` (interface). Uma aposta por canal de voz, num só evento `aposta` com `{ canal, id, acao }`: `ver`, `criar` (`titulo`, 2 a 10 `opcoes`, `segundos` em 60/120/300/600/1800), `palpitar` (`opcao`, `valor` inteiro até o saldo; dá pra pôr mais na mesma opção, não trocar), `fechar`, `resolver` (`opcao`) e `cancelar`. Quem criou (ou o dono do servidor) fecha, marca e cancela; quem criou também pode apostar. Fecha sozinha no tempo. O pote vai pra quem acertou na proporção do que pôs (sobra pela ordem dos palpites); ninguém acertou ou cancelou devolve tudo. O servidor responde e manda `aposta` pro canal com `{ aposta, carteira }`; o resultado fica 15 min e some. Os sons (abrir, pôr fichas, fechar, resultado) usam `public/sons-mesa.js` e tocam pra quem está vendo o card. Na interface o card fica no topo do chat da call (`#aposta-chat`, some no canal de texto, recolhe e esconde o resultado), no botão de moeda do cabeçalho do chat (`#btn-chat-aposta`) e no painel Apostas das Atividades (`#apostas-21`). Quem cria usa o `<dialog id="dialogo-aposta">`. O app dispara `teletela-call-joined` e `teletela-chat-view` pra o card acompanhar canal e chat.

### Roleta (em teste local)


### Dados, Cavalos e Bacará (local, ainda sem release)

Três mesas da call com a mesma base. No servidor, `server/jogos/mesa-de-casas.js` (`criarMesaDeCasas`) cuida do que as duas têm igual à roleta: uma mesa por canal, primeira ficha abre o tempo, ficha sai da carteira na hora e volta se a pessoa sair antes de fechar, `rodada` contra pedido atrasado, limite de pedidos, pagamento, placar, lucro da banca e histórico de 12. O que é do jogo vem em `regras` (comentadas no arquivo): `dados.js` e `cavalos.js`. Na tela, `public/mesa-casas.js` monta painel, fichas e avisos e põe a ficha em todo elemento com `data-alvo`; `public/dados.js` e `public/cavalos.js` só têm cenário, animação e texto. Mesa nova desse tipo: um arquivo de regras, um de tela e as linhas em `server.js`, `app.js`, `index.html` e `salao.js`.

Eventos `jogar-dados`/`mesa-dados` e `jogar-cavalos`/`mesa-cavalos`, com `{ canal, acao, rodada }`: `ver`, `apostar` (`alvo`, `valor`), `desfazer`, `limpar`, `pronto`, e `jogar` só nos dados. Diferente da roleta, `ver` já cria a mesa (as cotações precisam existir antes da primeira ficha). Tudo fica na memória; só `banca.json` e `placar.json` gravam. O bacará usa `jogar-bacara`/`mesa-bacara`, com as mesmas ações.

- **Dados** (`public/dados-regras.js`, usado pelos dois lados): fases espera → apostando (20 s) → mao (até 10 s pra quem está com os dados jogar, senão rolam sozinhos) → rolando → resultado. Pagamentos em décimos (`PAGA`), com volta média de 94% a 98%. A mão passa pra próxima pessoa apostando quando sai 7, quando quem tinha os dados não apostou ou quando saiu da call. Os números só vão pra tela na fase `rolando`.
- **Cavalos** (`public/corrida.js`): cada páreo sorteia um peso por cavalo; `chances()` calcula a chance exata de vencer e de pódio, a cotação é 95% dividido pela chance (arredondada pra baixo) e a chegada é sorteada com os mesmos pesos. Tirar todas as fichas não sorteia cotação nova. A tela recebe `ordem` e `semente` na largada e `montarCorrida()` dá a posição de cada cavalo em cada instante, igual pra todos: as ultrapassagens são ondas que somem na chegada. Mexeu nas ondas, rode `tests/dados-cavalos.test.js` (ninguém pode andar pra trás nem chegar fora da ordem).
- O canvas da pista desenha em múltiplo inteiro do pixel da tela e a altura segue a da janela (em janela baixa corta o céu; na corrida cresce, porque as fichas somem do painel).
- **Bacará** (`public/bacara-regras.js`, `server/jogos/bacara.js`, `public/bacara.js`): sapato de 8 baralhos novo a cada mão e terceira carta pela tabela do punto banco. `PAGA` em décimos (jogador 20, banca 19,5, empate 100, pares 130); no empate, jogador e banca devolvem. Retorno medido em 2 milhões de mãos: jogador 98,8%, banca 98,9%, empate 95%, pares 97%. A mão inteira vai pra tela quando as apostas fecham e `roteiro()` diz a hora de cada carta, igual nos dois lados: quem abre no meio vê as cartas que já deviam estar na mesa. A mesa (`public/bacara.css`) é uma meia-lua: as casas são botões em meia-elipse empilhados, e `riscar()` redesenha em SVG as faixas e os nomes em arco a cada mudança de tamanho; os raios em `FAIXAS` e no CSS têm que ser os mesmos. Cada pessoa que aposta ocupa um lugar (`angulo()`), com a pilha dela na frente (`fichasProprias`: `mesa-casas.js` não põe o total na casa). O histórico guarda 48 mãos (`regras.historico`). Sapato e bandeja: `scripts/arte-bacara.py`.
- Arte: `scripts/arte-cavalos.py`, em cima de um cavalo e de dados CC0 (créditos em `public/cavalos/LICENCA.txt` e `public/dados/LICENCA.txt`).
- **Salão:** as mesas da call ficam numa fileira que desliza de lado (`public/carrossel.js`): 4 cartões à vista, do tamanho dos de baixo. Arrastar com o mouse e as setas são do arquivo; toque, touchpad e Tab usam a rolagem do navegador. A seta acende quando tem mesa ativa fora da vista (`acenderSetas` em `salao.js`), então mesa nova só precisa entrar na lista do `index.html`. Até 600 px continua a lista em pé. Teste: `tests/salao-browser.cjs`.
- Testes: `tests/dados-cavalos.test.js` e `tests/dados-cavalos-browser.cjs` (duas contas, celular; com `PRINTS=` também os três visuais). Bacará, fama das mesas e missão: `tests/bacara.test.js` e `tests/bacara-browser.cjs`.

### Aviãozinho (local, ainda sem release)

Jogo de "crash" da call. Servidor em `server/jogos/aviaozinho.js` (`criarAviaozinho`, ligado no `server.js` igual à roleta: `conectar`, `sair` ao deixar o canal, `atualizarTodas` quando o saldo muda por fora). Uma rodada por canal de voz. Evento `jogar-aviaozinho` com `{ canal, acao, rodada }`: `ver`, `apostar` (`valor` inteiro a partir de 5, até o saldo; `APOSTA_MAX` de 1e12 é só pra aposta × 1.000 caber num inteiro seguro (até 01/12/2026 o teto era 10.000), `auto` opcional de 1,01 a 1.000 em centésimos; apostar de novo antes da decolagem troca a aposta e devolve a antiga), `cancelar`, `pronto` e `sacar`. A mesa vai pra todos do canal em `mesa-aviaozinho` (`fase` espera/apostando/voando/caiu, `restante` em ms no embarque e no placar, `voo` = ms desde a decolagem, `ponto` só depois que cai, `historico` dos últimos 15, `apostas` com `valor`, `pronto`, `saiu` (multiplicador do saque) e `ganho`; o `auto` só vai pro dono da aposta). A primeira aposta abre `TEMPO_APOSTAS` (15 s); todos prontos decola antes. **Curva:** multiplicador = e^(`VELOCIDADE` × ms), `VELOCIDADE` 1e-4 (2× em ~7 s, 10× em ~23 s), mostrado em centésimos pra baixo (`multEm`); a tela usa a mesma fórmula (`public/aviaozinho.js`) e anda sozinha a partir de `voo`. **Sorteio:** `pontoDoSorteio(u)` = ⌊0,97/(1−u)⌋ em centésimos, de 1,00 a `TETO` (1.000×), com `u` de `randomInt`. A chance de passar de x é 0,97/x, então a casa fica com 3% em qualquer estratégia; 3% das vezes cai em 1,00× (nem decola). O ponto fica só no servidor até cair. **Saques:** `sacar` vale o multiplicador do servidor na hora que o pedido chega (`floor(valor × mult)`); o automático sai sempre no valor marcado, se o avião chegar nele (`auto ≤ ponto`). Os timers agendam o próximo saque automático ou a queda (`proximoEvento`); antes de qualquer pedido o servidor roda `passo()`, então um timer atrasado não deixa sacar depois da queda. Sair da call antes da decolagem devolve a aposta; com o avião no ar, saca na hora. Só com conta (visitante assiste). Não dá fama no Seu cassino (não tem máquina dele). **Interface:** `public/aviaozinho.js` + `public/aviaozinho.css`, painel `#jogo-aviaozinho` e cartão `data-jogo="aviaozinho"` no salão. O palco usa um `<canvas class="cena-aviao">` (DPR 2×) com céu em camadas que evolui continuamente por altitude (entardecer na pista → céu aberto/nuvens → crepúsculo → estratosfera com aurora → espaço estrelado), câmera dinâmica que começa perto na pista e acompanha a decolagem, altímetro deslizante na borda direita, rastro luminoso + fumaça e paraquedistas animados quando alguém saca. O avião (`<symbol id="aviao-simbolo">` no `index.html`, desenho clássico vermelho/ouro com trem de pouso e hélice com `<animate>`) vai na ponta. O áudio procedural em Web Audio (`criarAudioAviao`, ligado no mesmo mixer da call) faz o ronco contínuo da hélice subindo com o multiplicador, contagem regressiva na pista, decolagem, marcos pentatônicos, saque/paraquedas e *whoosh* Doppler na fuga. Controles com campo numérico editável, atalhos `½`/`2×`/`Máx`/`Limpar`, fichas e presets de saque automático (`1,5×`/`2×`/`5×`/`10×`); aposta e automático ficam no `localStorage` (`teletela-aviaozinho`). Espaço saca. **Armadilha:** o app pausa todas as animações CSS quando está sem foco (`html.pause-in-background` em `style.css`), então o avião voar pra longe é `transition`, não `animation`, senão ele ficava parado na tela. E o palco `#mesa-21` também recebe `data-fase` (do 21): os seletores de fase usam `#jogo-aviaozinho[data-fase]`. Salão com 7 cartões (Colheita ligada) fica 4 + 3 a partir de 1000 px (`roleta.css`). Testes: `tests/aviaozinho.test.js` (curva, retorno de 97% em vários alvos, saque manual e automático, queda em 1,00×, trocar/cancelar/sair, timer atrasado) e `tests/aviaozinho-browser.cjs` (duas contas, saque no botão e no automático, saldos, o avião some).

### Colheita

A versão com trilhas é a implementação principal local. O cartão das Atividades usa o painel `#jogo-comilanca` e o evento Socket.IO `comilanca`. O cenário e os quatro retratos provisórios ficam em `public/colheita/`. A função `rosto(cor)` usa o mesmo retrato na grade, no marcador de nível e no cartão do salão. A paisagem incorpora o celeiro CC0 do Seu cassino.

Regras de slot de coleta, em `public/comilanca-motor.js`. Grade de 6×6 que cresce até 8×8; os quatro coletores comem as pedras da cor deles e todos os especiais encostados, refazendo o caminho até a última bifurcação com comida. O **pathfinding** usa BFS em camadas (`primeiroPassoBFS` + `pontuarTerritorioPonte`): primeiro busca o menor caminho até medalha/prisma útil alcançável antes de comer gemas laterais, depois cogumelo/pipoca, depois `melhorPassoConectado` (olha tudo que dá pra comer dali, escolhe uma casa boa pra terminar, como estação de trem, ponte, outro amigo ou o centro, e limpa os ramos laterais antes de ir pra ela), e por fim avalia as pontes de pipoca adjacentes escolhendo a que abre o território mais valioso. Todas as cores pagam igual (`PAGA`: níveis 1–7 de `0,095×` a `7,80×` aposta, `ESCALA = 1` fixa em todos os modos); quem está em nível mais alto anda primeiro. **Medidor:** cada pedra/curinga recolhido conta; a cada `MEDIDOR` (23) ganha um baú (até 3), e quando a turma trava cada baú vira 3 pedras em especiais (`SORTEIO_BAU`). **Especiais:** curinga (pedra da cor de quem come), moeda (valor × aposta; `MOEDAS` até `500×` e `max`, que paga o que falta pro teto), medalha (+1/2/3 níveis na cor), prisma (+1/2/3 nas quatro), cogumelo (avalia todos os blocos de outra cor encostados via `pontuarGrupoCogumelo`, priorizando o maior bloco e vizinhança de especiais/mesma cor; 14% de cada virar especial; sem outra cor encostada, gera 1 especial de baú ao lado), pipoca (enche os vazios de pipoca `ponte` e ativa `pipocaNaVolta`, permitindo travessias multi-casa via BFS `planoPonte` e liberando nova travessia pra turma a cada pipoca comida), espantalho (no fim, cada espantalho pego solta a turma em lugares novos) e bomba (no fim, explode as pedras em 3×3, a grade cresce uma casa e a turma cai de novo). **Quando trava**, nesta ordem: baús, espantalho, bomba, briga (3+ amigos grudados sempre brigam; dupla travada briga com `CHANCE_BRIGA_PAR = 0,22`: a poeira prioriza vizinhos novos com coletáveis em 70% dos passos, recolhe trevos, moedas, espantalhos e bombas e tira as pedras), troca (dois encostados trocam se destravar alguém), e por fim a avalanche. **Bônus:** 3 trevos na rodada base dão 5 giros grátis; cada **4º+ trevo na rodada base** concede `+1 baú` (ou `+1 nível` em todas as cores se os 3 baús estiverem cheios, marcado com `motivo: 'trevo'` pro aviso na tela); dentro do bônus, cada trevo dá `+1 giro grátis`. Grade, níveis, medidor e baús passam de um giro pro outro, e os baús pendentes abrem no 1º giro. **Teto** de 10.000× a aposta pra jogada inteira (`TETO`), decidido pelo dono em 29/11/2026.

**Compras** (`COMPRAS`, só no jogo normal) e **calibração**: caça ao bônus 3×, festa da pipoca 10× (enche de pipoca sempre que trava), grade máxima 25× (giro na 8×8 já abrindo 1 baú pronto), bônus 100× (3 trevos ao alcance, nível 1) e super bônus 500× (giros na 8×8, nível 1, e toda medalha sobe as 4 cores). Os dois **esquentam** (`PERFIS[modo].esquenta`): enquanto a média da turma não chega em `ate`, o sorteio das casas usa uma tabela com muito mais medalhas e prismas (sempre de +1); depois disso, nível só pelo baú. A turma costuma terminar no nível ~3 no Bônus e ~6–7 no Super. `scripts/simular-paraguaios.mjs` mede retorno, faixas de sorte e nível por giro: rode depois de mexer em qualquer peso **ou no caminho dos pássaros**. Medido em 29/12/2026 com o Urubu voltando até 4 vezes na rodada (6.2.3): Girar ~100%, Caça ~92%, Pipoca ~104%, Grade ~103%, Urubu ~110%, Bônus ~100% e Super ~104% (margem de 1 a 3 pontos). Em 31/12/2026 o embarque de quem estava travado subia Girar, Caça, Pipoca e Bônus em 2 a 7 pontos; `chanceMorto` do Girar (0,915) e da Caça (0,535), os especiais da Pipoca (×0,9) e a medalha do Bônus foram acertados pra ficar no mesmo retorno. **Saideira (`SAIDEIRA`):** no Bônus e Super bônus, se os giros acabarem com acumulado abaixo de 38% do custo, concede no máximo 1 giro extra (`saideira: true`, com banner aleatório de `FRASES_SAIDEIRA` no app) já entrando com 3 baús prontos (segura as compras ruins; não é piso garantido). **Proteção contra sequência seca (`PITY_SECOS = 5` em `server/jogos/comilanca.js`):** após 5 giros normais seguidos com prêmio 0, o próximo passa `{ semMorto: true }` ao motor. **Horário Bugado (`BUGADO`, desligado desde 07/12; `TELINHA_BUGADO=1` liga):** janela secreta diária de 10–15 min com piso de 1,5× limitada a `maxCreditos = 12` créditos/dia por conta (`pesoModo`: girar/caça/pipoca = 1, grade = 2, bônus = 3, super = 6, persistido em `bugado.usos` no `comilanca.json`). Todos os 6 modos usam paytable fixa (`ESCALA = 1`) com perfis de sorteio (`PERFIS`) (retornos medidos acima). O trem leva o amigo e solta de 1 a 3 especiais (`SORTEIO_TREM`; 78%, 16% e 6%). A proteção conta só giros secos seguidos **na mesma aposta**: se valesse trocando, girar seco no 5 e apostar 100 no giro garantido devolvia ~250%. Servidor: `comprar` com `modo` (`comprar-bonus` continua como o bônus, pra app antigo). A interface anima os eventos `bau`, `abrir`, `transformar`, `pipoca`, `atravessar`, `espantar`, `explodir`, `briga`, além dos antigos; o menu Comprar mostra as 6 compras com o preço da aposta e pede dois toques (o primeiro arma por 3 s). A comemoração mede o prêmio contra o custo: 10/25/60× no giro e 2/5/20× nas compras. **Quem assiste** (`syncAtivo` em `public/comilanca.js`): `entrar-sala` no meio de um giro devolve `ultimaJogada` e `agoraServidor`, e a tela engole o que já passou (`pular`, em ms de animação). Atraso só conta o que cada espera passou do combinado (aba parada); comparar com o relógio corrido fazia pular depois de toda comemoração e terminar antes do dono. No pulo as esperas não esperam: troca de peça feita por `setTimeout` ou no fim de um voo tem que passar por `umaVez` + `acertarPendentes()`, senão escreve por cima dos eventos seguintes. Testes em `tests/comilanca.test.js`, `tests/comilanca-sincronia-browser.cjs` e `tests/comilanca-browser.cjs` (só passa com a Colheita ligada nos dois lados).

Servidor em `roleta.js` (`criarMesasRoleta`, ligado no `server.js` igual ao poker: `conectar`, `sair` ao deixar o canal, `atualizarTodas` quando o saldo muda por fora). Uma mesa por canal de voz, criada pela primeira ficha e apagada quando volta pra espera sem ninguém no canal. Evento `jogar-roleta` com `{ canal, acao, rodada }`: `ver`, `apostar` (`alvo`, `valor`), `desfazer`, `limpar`, `pronto`; a mesa vai pra todos do canal em `mesa-roleta` (`fase` espera/apostando/girando/resultado, `restante` em ms, `numero` só a partir do giro, `historico` dos últimos 12, `apostas` com as fichas de cada um). Alvos: `n0`…`n36` e `vermelho`, `preto`, `par`, `impar`, `baixo`, `alto`, `d1`–`d3`, `c1`–`c3` (`alvoValido`, `multiplicador`: número 36×, dúzia/coluna 3×, o resto 2×, já com a aposta; 0 leva as de fora). Só com conta (visitante só assiste). A ficha sai da carteira na hora e `desfazer`/`limpar`/sair da call com as apostas abertas devolvem; com a roda girando a aposta fica e paga mesmo com a pessoa fora. Tempos: `TEMPO_APOSTAS` 25 s a partir da primeira ficha (todos com ficha em **Pronto** gira antes), `TEMPO_GIRO` 7 s (a tela usa o mesmo), `PAUSA_RESULTADO` 6 s; máximo de 200 fichas por pessoa por rodada. O sorteio é `randomInt(37)` e vai pra tela já no início do giro, pra ela animar até o número. Interface em `public/roleta.js` + `public/roleta.css`, painel `#jogo-roleta` e cartão `data-jogo="roleta"` no salão. A roda é `public/roleta/roda.svg` (gerada por script, ordem real da roda europeia, 0 no topo); a tela gira a imagem até a casa ficar no topo (ângulos acumulam, nunca volta) e a bola (`.bola-orbita`) gira ao contrário e cai do trilho pra casa no fim. Abrir no meio do giro anima só o que falta; no resultado já aparece parada. Pano em grade de 14 colunas (0, 12 de números, 2:1) e 5 linhas, com a ficha de maior valor que cabe no total de cada casa e anel dourado nas suas. Sons: fichas do pacote Kenney e tiques da bola feitos na hora (`tocar.tom`). Com 5 jogos o salão vira 3 + 2 centralizado (salão ≥ 601 px) ou 5 lado a lado (≥ 1240 px). **Armadilha corrigida:** o salão achava o cartão com `[data-jogo="x"]`, mas o palco `#mesa-21` também tem `data-jogo` (o jogo aberto), então com um jogo aberto o status ia pro primeiro cartão; agora procura `.salao-cartao[data-jogo]`. Testes: `tests/roleta.test.js` (pagamentos, fluxo com relógio de mentira, devoluções) e `tests/roleta-browser.cjs` (duas contas apostam, ficam prontas, conferem saldo e que a roda parou no número).

### Seu cassino (idle, desde a 5.1.0)

Cassino e fazenda de cada conta ("Fazenda" na tela; no código ainda é `roca`), que rendem fichas parados. Regras sem tela em `public/cassino-regras.js` (importado pelo servidor e pelo app, como o `poker-maos.js`); servidor em `cassino.js` (`cassino.json` no diretório de dados, um estado por `accessId` de conta); interface em `public/cassino.js` + `public/cassino.css`, painel `#jogo-cassino` e quarto cartão do salão (`data-jogo="cassino"`). Evento único `cassino` com `{ acao, ... }`: `ver`, `coletar`, `plantar` (`i`, `cultura`), `plantarVazios`, `colher` (`i`), `colherTudo`, `vender`, `liberar`, `maquina`/`melhorar`/`contratar` (`id`), `alavanca`, `visita`, `amigos`, `visitar`/`ajudar` (`chave`), `mover` (`tipo`, `i`, `x`, `y`), `girar` (`tipo`, `i`), `proxima` (`i`, `cultura` ou null), `proximaTodos` (`cultura`), `arrancar` (`i`), `entregar`/`trocarEncomenda` (`i`), `comprarBicho`/`alimentar`/`recolher` (`tipo`), `construir` (`id`), `produzir` (`receita`), `recolherFabrica` (`id`), `venderItem` (`item`), `atender`/`dispensar` (`i`), `porNaBarraca` (`vaga`, `item`, `qtd`, `preco`), `tirarDaBarraca` (`vaga`), `comprarBarraca` (`chave`, `vaga`, `item`, `qtd`, `preco`), `gorjeta` (`id`), (servidor → app) `cassino-fama`, `cassino-barraca` (pro vendedor, `{ nome, item, qtd, preco }`), `legado` (`id`, paga em estrelas). Resposta: `{ estado, carteira, agora, teste, temporada: { numero, fim }, fimTemporada, resultado }`; quem recebe ajuda ganha `cassino-ajuda`. O servidor põe o saldo da carteira em `e.fichas`, roda a regra e devolve a diferença com `fichas.mover` (nada vira ficha sem passar pelas regras). O tempo anda de minuto em minuto em `avancar()` (máx. 14 dias de uma vez); o cofre para no limite de horas, então ficar online não rende mais que coletar 2x por dia. Limites: alavanca 300/dia e 12/s, visita surpresa 8/dia (alavanca e visita surpresa não têm mais botão nem visitante na tela; as ações seguem no servidor), ajudar 1x por dia por amigo. `TELINHA_CASSINO_TESTE=1` liga `pular` (1 h/1 dia), `encerrarTemporada`, três amigos de mentira e começa a carteira com 5.000; sem ele essas ações são recusadas. **Temporada global** (5.1.0): `cassino.json` guarda `temporada: { numero, inicio, fim }`, a mesma pra todos. Acaba às 06h UTC (03h de Brasília) do dia 1 (ver Calendário da temporada, abaixo). Ao criar a primeira (lançamento), `fichas.garantirMinimo(5000)` sobe quem tem menos, sem tirar de ninguém. `verificarTemporada()` roda ao iniciar e a cada minuto; no fim, cada jogador (menos os de mentira) avança até a hora do fim, passa por `fimTemporada` (1 estrela; 2 com o cassino ou a fazenda no máximo, `faltamPorLado`: cassino = máquinas, salão, cofre, bar e equipe, o resto é fazenda; 3 com os dois; fica o legado) e ganha `fimTemporada: { numero, novas, ganho }`, toda carteira de conta vai pra 5.000 (`resetarTodas(5000)`) e quem está conectado recebe `cassino-temporada` (o app pede `ver` e mostra o aviso uma vez por temporada, guardado em `localStorage`). Se o servidor estava desligado há mais de um dia na hora do fim, a próxima conta a partir de agora. O topo do cassino mostra "Temporada N · acaba em X dias". O `encerrarTemporada` do servidor de teste continua sendo só da própria conta. **Ajuste da 5.2.3**: metas do dono pela chance de lucro (Bônus comprado ~30%, retorno ~113%; Super ~37%, ~105%; Pipoca e Grade ~20%; Caça abre bônus a cada ~100 giros; giro normal ~96% com bônus a cada ~510). O Bônus comprado tem tabela própria (`ESP_COMPRA`). Retorno se mede com centenas de milhares de giros: com poucos milhares a variação passa de 5 pontos. Pássaro escondido fica por `style.opacity` (`sumirAmigo`), nunca por animação com `fill: forwards`: o Chromium às vezes tira essa animação do `getAnimations()` e ela seguia segurando a opacidade em 0. Encomendas da fazenda vencem em 6 h (`vence`). A ajuda (`ajudar`) paga os dois com metade da renda por hora de **quem ajuda** (`receberAjuda(e, valor)`), mínimo 15. **Paraguaios** (5.2.2): a Colheita (`comilanca*`) passou a se chamar Paraguaios na tela; o código e os arquivos continuam `comilanca`. O `comilanca.json` também guarda `feitos` (ajustes de uma vez só via `comilanca.umaVez`, ex.: `desculpa-5.2.2`, que deu 500 coins a quem tinha fama em `caca`). Na queda de pedras, `desenharGrade` só reaproveita peça com o mesmo `data-sim` do servidor. **Presente** (6.0): um Bônus grátis por conta nos Paraguaios e outro nos Portais, sempre na aposta 5. `PRESENTE` em `server/jogos/comilanca.js` e `server/jogos/portais.js`; quem já usou fica em `comilanca.json` e `portais.json`. `ver` devolve `presente: true/false` e a ação `presente` gira sem cobrar, gravando antes de pagar. Pra dar outro, troque `PRESENTE.nome` nos dois. **Relançamento** (5.2.0): `criarCassino({ relancamento: '5.2.0' })` (passado pelo server.js) roda uma vez e grava `relancamento` no `cassino.json`: apaga os cassinos de todo mundo (sem estrela), `resetarTodas(5000)` e começa a temporada 1 de novo a partir da subida. Pra outro relançamento, troque o valor; com o mesmo valor, reiniciar não zera de novo. O ranking por temporada e semanal fica em `placar-store.js` (`placar.json`) e aparece no painel `#ranking-21`; a compra na barraquinha é transferência entre amigos e não conta como renda do cassino.

**Xadrez** (regras puras em `public/xadrez-regras.js`, conferidas por perft; mesa e Chefão em `server/jogos/xadrez.js`; tela em `public/xadrez.js`/`.css`): evento `jogar-xadrez`, difusão `mesa-xadrez` (com a carteira de quem joga) e `xadrez-bot`. Uma mesa por canal, só pra quem está na call dele. **Ninguém aposta sem aceitar:** cada assento tem `pronto`; `sentar` e `pronto` mandam a aposta que a pessoa está vendo (diferente da mesa = recusado), mudar aposta/relógio com os dois sentados ou acabar a partida desfaz o "pronto", e de fora não se mexe na mesa ocupada. O **Chefão** (`xadrez-bot.js`) usa o `stockfish` do sistema (o `install.sh` instala pelo apt; `STOCKFISH_PATH` aponta outro) e só conta com ele depois de testar um lance ao ligar. **Sem Stockfish funcionando o bolão fica fechado** e o treino usa o motor em JS, num `Worker` (na thread principal cada lance parava o servidor ~0,4 s); se ele falhar numa partida valendo, a entrada volta. Um lance por vez pra todo mundo. Bolão pago 1× por conta (`xadrez.json`). **Queda:** sair da call no meio guarda a cadeira por `VOLTA_MS` (60 s) com o relógio correndo; a mesma pessoa retoma no próximo pedido (o app manda `ver` ao entrar na call); os dois fora = empate. **Plateia** (ação `palpite`): quem assiste aposta num dos dois até `PALPITE_ATE` meios-lances; o pote é só dos palpites, sem dinheiro da banca (pra entregar partida não dar lucro), e volta inteiro no empate, sem aposta contra ou se desistirem antes de fechar.

**Armadilha de desempenho (`:has()`):** nunca termine em alvo genérico (`> *`, `> :last-child`, `> :not(...)`) uma regra que tem `:has()`. O Chromium passa a recalcular o estilo da página inteira a cada mudança em qualquer lugar: em 26/12/2026 duas dessas na call do Vidro e uma na barra de teste da fazenda deixavam o cassino em ~25 quadros/s num monitor de 180 Hz (10 ms por recálculo; sem elas, menos de 2 ms). Termine sempre numa classe.

**Armadilha de empilhamento:** não ponha `isolation`, `transform`, `filter` ou `z-index` no `.stage-section`. Loja, Jornal, Ajuda e tutorial do cassino são `position: fixed` lá dentro e ficariam atrás da coluna de Membros.

**Portais** (motor puro em `public/portais-motor.js`, servidor em `server/jogos/portais.js`, tela em `public/portais.js`/`.css`): grade 7×7 de grupos com Portais que se fundem. Medido contra a demo oficial do Fire Portals em 27/12/2026 (até a 6.1.0 o Portal chegava a 500× em 90% dos bônus e os grupos pagavam 10,7% da tabela, então 500× não valia quase nada). Agora a tabela (`SIMBOLOS[id].paga`, de 5 a 15+) é a oficial, igual no giro e no bônus, com os 7 símbolos na mesma chance. RTP perto de 96% em todos os modos, como no original (pedido do dono em 27/12); só a Ante de 5, 10 e 25 rende menos, porque o preço arredonda pra cima. O prêmio quebrado vira chance de 1 coin a mais (`premioInteiro`): arredondando sempre pro mais perto, a aposta de 5 devolvia mais de 100%. Aposta de 5 a 10.000; a compra custa 100× a aposta e rende ~96× em média (99 mil compras medidas): metade paga mais de ~62×, **1 em 3 paga mais do que custou**, 1 em ~90 passa de 500× e 1 em ~185 de 1.000×. Até a 6.2.1 o retorno médio era o mesmo, mas só 1 em 6 dava lucro (e 1 em ~47 passava de 500×), então quase ninguém via um ganho. A diferença é a `CHANCE_LUCRO`: 1 em 5 dos bônus que dariam prejuízo é trocado por um da `FAIXA_LUCRO` (110× a 250×), e quem paga por isso é a `CHANCE_REPETIR_BONUS`, menor que a do giro. O maior Portal passa de 100× em ~14% dos bônus e chega ao limite (500×) em ~1%, nunca pagando menos que a compra (`bonusServe`). Na fusão cada Portal soma o +1 dele **antes** de multiplicar (4× com 5× = 5 · 6 = 30×). Diferenças pro original, todas a pedido do dono: lá os Portais do mesmo grupo somam na hora de pagar (aqui multiplicam), o limite é 2.500× e o prêmio máximo 10.000× (aqui 500× e 5.000×), o bônus herda os Portais do giro que abriu (aqui começa sem) e uma compra pode voltar só 6×. Em 13 bônus jogados na demo: média de 87×, mediana de 56×, maior Portal entre 5× e 1.047× (3 dos 13 passaram de 100×). O **piso** resolve essa última diferença: bônus abaixo de `PISO_BONUS` (30×) e giro abaixo de `PISO_GIRO` (0,3×) são trocados por outro sorteio dentro da faixa (`FAIXA_BONUS`, `FAIXA_GIRO`); quem passa do piso fica como saiu. A comemoração (`faixaDoPremio`) compara com o que foi pago, não com a aposta. Fora do turbo tudo roda 1,25× mais devagar (`RITMO` no JS e `--ritmo` no CSS: mudar os dois). O contador do bônus abre com os giros da compra e soma os extras quando as Chaves caem (`tests/portais-giros-browser.cjs`). Todo giro devolve pelo menos 30% da aposta e a mediana é ~0,6×; o bônus abre 1 em ~540 giros (1 em ~215 com Ante) e começa **sem Portal nenhum**; os que nascem nele ficam até o fim. O ajuste fino do bônus é `CHANCE_REPETIR_BONUS` (0,007 dá ~93,6% e 0,013 dá ~96,3%), o da grade é `CHANCE_REPETIR`, e o do giro é `PESO_SCATTER_BASE`/`_ANTE`. **Mexeu em pagamento, peso ou piso, rode `node scripts/simular-portais.mjs 100 55 10`** (`AJUSTES='{…}'` testa outros números sem mexer no motor): mede a grade e o bônus separados e soma, com margem de ~2 pontos. O bônus que abre sozinho paga ~88× (quase sempre 10 giros; o comprado vem mais vezes com 12 ou mais), então mexer nele muda também o retorno do giro normal. O giro garantido depois de 5 secos ficou só de segurança, porque nenhum giro volta zerado. Arte: ícones do Fantasy Inventory (Kelano Studio) em `public/cassino-local/portais/` (fora do git, porque a licença não deixa reempacotar e o repositório é público; sem eles aparece o nome do símbolo) e o Portal animado em `public/portais/portal.png`, gerado por `scripts/portal-sprite.py`. O cenário (fundo, fundo do bônus, moldura de pedra, lajes, placas, grimório e braseiro) sai de `scripts/portais-cenario.py`; as peças em 9 pedaços entram por `border-image` e `--px` é o tamanho de um pixel da arte (2, 3 ou 4 px conforme o palco). Letras: Jersey 20 e Jacquard 24, em `public/fonts/`. O Vidro deixa `#mesa-21` transparente, por isso a regra do fundo leva `:has(#jogo-portais)`. A compra dos giros grátis pede confirmação por cima da grade.

**Simulador da temporada** (`scripts/simular-temporada.mjs`): joga 30 dias com oito tipos de jogador (dedicado, casual, só cassino, apostador…) usando as funções do servidor, e mostra o dia em que cada coisa libera e de onde vêm as coins. Rode ao mexer em preço, câmbio, bar ou alavanca; diferença de até 2 dias entre rodadas é sorte.

**Contador de coins sem spoiler** (`public/carteira-segura.js`): o servidor soma o prêmio no sorteio, antes da animação, e o saldo novo ainda chega pelas mesas (`atualizarMesas`). Todo caça-níquel usa `prenderCarteira()` no clique, `chegou(premio)` na resposta e `soltar()` no fim. Só o `mostrarCarteira` do `vinte-e-um.js` escreve no `#carteira-21`; jogo novo não escreve direto nele, manda `teletela-carteira`. No servidor, a jogada sai antes do `aoMudarFichas`. Teste: `saldo-spoiler-browser.cjs`.

**Fotos do duelo:** no fim de cada duelo do Urubu aparece `urubu-venceu.webp` (derrubou um pássaro) ou `urubu-perdeu.webp` (`FOTO_DUELO` em `public/comilanca.js`), por 1,5 s. Ficam com as fotos dos amigos em `cassino-local/colheita/memes/`, fora do git; sem o arquivo, o duelo segue sem a foto.

**Paraguaios ao vivo** (`server/jogos/comilanca.js`): cada conta com o jogo aberto tem uma sala (`salas`), visível pra turma até ela fechar em "Sala Aberta" (a escolha vale até o servidor reiniciar). Quem assiste recebe os mesmos eventos do giro (`comilanca:jogada`), sem vídeo. **Carona:** aposta própria no giro do dono da sala, com o mesmo multiplicador. O giro garantido depois de 5 secos devolve uns 325%, então ele só sai quando todo carona também pagou os 5 secos (`carona.secos`); sem isso, entrar só nele dava coin de graça. **Vaquinha:** as cotas ficam guardadas em `vaquinhasAbertas` no `comilanca.json` e voltam se cancelar, expirar (3 min), cair a internet ou o servidor reiniciar. Na tela, tudo isso fica na coluna da esquerda, e a barra "Ao vivo" usa o vão do cabeçalho (`--social` desconta a altura quando não cabe). Testes: `comilanca-social.test.js` e `comilanca-social-browser.cjs`.

**Trem, chave e Urubu dos Paraguaios** (motor em `public/comilanca-motor.js`): há um par de estações por rodada, e o amigo que para numa delas só embarca se tiver o que comer do outro lado. Vale também pra quem chegou sem comer (solto, troca, briga) ou já estava lá quando a pedra caiu: `coletar` tenta `embarcar` quem travou, e `podeAlguem` conta isso (até a 6.2.4 o trem acendia e o giro acabava). A chave solta o Urubu (`executarUrubu`), que varre as pedras cor por cor, acumula a Recompensa e duela com cada amigo que encosta (`DUELO_URUBU`): perdendo, paga a Recompensa; derrubando os 4, abre o Jogo das Moedas (mínimo de 50× a aposta). A 6ª compra, "Fuga do Urubu" (25×), já começa com ele solto. Na tela, o que o trem e o Urubu pegam passa por `guardarEspecial`, pro contador de trevos, bombas e espantalhos não ficar atrás do motor. O trem e os túneis ficam em `.cml-ferrovia`, por cima da grade: a pista é cortada na largura dela, então ele some atrás das vigas da moldura (sai do túnel, atravessa pela viga de baixo com o amigo no vagão e chega no outro túnel). Tudo isso, a gaiola e as reações da torcida é arte própria de `scripts/paraguaios-urubu.py`, em tamanho natural e ampliada por `--px`: nada de brilho neon nem canto arredondado aqui. Na rede as reações continuam emoji; o cliente troca pelo desenho. Retorno medido em dez/2026: giro ~95%, Caça ~84%, Pipoca ~88%, Grade ~85%, Urubu ~91%, Bônus ~91% e Super ~98%. Teste de tela: `tests/comilanca-urubu-browser.cjs` (força o duelo mexendo no `DUELO_URUBU` e escolhe a semente do trem; `CENA=trem` e `CENA=urubu` rodam separados).

**Tela dos Paraguaios** (`public/comilanca.css`, no código ainda "comilanca"/"colheita"): ocupa o palco inteiro como o Portais, com o mesmo esquema de `--px`, `border-image` em 9 pedaços e fundo no `#mesa-21` com `:has(#jogo-comilanca)`. O cenário (dia e noite do bônus), a moldura, os canteiros, as tábuas, o quadro, o moinho e o celeiro saem de `scripts/paraguaios-cenario.py` e vão pro git. `--hud` é a altura fixa do medidor + placar: a conta do lado da grade (`--cml-lado`) depende dela. As 6 compras ficam sempre à vista: o primeiro toque arma e conta o que vem, o segundo (em até 4 s) compra.

**Estrelas que passam do máximo (6.0).** Terra boa, Sítio do avô e Feirante somam depois do teto da loja (até 23 canteiros no campo, fora o conjunto extra, e 9 vagas na barraquinha), e Celeiro de família multiplica a capacidade. `canteirosCampo(e)` conta o que a fazenda tem, não o nível comprado: use ele, e não `nivel(e, 'canteiros')`, pra saber onde o conjunto extra começa.

**Como a Árvore das estrelas funciona (6.0).** Mapa de arrastar e dar zoom com 47 poderes em três galhos (`R.RAMOS`: cassino, império e fazenda) e duas pontes entre eles. Tudo sai da tabela `R.LEGADO`: `camada` dá o preço (1, 2 ou 3 ★; copa 5), `liga` são os vizinhos (vale pros dois lados, basta um aprendido), `raiz` sai do tronco, `x`/`y` é o lugar no `MAPA_ARVORE` e `da` é o que muda. `arvore(e, chave)` soma o `da` de tudo que a pessoa aprendeu; **pra crescer a árvore basta pôr linhas na tabela** e o ícone em `scripts/arte-arvore.py` (→ `public/cassino/arvore/`). As copas pedem `COPA_ESTRELAS` (10) gastas no galho, só dá pra ter uma por galho, não servem de passagem e sempre tiram alguma coisa em troca. `travaLegado` diz por que está fechado e vale também no servidor. Os ids não podem mudar depois de lançados: estão nos saves.
  - **Economia:** teto de `ESTRELAS_TETO` = 8 por temporada (1 base, 2 dos lados, Marco 5, 30 conquistas (`CONQUISTAS_META_ESTRELA`, de 60), Vila e 2 do faturamento: 1e12 e 1e15); a árvore custa `ARVORE_TOTAL` = 82, umas 10 temporadas fazendo tudo. O combinado com o dono é nunca menos de 6: `tests/arvore.test.js` confere. Nenhum poder pode dar estrela.
  - **Replantar** (`e.replantar`) só vale na virada: `fimTemporada` devolve tudo e zera a árvore; as culturas ficam em `sementesReplante` até a pessoa aprender o Banco de sementes de novo.
  - **Saves antigos:** `acertarArvore` (ao carregar, uma vez, marca `arvore2`) devolve as estrelas gastas na lista da 5.x.
  - Os efeitos do cassino chegam ao clicker por `ctxClicker` (`arvoreFps`, `arvoreAndar`, `arvoreClique`, `arvoreEventos`, `arvoreOffline`, `baleiaDura`, `bonusFazenda`). Na tela, a posição do mapa fica em `mapaArv` (`cassino.js`), porque a loja se redesenha a cada compra.

**Ranking, medalhas e coroa** (`server/jogos/placar-store.js`, tela em `vinte-e-um.js` e `public/medalhas.js`): a temporada 1 usa a conta antiga (`calcularPontos`: lucro + 5% do apostado + renda) e não muda. Da 2 em diante, `pontuar` dá até 1.000 pontos por parte (renda, ganhos só das rodadas com lucro, maior sorte), cada uma `1000 × √(valor ÷ melhor da lista)`; os pontos de todos mudam quando o primeiro sobe. A Semana usa a mesma conta. 21 entre amigos, apostas da call e palpites do xadrez (`SEM_RANKING`) não entram em ganhos nem em sorte, porque dá pra combinar quem ganha; poker e xadrez contam (decisão do dono). Sorte é `pago ÷ apostado` em centésimos, com aposta de `SORTE_MIN` (100) pra cima; giro de presente e o xadrez contra o bot (o Chefão paga 1 milhão de vezes a entrada) ficam fora dela. `premiar(numero)` roda ao ligar e em `aoVirarTemporada`: congela em `placar.json` (`premios`) o pódio de cada temporada que acabou e, só na 1, quem participou. Não apague `premios`: é dali que saem as medalhas pra sempre. A coroa (`campeao` em `publicUser`, membros e mensagens) é do 1º da temporada passada. `medalhasOcultas: '1'` no perfil (Configurações → Perfil) esconde medalhas e coroa pra todo mundo; o pódio no Ranking continua. Na tela, 1º é "Colhedor" e a de participação é "Primordial". Arte de GTORAVERSE em `public/medalhas/`. Teste de tela: `tests/medalhas-browser.cjs` (imita a 6.0 entrando com a temporada 1 rolando).

**Leitura** (`setupLeitura` em `app.js`, Configurações → Aparência): `chatTexto` vira a variável CSS `--chat-escala` (texto novo de chat usa `calc(… * var(--chat-escala, 1))`) e `appZoom` usa `webFrame.setZoomFactor` pelo preload, com Ctrl +/−/0 e a altura dos botões da janela junto (`mainWindowOverlay`). No navegador só aparece o texto. Teste: `tests/leitura-browser.cjs`. **Sons padrão da call** vêm ligados desde a 6.0 (`standardCallSounds !== false`).

**Rodadas interrompidas:** toda mesa que guarda coins fora da carteira tem `encerrarRodadas()`, que devolve o que está em jogo. O `server.js` chama em dois momentos: `antesDeVirar` (senão coins da temporada velha voltavam depois do zeramento; aí também entram `apostas.encerrarTodas` e `comilanca.encerrarVaquinhas`) e `stopServer`. Jogo novo com coins precisa da função e entrar na lista `devolverRodadas`. Testes: `tests/rodadas-interrompidas.test.js`.

**Calendário da temporada:** vira todo dia 1 às 03h de Brasília (`fimDaTemporada` em `server/jogos/cassino.js`). A que começa no meio do mês pula o dia 1 que estiver a menos de `R.MIN_DIAS_TEMPORADA` (20) dias. `R.DIAS_TEMPORADA` (30) sobrou só como referência de duração na tela sem servidor e no simulador.

**Estações e decorações da fazenda** (`scripts/arte-estacoes.py`): cada estação tem chão, pinheiros, terra e enfeites do campo próprios, e no inverno as construções ganham neve (`nevar()` em `cassino.js` troca o arquivo pelo `-neve` do mesmo nome; peça nova entra em `COM_NEVE` e no script). Não voltar pro filtro de cor: `hue-rotate` deixava a terra rosa. Sol, folhas e neve ficam na cena, não na `.cassino-fazenda`, que às vezes é menor que a tela e mostrava o recorte. As decorações usam o tamanho original (`px` = pixels do arquivo); fogueira e chafariz são 4 quadros lado a lado (`.faz-anim`). Parte sai em `public/cassino-local/fazenda/estacoes/`, fora do git: num clone sem essa pasta, rodar o script com a arte local no lugar. Teste: `tests/fazenda-estacoes-browser.cjs`.

**Menu do lado da fazenda** (`public/cassino-fazenda-painel.js` + `.css`, teste `tests/fazenda-menu-browser.cjs`): opcional, começa fechado e a escolha fica em `localStorage` (`teletela-fazenda-menu`). `ajustarLadoFaz()` em `cassino.js` liga a classe `faz-com-menu` em `#jogo-cassino`; visitando ou no Editar ele some sozinho. Não tem regra própria: só lê o estado e usa os mesmos `data-*` da cena. Com ele aberto, o Marco e os patrocínios saem de `.faz-hud-tl` e vão pra `.fz-marco`, e o estoque de `.faz-hud-bl` some. Os cartões saem de `python3 scripts/arte-painel-fazenda.py`.

**Aba Amigos:** a lista (`amigos()` em `server/jogos/cassino.js`) só traz quem jogou nesta temporada (`R.jogouNaTemporada`) ou nos últimos 30 dias (`j.jogouEm`, guardado fora do estado porque a virada recria todas as contas).

**Central de Conquistas** (aba Conquistas do cassino, do neves; `desenharConquistas` em `public/cassino.js`): abas Fazenda, Império, Cassino e Comparar amigos (ranking, você e um amigo, a turma toda). A ação `conquistasServidor` devolve, de quem aparece na lista de amigos e da própria conta, os ids feitos com a data e, por conquista, quem fez em ordem (`raridade[lado:id].quem`). Conta como feita a que bateu a meta, mesmo sem resgatar. A data da fazenda é `e.conqEm[id]` (`R.anotarConquistas`, na hora em que bateu a meta) e a do cassino é o próprio `clicker.conq[id]`. Data 0 ou `true` = feita antes da 6.2.4: vai pro começo da fila, sem medalha. A ação antiga `conquistas` só existe pros apps até a 6.2.3. Teste: `conquistas-amigos-browser.cjs`.

**Popup da temporada** (`public/temporada-popup.js`, `#modal-temporada`): o servidor manda o evento `temporada` (número, início e fim) a quem entra e a todos na virada ou no recomeço. O app abre o popup uma vez (`prefs.seenTemporada`) se o número e a data baterem com `TEMPORADA`, e espera a pessoa fechar a janela que estiver aberta. Tem visual próprio (`public/temporada.css`), separado do popup de novidades: cena em pixel com letreiro e seis quadros com os desenhos `.nov-arte` do `novidades.css`. A abertura (classe `abrindo`) só passa com o app em foco; virou com ele atrás de um jogo, o popup já fica pronto e a cena passa quando a pessoa voltar. O conteúdo vai pronto no app: **pra próxima temporada, numa versão lançada antes da virada**: (1) número e data em `TEMPORADA`; (2) `data-temporada`, textos, `src`/`alt` do letreiro e peças de `.tmp-coisas` em `#modal-temporada`; (3) cores em `CORES` e `python3 scripts/letreiro-temporada.py <número>`; (4) um bloco `[data-temporada="N"]` no fim do `temporada.css`, no lugar do anterior, com moldura, papel, cores, botão, moldurinha dos quadros e cena. A estrutura de cima do CSS não muda. No popup de novidades só a versão atual fica aberta; as outras vão pra dentro de `.nov-antigas`. Teste: `temporada-popup-browser.cjs`.

**Ministro e Mestres:** com o Ministro, `cfg.receitas` é a escolha dele e `cfg.dono` guarda as que a pessoa marcou. O Mestre tenta a escolha do Ministro e, se ela não dá (meta cheia, falta ingrediente), usa as do dono; no fim do contrato elas voltam (`devolverReceitasMestres`). O moinho faz ração antes de tudo quando há menos de `RACAO_HORAS` (4 h) de comida, e o Ministro nunca vende abaixo disso. Sem isso, no Marco 3, as fábricas paravam e os bichos passavam fome. Com o milho no fim, ele também reserva canteiros pra ração (até metade da roça), não vende esse milho e não deixa broa e pizza gastarem: do Marco 5 em diante era o milho que acabava de madrugada.

**Despenseiro** (melhoria `despenseiro`, Marco 3, 8.000 coins; **fora do jogo por enquanto** desde 31/12/2026, a pedido do dono: `LIGADO.despenseiro = false` em `cassino-regras.js` tira da Loja, do celeiro e da venda, e `tirarDespenseiro` devolve os 8.000 de quem tinha quando o servidor liga; pra voltar, ligar a chave e pôr o nome no `libera` do Marco 3): a pessoa põe um limite por item (`e.limitesDespensa`, ação `limiteDespensa`, valores de `LIMITES_DESPENSA`) na aba Despensa do celeiro, e o que passar é vendido pela feira (`VENDA_DIRETA`). Ele segura o que a Carga e o Banquete pedem e a ração dos bichos (`seguraDespensa`). O dinheiro fica em `e.caixaDespensa`, fora do cofre, porque no cofre tomaria o lugar da renda das máquinas e fecharia o bar; `coletar` leva os dois. Teste: `despenseiro-browser.cjs`.

**Conquistas da fazenda** (`R.CONQUISTAS`, 60 em 6 tipos de `CONQ_FAZ_CATS`): `prog(e)` nunca pode voltar pra trás, senão a conquista some antes de a pessoa pegar. Por isso a Semana Completa usa `e.stats.checkin` (a maior sequência) e não só `e.checkin.seq`, que volta pro 1 no dia 8.

**Cassino clicker** (temporada 2, regras em `public/cassino-clicker.js`, sem importar nada das regras do cassino; tela em `public/cassino-clicker-ui.js` + `cassino-clicker.css`, ícones 16×16 em `cassino-clicker-arte.js`): as máquinas faturam **F$** (fichas do cassino, moeda própria e sem limite, `e.clicker`, `v: 3`; versões anteriores, nunca lançadas, são trocadas). São 4 andares com 3 jogos cada (`CK.ANDARES`, `CK.MAQ`), e cada jogo só existe no andar dele: **Boteco** no térreo (dominó, truco, sinuca), **Cassino de bairro** (caça-níquel, 21, roleta), **Grande Salão** (dados, cavalos, poker) e **Sala VIP** (bacará, roleta VIP, poker VIP). Cada tipo rende ~7× o anterior; o preço sobe de 6 a 30× por tipo e foi acertado pelo ritmo da temporada com a fazenda junto (`RESUMO=1 node scripts/simular-temporada.mjs 8h,2h,irregular,15min`: abrem os 12 jogos perto dos dias 14, 15, 26 e 23, com 3 a 4 dias no máximo sem nada novo pra quem entra todo dia); `TESTE='{…}'` nesse simulador experimenta outros preços, Marcos e ideias sem mexer no jogo; o preço sobe ×1,15 por unidade, sem limite. Os andares são comprados em F$ em ordem (cada um custa o mesmo que o 1º jogo que libera). O térreo é o salão de sempre (`e.maquinas` = as mesas à vista) e cada andar de cima tem `e.andaresMaq[id]`, `e.andaresLayout[id]` e `e.decoracao.andares[id]`, usando as regras do salão por uma "vista" (`R.vistaAndar`). **Toda compra aparece:** em certas quantidades (`MAQ[id].pecas`) chega uma mesa nova, e em 25/50/100/200 todas trocam de material (`CK.materialDe`: bronze, prata, ouro, diamante). `R.porMesas` põe as mesas sozinho. Cada andar tem uma **planta** em fileiras (`planta` em `cassino-regras.js`): enquanto a pessoa não mexe nas mesas, ela se refaz a cada mesa nova e a cada ampliação da sala (`naPlanta` compara o layout com ela); quem arrumou à mão não tem nada tirado do lugar, e o Organizar do editor volta pra planta. A quantidade de mesas não muda o F$, só a média do bônus de lugar; a que não couber (`R.semLugar`) entra quando abrir espaço; `R.garantirAndares` corta o que passar do comprado. **Lugar no salão:** cada jogo tem uma regra em `R.REGRAS_LUGAR` (truco perto do balcão, sinuca com espaço pro taco, caça-níqueis em fila…) que rende até +30%; `R.bonusLugar(e)` entra no F$ por `ctx.lugar`, e em Editar salão a tela mostra o ganho ou a perda enquanto arrasta (`previaLugar`, a mesma conta com o layout de prévia). **O boteco se reforma** com a soma dos jogos do térreo (`CK.REFORMA`: goteira, luz, reboco…), só visual. O caça-níquel torto do canto funciona no tapa (vale um clique da alavanca) e fica novo no fim da reforma, junto com a alavanca do painel (`CK.maquinaTorta`). Todo andar tem bar (`bar-a1/a2/vip.png`), mas o de cima é só visual: tem barman e cliente servido, sem render nem mostrar coins. No boteco as mesas são sempre de madeira e o material aparece só no metal. As mesas do Grande Salão e da Sala VIP, os tapetes, a parede e os enfeites dos andares são de `scripts/arte-andares.py` (`public/cassino/andares/`), também com um desenho por material; `pasta` em `R.PECAS` diz de onde vem a imagem. As pessoas são o corpo base da Franuka vestido por `scripts/arte-gente.py` (`public/cassino/gente/`: 16 fregueses, 4 da equipe e os 5 clientes especiais). Piso ou parede nova precisa de amostra na Loja (`tests/cassino.test.js` confere). A produção dobra a cada marco de quantidade (25/50/100/…) e com cada uma das 6 melhorias de cada máquina (nos jogos do boteco e do 1º andar, as três últimas ainda dão +3%, +5% e +8% na casa inteira, `CK.CASA_TIER`, pra mesa antiga não virar troco); com todas as comuns acima de um marco, tudo rende ×1,5; cada conquista dá de +1% a +8%, a mais difícil mais (`CONQUISTAS[id].bonus`), e há quatro só por aparecer em dias diferentes; **velha guarda** (`guarda1..3`): cada mesa do boteco dá +0,1% na casa inteira; **fila na porta** (`CK.chegar`, `c.fila`): cada hora fora vira 15 min de ×2 na volta, até 6 h, mesmo sem supervisor; a Segurança e o Crupiê (×1,5 em grupos de máquinas), a fama (+25% por nível) e o **cardápio do bar** (+5% por item diferente vendendo) mexem no F$ (`R.ctxClicker`). **Alavanca sem limite de cliques** (só o teto de 12/s contra autoclicker, em lotes de até 3 s): cada clique é um giro dos rolos, sorteado pela semente e pelo número do giro (`CK.giro(c, k)`, `c.stats.giros`), então o app mostra os mesmos símbolos que o servidor conta. **7-7-7** (8%, melhorias sobem a chance) dobra o clique (×3 com o Sete de ouro). **As máquinas não dão coins:** `taxaBase(e)` = 0 com clicker. Coins saem pelo bar e pelo **câmbio** (`op: 'cambio'`): o n-ésimo pacote do dia custa `1.000 × 1,8^n` F$ (era 2,5 até o buff de 19/12) e dá `100 × (n + 1)` coins (+1% por nível de fama), voltando ao começo todo dia; entra na carteira como ganho da temporada. O bar continua sentindo o tamanho do cassino pelo `movimentoCassino(e)` = `2 × log10(1 + F$/s)³` no lugar da renda das máquinas em `consumoBar`. Calibrado em `scripts/simular-clicker.mjs` (22/12, 30 dias): a Sala VIP abre perto do dia 14 pro ativo, do 18 pro casual e do 30 pra quem abre 1× por dia; o Poker VIP só no fim da temporada, pro ativo; câmbio de ~1,5–10 mil coins no 1º dia a ~50–75 mil/dia no fim. Sem **gerente** a máquina para 2 h depois da última visita (gerente = 1.000× o custo da máquina). **Eventos** (janela de 60 s com a semente): são clientes andando pelo salão, e clicar neles resolve: ver **Clientes especiais** abaixo. Ação `clicker` com `op`: `comprar` (`id`, `qtd` 1/10/100/`'max'`), `andar`, `melhoria`, `gerente`, `cliques` (`n`, 1–100), `evento` e `cambio`; só o câmbio mexe na carteira. Estrelas: o lado do cassino pede o prédio inteiro e 1 de cada máquina; o faturamento total dá ★ extras em 1e9/1e12/1e15/1e18. **Chave:** `R.usarClicker(false)` volta ao cassino antigo em coins (o `tests/cassino.test.js` roda assim; o clicker tem `tests/cassino-clicker.test.js`). **Cardápio do bar** (temporada 2): o bar só vende o que está em `e.cardapio` (começa com trigo e milho), até `vagasCardapio` (melhoria `cardapio`: 3/5/8/12/16/20), sem reserva escondida nem troca automática da fruta pelo prato (`reservaCeleiro` e `upgradeBarDe` não valem mais no bar): colheita sai `consumoBar` por hora, prato `porHoraCozinha`, até zerar. `R.linhasCardapio(e)` dá por item estoque, por hora, preço, rende por hora e acaba em; ação `cardapio` (`lista`). A trava "Guardar" (`barTravados`) continua só pro Ministro. **Tela do clicker** (fase 2): no painel da direita (`.ck-painel`, em cima do cofre) ficam o placar de F$ (o contador anda sozinho entre as respostas), a máquina da alavanca (arte de `scripts/arte-alavanca.py` em `public/cassino/alavanca/`, mostrada em 2×: as medidas do CSS são as da arte × 2) e as compras (×1/×10/×100/Máx, o próximo andar e atalhos pras melhorias e o câmbio). Placar e alavanca ficam parados e só a lista rola quando a janela tem mais de 860 px de altura; abaixo disso a coluna inteira rola. Os cliques vão juntos a cada 1 s (`op: 'cliques'`; no fim do azarão o app manda antes, e o servidor paga o ×77 na parte do lote que caiu dentro dele, `c.ultAzarao`); antes de comprar o app espera eles chegarem. Cada clique calcula o giro `c.stats.giros + enviados + pendentes`, então os rolos e o 7-7-7 que aparecem são os que o servidor conta. Em cima do salão (`.ck-camada`, com `isolation` na cena pra Loja passar por cima): o elevador (`irAndar` em `cassino.js`; `salaVista()` devolve o térreo ou `R.vistaAndar` e tudo do editor, `mover`, `girar` e decoração passa o `andar`), a placa do andar, os clientes especiais (`atualizarEspeciais` em `cassino.js`) e o F$ saindo das máquinas. Em Editar salão aparece o painel Arrumação, com o bônus de lugar de cada jogo (dá pra arrastar e minimizar, e ele lembra em `teletela-arrumacao`; o elevador também recolhe). **Armadilha:** o redesenho troca o botão clicado antes de o clique chegar em `cassino.js`, então `b.closest('.ck-camada')` não acha nada e a ação roda duas vezes; use `ev.composedPath()`. A Loja do cassino com clicker desenha linhas (`linhaLoja`; `cartaoLoja` vira linha com `lojaEmLinhas`) e agrupa as abas pela moeda: F$ (Jogos com o supervisor de cada uma, Melhorias, Prédio), Câmbio, coins (Salão e bar, Equipe, Decoração do andar na tela) e Estrelas. O Gerente da equipe dá +10% de F$ também (`ctx.cast`, `CK.GERENTE_GERAL`). O botão do bar ("Cardápio", no salão e nos cartões da loja) abre o cardápio no lugar da antiga ajuda: estoque, conta e quando acaba de cada item, subir/tirar e pôr. Música: `cassino/sons/jazz.ogg` toca no cassino e a da fazenda na roça, com o mesmo botão e volume (`sincronizarMusicaFazenda`); moedas CC0 em `cassino/sons/moedas-*.ogg` (créditos em `LICENCA-cassino.txt`); alavanca, rolos e 7-7-7 são notas feitas na hora. No servidor de teste, Máximo também compra as melhorias do clicker e põe as mesas nos andares (`R.porMesas`), e o botão `+Cliente` (`injetarTeste` `tipo: 'evento'`) dispara os 5 clientes especiais na tela via `c.eventoTeste`. Cada andar nasce com tema próprio (`R.DECOR_ANDAR`) usando os novos chãos/paredes em `R.CHAOS`/`R.PAREDES` (todos editáveis em Decoração). A Loja do clicker inclui a aba **Conquistas** (`conquistasF`, `CK.CONQ_CATS`) com estrelas de faturamento e progresso por categoria; no salão, clientes no balcão do bar exibem balão com o item do cardápio e `+coins` ao serem servidos. **Armadilha do app sem foco:** quem pausa as animações CSS é `html.pause-in-background` com `.app-unfocused`/`.app-hidden` (até 12/2026 a gente culpava o modo leve, que não pausa nada). Com o app na 2ª tela, um `@keyframes` que começa em `opacity: 0` (`.ck-chamado`, `.ck-ev-banner`, `.portais-cel.caindo`, balões do bar) parava invisível. Os curtos levam `animation-play-state: running !important` nesse seletor; os que giram sem parar continuam pausando. **Portais (2º caça-níquel, inspirado em Fire Portals):** motor puro em `public/portais-motor.js` (grade 7×7 Cluster Pays 5+ ortogonais, Tumble, Portal Wild nasce `×1` em cluster sem Portal, sobe `+1×` até `2.500×` e salta ao vencer, fusão de 2+ Portais no mesmo cluster multiplicando os multiplicadores, 3–7 Chaves (scatter) abrem 10–18 giros grátis com Portais persistentes herdados do giro base, Aposta Ante `1,25×` e Comprar Bônus `75×`, teto `2.500×`), servidor em `server/jogos/portais.js` (evento `portais`, pity 5 secos na mesma aposta, conta fama em `caca` e placar em `portais`, desligável com `TELINHA_PORTAIS=0`), tela em `public/portais.js` (`ASSETS_SIMBOLO` pronto pra plugar PNGs personalizados) + `public/portais.css` + `#jogo-portais` e testes em `tests/portais.test.js`. O modal do Cardápio do bar (`.cassino-ajuda-caixa:has(.cardapio-cols)`) abre largo em 2 colunas com rolagem independente (`No cardápio` | `Pôr no cardápio`) pra comportar até 20 itens sem esconder a lista de adição; no salão, a barra do balcão mostra só taxa `/h`, contagem `vendendo/total` e botão `Cardápio`, com popover de ícones no hover. As apostas de Paraguaios e Portais vão de `5` a `5.000` coins (`[5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]`). **Xadrez (mesa da call + Desafio do Chefão):** motor puro de regras oficiais em `public/xadrez-regras.js` (roque com validação de casas atacadas, *en passant* com pino horizontal, promoção Q/R/B/N, xeque, mate, afogamento, material insuficiente, repetição tripla, 50 lances, FEN e notação SAN em pt-BR), bot em `server/jogos/xadrez-bot.js` (detecta automaticamente o binário `stockfish` do sistema ou `STOCKFISH_PATH` via UCI em `Skill Level 20` / 3300+ Elo — na VM Ubuntu basta `sudo apt install stockfish`; sem ele o bolão fecha e o treino usa um motor em JS puro com Iterative Deepening + Alpha-Beta + Quiescence + MVV-LVA + PST), servidor em `server/jogos/xadrez.js` (evento `jogar-xadrez`, broadcasts `mesa-xadrez` e `xadrez-bot`; PvP na call com aposta `[0..5000]` e relógios `sem`/`1+0`/`3+2`/`5+0`/`10+0`, pote 2× ou devolução no empate; Desafio do Chefão privado por conta, funciona dentro ou fora da call, treino grátis ou valendo bolão de `100 milhões` de coins com entrada `100` e relógio `3+0`, prêmio único por conta persistido em `xadrez.json`), interface em `public/xadrez.js` + `public/xadrez.css` + `#jogo-xadrez` (arrastar e soltar + clique, 3 temas de tabuleiro, 2 conjuntos de peças SVG do Lichess em `public/xadrez/chessnut/` Apache 2.0 e `public/xadrez/pecas/` CC0 1.0, créditos em `public/xadrez/LICENCA-xadrez.txt`), e testes em `tests/xadrez-regras.test.js` + `tests/xadrez.test.js`. No Vidro, a moldura do cassino e da fazenda (palco, abas, cartões, painel das fichas, elevador, zoom e Loja) vira vidro no fim do `vidro.css`. A câmera da fazenda abre em 100% (a fazenda inteira) e afasta até 50% (`ZOOM_FAZ_LONGE`); abaixo de 100% a cena ganha `.afastada`, e a sobra em cima vira mata (`.cassino-fazenda-mata`). O zoom e a posição ficam em `teletela-fazenda-camera` no aparelho, e trocar de aba não mexe neles. Teste: `tests/fazenda-camera-browser.cjs`.

**Clientes especiais** (`EVENTOS` em `public/cassino-clicker.js`, sorteio com semente a cada 60 s): cada andar traz gente nova. Boteco: Freguês do fiado e Azarão. Com o 1º andar: Trapaceiro e Fiscal. Com o 2º (Grande Salão): a Baleia, rara (~8% dos eventos). Cada um é uma jogada diferente e todos valem parecido, medido em minutos de renda: **Freguês** (seguro, 6 min), **Trapaceiro** (reflexo, 10 min caindo até 4 enquanto foge, `minutosTrapaceiro`), **Fiscal** (aposta, 50% de +14 min ou −2; 85% com Cappuccino, Vinho ou Tábua), **Azarão** (ativo, alavanca ×7/×49/×77 por 13 s conforme os andares) e **Baleia** (tudo ×4 por 77 s, ×6 com prato). **Cota por personagem** (`cota`, `c.eventosDia.resta[tipo]`, `eventosInteiros(c, agora, tipo)`): 5/3/2/4/2 prêmios inteiros por dia, guardados por até 3 dias; depois o efeito dura o mesmo tempo com 1/10 da força (`EVENTO_MENOR`). Até a 6.2.1 era um estoque só de 15 e o corte era no tempo: compensava ignorar todo mundo e guardar pro Azarão e pra Baleia, e o Azarão fora do estoque durava 1,3 s. O teto pelo F$ guardado também saiu, porque quem gasta tudo em mesa ganhava menos de 1 min. A Baleia fica em `c.buff` e o Azarão em `c.buffMao` (valem juntos; use `buffDe`), e um igual em cima do outro soma na proporção. `ofertaEvento` escreve o que cada um dá, no balão e no painel. Mudou peso ou prêmio? Compare com `scripts/simular-clicker.mjs`. Tela: `tests/clientes-especiais-browser.cjs`.


**Recomeços de 27/12/2026 e 02/01/2027.** A primeira semana da 6.0 virou teste. `RECOMECOS` (`server/jogos/cassino.js`) marca as horas em que a temporada 2 volta do zero, uma pra testar a 6.1 desde o começo (03h de Brasília) e outra pra valer (às 12h de 02/01; o id segue `2027-01-01`. Servidor com código de antes desse adiamento zera assim que ligar, porque a hora antiga já passou): carteiras em 5.000, cassino, fazenda, Vila, mural, ranking da temporada e da semana. As estrelas de cada um, na mão ou na árvore, voltam pra mão, com mais uma na primeira vez; pódios e medalhas da temporada 1 não mudam. O presente dos Portais e dos Paraguaios só renova nessa hora (`renovarPresente`), senão quem usasse antes perderia os coins. Até lá o relógio da tela conta até o recomeço. O `id` do último fica em `recomeco` no `cassino.json`, então religar não repete; servidor desligado na hora faz ao ligar. Teste: `tests/recomeco.test.js`.

**Virada da temporada 1 → 2 (6.0).** A temporada vira às 03h, o mesmo minuto em que a agenda começa o deploy, então o servidor antigo ou o novo pode fechá-la. Ao carregar, estado sem `fazenda5` veio da 5.5: na temporada 1 guarda `estrelasGarantidas` pelas regras antigas (`R.estrelasAte55`); na 2 passa por `R.entrarNa60`, que põe o cassino de F$ e devolve em coins as máquinas compradas no intervalo. Teste: `tests/virada-6-0.test.js`. Mudou o que conta pras estrelas ou o formato do estado numa troca de temporada? Ensaie com uma cópia do backup.

**Tutorial e Caderninho.** `public/cassino-tutorial.js` + `cassino-tutorial.css` (criado por `criarTutorial` em `cassino.js`), um só pro cassino e pra fazenda. O Doorman (`gente/doorman.png`, só o rosto) conduz e a pessoa joga de verdade: holofote e mão em cima do alvo, e o passo só anda quando a regra confirma. `PASSOS` é o de conta nova, `VOLTA` o de temporada nova, `DICAS` aparecem na hora certa (uma vez cada, 40 s entre elas) e ficam todas no botão "?", em três colunas com a mesma quantidade (dica nova: completar as outras duas). No estado, `e.tutorial = { visto, premio, adubo, semDicas, dicas }`; a ação `tutorial` paga `TUTORIAL` (F$, coins e vales) uma vez por temporada, também pra quem pula. Conta de antes dele é marcada como vista em `garantirFazenda`: um reset que deva mostrar o tutorial pra todos precisa zerar `e.tutorial` com `novoTutorial()`. Teste de tela em conta nova precisa pular (`.tut [data-tut="pular"]`). Teste: `tests/cassino-tutorial-browser.cjs` (`PARTE=grande|nota|claro`).

**Fim de jogo.** Fama sem limite: depois das 5 estrelas, cada vez que o total apostado num jogo dobra, a casa toda ganha `LENDA_BONUS` (3%), por `ctx.lenda` em `multGeral`. Bônus do dia: com a 1ª mesa de Poker VIP, a ação `bonusDia` troca 1 h de produção em F$ por um bônus guardado (`BONUS_DIA`, aposta 1.000, um por dia, não acumula), aberto nos Portais ou nos Paraguaios pelo objeto `bonusDia` que o `server.js` passa pros dois. O presente da versão sai antes dele, e o do dia não conta pro ranking nem pra fama. Teste: `tests/bonus-dia-browser.cjs`.

**Fama das mesas, mesa cheia e missão do dia (6.0).** Quando as apostas fecham, as mesas chamam `aoApostar(chave, tipo, quanto, { pessoas, mesmaMao })`, que é o `fama()` de `server/jogos/cassino.js`. Nas mesas de `mesa-de-casas.js` o `quanto` é só o que corre risco: cada regra devolve `desfechos(mesa)` (todos os resultados possíveis com a chance) e `arriscado()` faz a perda média, na escala em que uma aposta meio a meio conta inteira. `pessoas` conta contas diferentes na rodada; com `MESA_CHEIA.pessoas` (3) ou mais, a fama soma 1,5×. `R.missaoDoDia(dia)` sai da lista `MISSOES` pelo número do dia, então é igual pra todo mundo e não precisa ser gravada; o progresso fica em `e.missao = { dia, feito, premio }`. Conta rodada e não valor, e o prêmio é `R.MISSAO.minutos` (60) de F$/s, calculado na hora em que termina, com teto de `MISSAO.teto` (10%) de tudo que a casa já faturou e piso de 300 F$. Sem o teto, uma conta nova ganhava no dia 1 várias vezes o que faria no dia todo; o `scripts/simular-temporada.mjs` não via porque fazia a missão no primeiro minuto, com a casa parada (hoje faz no fim da sessão). Dobrar e dividir no 21 vêm com `mesmaMao` e não contam como outra mão. O salão pergunta por `missao-do-dia` (não cria cassino pra quem nunca abriu) e o avanço chega por `cassino-missao`.

**Fama e preços da fazenda (6.0).** Na roleta a fama soma `apostaArriscada` (`server/jogos/roleta.js`: perda média nos 37 números, com a aposta simples valendo inteira), pra apostas que se cobrem não subirem fama de graça. O morador da vila compra oferta parada há 6 h na barraquinha até 1,2× o valor do item (`BARRACA.npcApos` e `npcMaxMult`); vender pra amigo dá 1 vale e pontos da Vila uma vez por dia com cada um (`recompensaSocialBarraca`), e item de fábrica com maestria vai com selo artesanal, que vale até +50% pra quem compra (`e.artesanais`). Os Marcos (`MARCOS_FAZENDA`) pedem selos (6, 12 e 24, `selosDe`) além das obras: cada dia de presença (`c.stats.dias`) vale 2 e cada missão do dia cumprida (`e.stats.missoes`) vale 1. Só com quantidade, quem joga o dia todo fechava em 5 dias e quem joga pouco não chegava; só com dias, a lista ficava pronta e sobrava esperar. Com a missão todo dia o Marco 5 sai no dia 8, só aparecendo no dia 12; o já alcançado não volta (`e.marcoMax`); `scripts/simular-progressao-marcos.mjs` mede só eles e o Ministro vende o excedente pelo preço da feira (`VENDA_DIRETA`). O Banco de sementes guarda as culturas do reset em `e.sementesGuardadas`, e `liberarGuardadas` devolve cada uma sem custo quando a fazenda chega no Marco dela.

**Obra da Vila no caminho dos Marcos (6.2.2).** A Vila abre no Marco 2 (`VILA_MARCO`), o Marco 4 pede a 1ª obra e o Marco 5 a 3ª (`reqObra`, lendo `e.vilaNivel`, que o servidor copia pra cada conta). A meta de cada obra (`COOPERATIVA_ESTAGIOS`, `metaBase`) é multiplicada por quem apareceu em 7 dias **e já está no Marco 2** (`ativosVila`): contando toda conta vista, o recomeço pedia ponto de 10 pessoas com 4 jogando, e a 1ª obra saía depois de a fazenda acabar. Ninguém fica preso: cada obra tem um `prazo` em dias de temporada (6, 10, 14, 21 e 28) e sai sozinha nele (`nivelVilaPrazo`, conferido em `garantirVila` e no relógio do servidor), sem dar ponto pra ninguém. Com cada um fazendo ~45 pontos por dia elas saem perto dos dias 4, 8, 12, 18 e 25; com 70, nos dias 4, 6, 8, 12 e 17. O Marco 5 de quem joga 2 a 8 h por dia vai do dia 8 a 10 pro 10 a 12. Testes: `Vila: a meta conta só quem já pode ajudar` em `tests/cassino.test.js` e `tests/vila-browser.cjs`.

**Fila na porta, doação e som.** A fila (`FILA` e `chegar` em `cassino-clicker.js`) só junta a partir de 4 h fora. "Fora" conta de `e.presente`, que anda quando a pessoa abre o cassino ou joga em qualquer mesa (`fama()`); o app atualizando sozinho com o cassino fechado manda `ver` com `fundo: true`, que conta o dia mas não começa a fila. `e.visto` continua valendo pro fazendeiro e pro expediente. A doação pra obra da Vila vale a raiz do valor em coins (`pontosDoacao`: 2 rações dão 1 ponto, 2 sucos 8), com o mesmo limite de `VILA_DOACAO_DIA` por dia. O volume dos efeitos do cassino e da fazenda fica no aparelho (`telinha.cassino.efeitosVol`), separado do da música. Testes de tela: `tests/fazenda-lote-som-browser.cjs`.

**Salão em grade.** `e.layout` guarda a posição (em células de 8 px da arte) e o giro opcional de cada peça: `{ caca: [[x, y] | [x, y, giro], …], roleta, vinte, poker, bar, vaso, dados, banquinho, cadeira, grade, luz }` (saves antigos `[x, y]` valem como giro `0`). Tamanhos e giros possíveis em `R.PECAS` (`giros` com `w`, `h`, `px`, arte ou `espelhar`, `frente`/`atras`; `R.pecaNoGiro`/`R.podeGirar`): só peças com arte real de outra direção (recortadas por `scripts/girar-pecas-cassino.py` em `public/cassino-local/`) ou espelho horizontal válido (`scaleX(-1)`) giram — `caca` (4), `cadeira` (4), `vinte` (3, `12×7` ↔ `6×11`), `roleta` (2, `15×7` ↔ `14×8`), `bar` (2, espelhado) e `vaso` (2, espelhado); `poker`, `grade` (a vertical do pacote é só uma barrinha), `banquinho`, `luz` e `dados` ficam sem rotação. A sala vem de `R.sala(e)` e cresce com "Ampliar o salão" (56×34 até 96×56, só pra baixo e pra direita, então nada sai dela), com 2 linhas de parede no topo e a porta no meio de baixo (nada pode ficar nela). `garantirLayout()` roda em `avancar()`, ao comprar e ao melhorar: dá lugar ao que não tem (estado antigo, máquina nova) procurando de cima pra baixo com 2, 1 e 0 células de folga. Se a peça nova não couber no arranjo atual (salão pequeno com mesas grandes), a sala inteira é reorganizada com as peças maiores primeiro; o teste confere todas as combinações de máquinas em todos os tamanhos. **Salão** (5.1.5): 6/10/14/18/21/26 lugares por 800/1.800/7.000/10.000/15.000, e o caça-níquel vai até 12 pra o salão cheio (5.2.6: 25 → 26 lugares e 11 → 12) ter o que pôr (11 + 8 + 4 + 2 = 25). Saves de antes (6/10/14/19/24) passam pelo `migrarSalao()` ao carregar o `cassino.json`: os níveis 3 e 4 sobem um (19 → 21, 24 → 25) e o estado ganha `salao2: true`. `mover` (que preserva o giro) e `girar` (que passa pro próximo giro) só aceitam onde `R.cabe()` (dentro da sala, fora da porta, sem sobrepor, usando as dimensões do giro). No app a cena é desenhada numa escala `--k` (até 4×) que cabe no espaço sem rolar; peças e pessoas ficam na mesma camada com `z-index` = linha do pé, então quem está atrás de uma mesa some atrás dela. As pessoas andam por busca em largura na grade (8 direções, sem cortar quina) e nunca pisam numa peça; clientes vão pra frente das máquinas/bar conforme o giro (`frente`) e olham pra peça; barman fica atrás da parte aberta do balcão (direita no giro 0, esquerda quando espelhado; o balcão cobre as pernas); crupiê atrás das mesas de 21/poker conforme `atras` (+20% nas mesas); segurança na porta (5.2: +30% nos caça-níqueis e roletas por 20.000; antes era +4 h de cofre por 25.000, que quase ninguém aproveitava) (às vezes faz ronda); gerente circula. **Economia** (tudo em `public/cassino-regras.js`): caça-níquel 26 coins/h por 200, roleta 52 por 1.000, mesa de 21 143 por 4.000, poker 325 por 10.000 (5.2.8: +30% em todas, era 20/40/110/250, quando o bônus do bar foi pras máquinas; 5.1.6: antes a roleta empatava com o 21 em retorno e perdia por lugar, e 12 mil de poker rendiam menos que 3 mesas de 21; agora a máquina barata se paga mais rápido, a cara rende mais por lugar e cada tipo cheio rende de 220 a 500/h); cada máquina igual custa 20% a mais (15% até a 5.1.6), arredondado (`redondo`: de 5 em 5 até 1.000, de 50 em 50 até 10.000, depois de 100 em 100). **Bar** (5.2.7: virou só uma loja; até a 5.2.6 cada produto dava +5%/+7% nas máquinas e ninguém entendia a conta): os clientes pedem `consumoBar` = `4 + 1 por canteiro + renda base/120` (`BAR_MOV`) porções/h **de cada** produto do celeiro, pagas pelo `precoBar` = `preco` da cultura × `BARMAN` (1,25) com o Barman (5.000; só a colheita, não os pratos). O bônus antigo virou +30% nas máquinas (simulador nas notas, cassinos reais do backup: renda por dia igual à 5.2.6/5.2.7 ±3%, máquinas ~55–68% da renda). `rendaBar` e `rendaCozinha` somam em `taxaHora` (entram no cofre e no limite dele); as máquinas (`taxaBase × multiplicadorGeral`) não dependem do bar. Com o cofre cheio o bar não gasta. **Cozinha do bar** (5.2, `R.COZINHA`): o bar também serve pratos feitos com a despensa (ovos mexidos, copo de leite, pão na chapa, milkshake de morango, croissant, porção de queijo), `porHoraPrato(e, k)` = (despensa − reserva) / `COZINHA_HORAS` (4) por hora, devagar e sem zerar (5.2.8; antes eram ~15 de cada por hora, a despensa acabava em 1 h e o coin/h mostrado nunca era real), a `precoPrato` = valor do item × 1,4, ou 3× com o nível 2 do bar, a **Cozinha caprichada** (20.000; `precoCozinha`), sem o Barman, sempre deixando `COZINHA_RESERVA` = 3 de cada pro balcão e pras receitas (`pratosNoBar`). O botão **?** do bar (`abrirAjudaBar` em `public/cassino.js`; no salão, no celeiro e nos cartões do bar na loja) mostra a tabela do que o bar vende (por hora × preço = rende), o `balancoCeleiro` (cada cultura plantada ou no bar: canteiros × porções ÷ `tempoCultura`, já com o adubo, contra o `consumoBar`) e as regras, com os números do cassino aberto. **Coin/h mostrado** (5.2.8, `R.previsao(e, agora)`): clona o estado e roda `avancar` pelas próximas `PREVISAO_HORAS` (3) sem visita, devolvendo `{ total, bar }` = média por hora do que caiu no cofre (com feira e inauguração) e do bar; é o que aparece no topo, no cartão do salão, na etiqueta do bar, no total do ? e na lista de amigos (servidor). Custa ~5–15 ms; o app guarda 5 s por estado. `taxaHora` (a deste minuto) continua no cofre, nas gorjetas e nas ajudas. Balcão, encomendas, barraquinha e feira continuam no `preco` da cultura. A venda direta (a feira) paga 50% desse preço (`precoVenda`; 40% até a 5.1.6) e a fração que sobra fica em `e.troco` pra próxima venda. Com tudo no máximo na 1ª temporada (24 máquinas, antes do 11º caça-níquel, 20 canteiros, bar com os 6 produtos e a equipe toda) dá ~4.300 coins/h no bar e nas máquinas (eram ~3.150 antes da 5.1.6), mais a sobra que o fazendeiro vende na feira, ~103 mil por dia coletando sempre. **Fama das mesas** (5.1.6, `R.FAMA`): apostar no jogo de verdade sobe a fama do tipo de máquina, +5% (`FAMA_BONUS`) por nível na renda dela dentro de `taxaBase`. Caça-níquel ← custo de cada giro da Colheita, roleta ← o que está na mesa na hora do giro (desfazer não conta), 21 ← aposta contra a banca (e o dobrar; entre amigos não conta), poker ← 1 mão por jogador em mesa valendo coins, até 100 por dia (`e.famaHoje`, zera no `virarDia`). Metas: 10 mil / 50 mil / 150 mil / 400 mil / 1 milhão apostados (poker 30/100/250/500/1.000 mãos). Os jogos recebem `aoApostar(chave, tipo, quanto)` e o `server.js` liga em `cassino.fama()`, que avança o estado, chama `R.registrarFama` e manda `cassino-fama` (`{ tipo, nivel }`) quando sobe de nível (o app mostra um aviso). Fica em `e.fama` e zera na temporada (`novoEstado`). As apostas da call não contam. Enquanto a Colheita estiver desligada em produção, a fama do caça-níquel não sobe. A loja mostra as estrelas e quanto falta em cada máquina. **Inauguração:** até a 5.5 o cassino rendia em dobro nas primeiras 48 h; saiu na 6.0. Save antigo ainda pode ter `e.inauguracao`, que é ignorado. **Canteiros:** do 4º ao 20º o preço sobe ~25% (200 → 7.100, ~35 mil no total). **Fazenda nova** (5.1.6): a melhoria Irrigação saiu. O **fazendeiro** colhe e replanta sozinho desde o começo, até as horas da melhoria **Fazendeiro** (6/8/10/12 h por 800/4.000/15.000, separada do cofre) depois da última visita (`e.visto`, posto pelo servidor a cada pedido do dono; `fazendeiroAte()`), mesmo sem máquina nenhuma. O que não cabe no celeiro vai pra **feira** a `precoVenda` e cai no cofre (pode passar do limite das máquinas). **Celeiro** em 10 degraus (60/100/150/200/300/400/550/750/1.000/1.250/1.500 por 300 a 8.000) e **adubo** 5/10/15/20% (era até 40%). Saves de antes passam por `migrarFazenda()` ao carregar o `cassino.json`: o celeiro vai pro degrau de mesma ou maior capacidade (200 → nível 3, 600 → 750, 1.500 → 10), quem tinha irrigação recebe os 6.000 de volta na carteira e o estado ganha `fazenda2: true`. **Encomendas** (`R.ENCOMENDAS`): 3 pedidos de 1 ou 2 produtos liberados, cada um de 10% a 20% do celeiro (mínimo 5 porções, de 5 em 5), pagando 1,75× o preço do bar (× `multiplicadorGeral`). Entregar tira do celeiro e paga na carteira; a vaga volta em 3 h (trocar: 30 min). O sorteio é fixo por `inicio` da conta e `encomendasN` (`garantirEncomendas()` no `avancar`), então app e servidor geram o mesmo pedido. Pensado pra somar ~5% da renda de quem entrega 3 a 5 por dia. **Vender máquina** (`venderMaquina`, link "Vender por…" na loja, com 2 cliques pra confirmar) devolve 70% (`DEVOLVE`) do preço da última daquele tipo, arredondado; o valor vai pra carteira sem entrar em `ganhoTemporada`. A equipe aparece só pelo cargo (as chaves `neves`, `ll`, `gg`, `cast` continuam nos saves). **Sons:** `public/cassino.js` usa `criarSons` de `sons-mesa.js` (mesmo botão de som e ensurdecer do 21/poker): fichas e pote do pacote Kenney pra comprar, coletar e vender, e notas curtas feitas na hora (`tocar.tom`) pra plantar, colher, arrancar e a lojinha. O cartão do salão (`.salao-arte-cassino`) é metade tapete com caça-níquel e metade fazenda (terra arada, milho, galinha e, em cartão ≥ 300 px, o celeiro), em escala inteira `--e`. O Soldado saiu. **Árvore das estrelas** (`R.LEGADO`, aba Estrelas da loja do cassino; detalhes logo abaixo): as estrelas do fim da temporada são fixas (3 com tudo no máximo, contado por `R.faltamProMaximo()`: máquinas, melhorias, equipe e sementes, 77 compras desde a 5.1.6; senão 1) e viraram moeda (não dão mais +5% sozinhas) e compram bônus que passam por todo reset, guardados em `e.legado` (lista da 5.x; a atual está no `R.LEGADO`): Fama (+10% em tudo, até 5 níveis), Bar da casa (bar aberto), Terra boa (+2 canteiros por nível), Cofre reforçado (+2 h por nível), Banco de sementes (as sementes liberadas continuam) e Celeiro de família (1 estrela por nível, 2 níveis: começa com o celeiro no nível 3 e depois no 5; entrou na 5.1.6 no lugar da Irrigação pra sempre, que ninguém tinha comprado). `aplicarLegado()` roda no estado novo e na compra, então vale na hora. Sem o Banco de sementes a fazenda zera junto (`novoEstado(agora, estrelas, temporada, legado, culturas)`). **Editar salão** (botão na barra das abas) mostra a grade e a área de cada peça: arrastar ou foco + setas; tecla R ou botão na peça gira as que têm outra direção; verde cabe, vermelho não. **Fazenda em grade** (aba `roca`, 5.2): usa o mesmo motor de grade de células de 8 px do salão (`terrenoFazenda()` 64×44 = 512×352 px da arte, era 58×40 até a 5.2 e só cresceu pra direita e pra baixo, `R.PECAS_FAZENDA`, `R.cabeFazenda`, `R.garantirFazendaLayout` e `mover` com `mapa: 'fazenda'`), sem bordas verdes em volta da cena, escalada pra caber em `--k` sem rolar (5.2: escala exata em vez de múltiplo de 1/4, encostada nas bordas e colada embaixo; a sobra vai pra cima). Só os 20 lugares de canteiro (22×22 px, 10 por fileira; "Mais canteiros" vai de 3 a 20) são fixos (`TERRENO_FAZENDA.fixos`); o **celeiro** (com feno, caixotes do adubo e caixa de venda) vem de padrão em [42, 3] e é móvel como a barraquinha desde a 5.2 (clicar nele não abre painel; o estoque fica no cartão do lado); **moinho de ração**, **padaria**, **laticínio**, **galinheiro** e **curral** viram construções compradas na loja que entram em `e.fazendaLayout` e podem ser movidas no modo **Editar fazenda** (arrastar ou foco + setas; visita a amigos mostra a fazenda montada sem editar). Comprar o 1º bicho constrói o cercado junto (galinheiro + 1ª galinha por 250; curral + 1ª vaca por 1.800, exigindo moinho), mantendo custos e economia intactos. Saves existentes da 5.2 que já tinham bichos ou fábricas passam pela migração `fazenda4` em `garantirFazenda()`/`garantirFazendaLayout()`, recebendo todas as construções já colocadas na grade sem perder bicho, item, fila nem coin. Plantação, cercas e ferramentas são da Kenney Tiny Farm/Town (CC0; a folha da cidade usada lá, `cassino-local/fazenda/cidade.png`, tem a grama repintada); celeiro, moinho (silo compacto), padaria, laticínio, pinheiros, grama, feno, caixa de venda, cochos (água e feno), caixotes (um por nível de adubo), placas, flores, cercas dos cercados (`cerca-fundo` no chão e `cerca-frente` por cima dos bichos), o fazendeiro (andar e capinar) e os bichos animados (galinha, pintinho, vaca malhada e marrom) são do pacote da VectoRaith em `public/cassino-local/fazenda/` (fora do git, vai no instalador; ver o `LICENCA.txt` de lá). Os bichos andam dinamicamente dentro da posição atual do galinheiro/curral (`areaCercado`), acompanhando quando o jogador move o cercado. Clicar numa construção abre o painel flutuante dela (fila/receitas nas fábricas; dar ração, recolher e comprar mais bichos nos cercados); em cima de cada construção aparece só um **balão pixel pequeno** com ícone quando há algo pronto ou faltando, deixando o tempo no hover e no painel (substituindo as placas largas antigas). Colher tudo, Plantar e Editar fazenda ficam na barra das abas. A coluna da direita segue a aba: no Cassino, a loja tem máquinas, prédio, equipe, decoração e estrelas; na Fazenda, o cartão do **Celeiro** (estoque e vender), o quadro de **Encomendas** (só no próprio, não na visita), **Balcão**, **Produção** (só quando há fábrica construída), **Despensa**, **Barraquinha** e a loja de sementes, construções/bichos e melhorias. O canteiro guarda `proxima` (o que entra na próxima colheita; sem ela, replanta o mesmo); clicar num canteiro crescendo abre o menu de próxima cultura e **Arrancar agora**, e o botão da barra vira **Trocar todos…**. Fazendeiro e bichos são trocados quadro a quadro pelo JS (`SPRITE` em `public/cassino.js`: listas de quadros por animação andar/parado/gesto, com `direcoes` dando a linha de cada direção, na ordem baixo, esquerda, direita, cima da VectoRaith). Os sprites CC0 antigos (Tiny Farmer, Duckhive, chicken and pen) seguem em `public/cassino/`; da folha das galinhas só o ninho e a comida ainda aparecem. Com o celeiro cheio, o fazendeiro vende a sobra na feira; o cartão do Celeiro avisa. Desde a 5.2, `guardarColheita` tira o produto mais barato do celeiro pra dar lugar à colheita mais cara (o mais barato vai pra feira), senão o milho, que sobra, entupia o celeiro e o abacaxi ia todo pra feira (com tudo no máximo isso tirava ~30% da renda da fazenda; o simulador fica nas notas). Pacotes que proíbem redistribuir os arquivos (Mini Farm da Jofra, Farm RPG da Emanuelle) não entram, porque o repositório é público. A alavanca saiu da tela (a ação `alavanca` continua no servidor, sem botão). **Fazenda ativa** (5.2, tipo Hay Day): `garantirFazenda()` (flags `fazenda3`/`fazenda4`) dá a todo save `e.bichos` (`galinha`/`vaca`: lista de `{ comeu }`), `e.fabricas` (moinho 300, padaria 1.500, laticínio 4.000; cada uma com `fila` de até `R.FILA` = 3 receitas `{ receita, fim }`), `e.despensa` (itens de `R.ITENS`, capacidade pela melhoria `despensa` 30 → 300), `e.balcao`, `e.barraca` e `e.fazendaLayout`. Ciclo: milho → **ração** no moinho (2 milho dão 3 em 2 min) → galinha come 1 e dá ovo em 15 min, vaca come 2 e dá 3 leites em 40 min (`BICHOS.vaca.qtd`, 5.2.6; até 5 vacas, a 5ª por 7.000; recolher só guarda se couber a leva inteira na despensa) → padaria (pão de milho, croissant) e laticínio (iogurte, queijo). **Tratador** (melhoria `tratador`, 6.000): dentro das horas do fazendeiro, `tratar()` recolhe o que ficou pronto (se couber na despensa) e dá ração a quem tem fome; não faz ração. **Moinho maior** (melhoria `moinho`, só com o moinho construído): a fila do moinho vai de 3 a 6/10/15 receitas por 1.200/4.000/10.000 (`R.filaDe`) e cada receita de ração rende 3/4/5/6 (`R.fazDe`); as outras fábricas continuam com `R.FILA`. Bicho pronto espera ser recolhido (não produz de novo sem comer), e o que não cabe na despensa fica no bicho ou na fábrica. `venderItem` vende na feira a `VENDA_DIRETA` do valor. Valores (5.2): ração 1, ovo 12, leite 30, pão 28, iogurte 60, croissant 85, queijo 120 (ovo e leite subiram 1,5× e os derivados acompanharam pra manter a margem das receitas). **Balcão** (`R.BALCAO`): 3 vizinhos com pedidos pequenos de colheita e itens já liberados, pagando 1,6× o valor; somem em 10 min e o próximo chega em 90 s; sorteio fixo por `balcaoN` (como as encomendas). **Barraquinha** (`R.BARRACA`): 4 vagas; pôr à venda tira da despensa/celeiro e reserva (até 20 de uma vez, preço de 50% a 200% do valor justo, `faixaPreco`); o amigo compra na visita e o servidor confere se a oferta não mudou, move as fichas dos dois por `comFichas` e avisa o dono com `cassino-barraca`. **Gorjetas** (`R.GORJETA`, clicker no salão): a cada 12 s há 50% de chance de um cliente chamar com uma moeda em cima de uma máquina por 10 s (6% VIP: `max(40, taxa/6)`; normal `max(2, taxa/80)`), até 150 por dia (`gorjetasHoje`, zera no `virarDia`); o sorteio é por horário e semente da conta, então o app mostra e o servidor confere sem guardar nada. **Colheita, Big Win (5.2):** a música do amigo do pássaro é um trecho de 14 s em `cassino-local/colheita/memes/<cor>.ogg` (fora do git; `scripts/musicas-colheita.py` corta da música inteira em `~/Downloads/colheita_imagens`, pegando a janela mais alta ou o segundo passado como `cor=segundos`, com fade e volume normalizado) e toca por `tocar.musica` de `sons-mesa.js` (mesmo caminho da call, some com fade). O contador sobe devagar e acelera (`.25t + .75t³`), e o valor final fica na tela até um toque ou 4 s (3 s no meio da rodada, 1,8 s no automático). O botão de alto-falante nos controles abre o volume da Colheita (efeitos e música, 0 a 100%, em `localStorage`), aplicado pelo `fatorVolume` de `criarSons`. Ícones de comida: Free Pixel Food 16×16 (Alex Kovacs, CC BY) em `public/cassino/`. Em telas largas o cassino ocupa a altura da mesa sem rolar (a loja rola por dentro); com o contêiner ≤ 820 px vira uma coluna e a página volta a rolar.

Os botões do Seu cassino (`#jogo-cassino .cassino-botao`, `.cassino-preco`, `.ck-link`) usam a moldura do UI Pack do Kenney (CC0, recolorida) em `public/cassino/botoes/*.svg`, com `border-image` em 9 fatias no fim do `cassino.css`; a versão `-fundo` é a do botão apertado.

**Atividades no celular (`celular-jogos.css`).** Carrega por último e só vale em tela de celular. Com uma mesa aberta, a barra do app, a navegação e os controles da call somem; microfone e "⋯" vão pro cabeçalho do jogo, e o "⋯" só repassa o clique pros botões originais. No Seu cassino em pé, `.cassino-palco` e `.cassino-hud` viram `display: contents` e cada peça vai pra uma linha da grade: por isso `espacoCena` trata palco sem altura. Armadilhas: (1) `.cassino-palco` usa `overflow: clip` **com** `min-width: 0`; com `hidden` o foco rolava a cena de lado, e sem o `min-width` a barra de cima empurra o painel no PC; (2) nada de `isolation` em `.cassino-jogo`, que prende as lojas atrás do cabeçalho; (3) janela nova do cassino precisa entrar em `FECHAR` (`celular-jogos.js`), senão o "voltar" do Android sai do jogo; (4) gesto de dois dedos usa `criarPinca`, que impede o segundo dedo de começar um arrasto. Teste: `celular-jogos-browser.cjs`.

**Tela menor (fim do `cassino.css`).** O tamanho que vale é o do container `cassino`, não o da janela: até 1000 px (notebook 1366 com Membros aberto) o topo e a missão encolhem e a plaquinha do Marco vira só o número; até 680 px a alavanca desce pra baixo do salão; até 560 px (celular) os botões viram ícones e a fazenda abre mais perto (`zoomPadraoFaz`). As barras de editar e de amigos ficam na coluna do palco, nunca por cima da cena. Dentro de um jogo, no celular, o cabeçalho das Atividades tem duas linhas e a call mostra só os ícones (`mobile.css`). Em tela menor a missão mostra a explicação no lugar do título. Mudou o topo? Confira em 1920×1080, 1366×768, 1280×720, 1024×720 e 390×844.

A arte do boteco e dos bares (`public/cassino/boteco/`) é nossa, gerada por `python3 scripts/arte-boteco.py` (precisa do Pillow): mude lá, não no PNG.

Arte: Kenney, josehzz, Alex Kovacs e Franuka em `public/cassino/` (CC0/CC BY, ver `LICENCA.txt`; o crédito já está nos Créditos do app). O tileset do cassino (Game Between The Lines, redistribuição não confirmada) fica em `public/cassino-local/` (as fotos dos amigos saíram do cassino; guardadas em `~/Teletela-backups/fotos-cassino/` no PC do dono), **fora do git** (`.gitignore`) como os sons: um clone novo mostra o cassino sem essas imagens. Testes: `tests/cassino.test.js` (servidor) e `tests/cassino-browser.cjs` (Electron, comprar/coletar/plantar/colher/visitar/ajudar, editar o salão com as setas, 1080p sem rolar, celular no tema claro; `PRINTS=/pasta`). Protótipo original e simulador da economia: `~/Downloads/teletela-cassino-prototipo/` (`node simular.js 2 0`).

### Contas, privacidade e dados (branch de testes)

**Foto, banner e som da conta vão por endereço.** O `account-state` manda `/api/avatar|banner|join-sound/<socket.id>` em vez do base64 (eram megabytes a cada conexão) só pra quem anuncia `perfil-leve` em `recursos` no handshake; app mais antigo continua recebendo tudo. Com conta, `join-channel` não leva o perfil e `update-profile` só leva mídia nova (`data:`) ou apagada (`''`). O endereço usa o `socket.id`, então morre quando a conexão cai: não guarde ele nem copie de um rascunho antigo, e o exportar perfil baixa o conteúdo antes. Teste: `tests/perfil-leve-browser.cjs`.

- A conta é opcional, local à sala, sem e-mail/telefone. Usuário único de 3–24 letras,
  números ou `_`, sem diferença entre maiúsculas/minúsculas; senha 8–128 caracteres e apelido
  independente. Cadastro mantém `accessId` (cargos, ACL e dono) e o perfil. Se um ID público
  já estiver associado a outra conta, gera outro ID público, preservando o accessId comprovado.
- `accounts.json` confirma conta, perfil e sessão juntos. Scrypt assíncrono, até dois hashes
  simultâneos; limites por IP/usuário compartilhados entre HTTP e sockets. Sessões de 30 dias,
  até oito por conta, tokens de 256 bits e recuperação de 192 bits guardados só como hashes.
  Recuperar troca senha/código e revoga sessões e mídia. Logout revoga só a sessão atual.
- Handshake `accountToken` resolve a identidade antes da senha da sala. Token expirado retorna
  `account-session-expired`; o cliente volta ao visitante e permite novo login. `GET /api/account`
  anuncia suporte; `POST /api/account/login`, `/recover` e `/logout` permitem entrar mesmo antes
  da senha da sala. Cadastro usa `account-register` em socket que já entrou na sala. Eventos
  `account-state` e `account-session-ended` sincronizam perfil/sessão. Não emitir `permission-identity`
  para contas: tokens de permissões/provas antigos deixam de autenticar identidades vinculadas.
- Perfis de conta são carregados do servidor antes de editar e nunca sobrescritos pelo visitante
  ao conectar. Edição aguarda a gravação atômica antes de publicar ou anunciar sucesso.
  A sessão local guarda só os campos leves; avatar/banner/som completos ficam na RAM e no
  servidor, evitando duplicar GIFs nas preferências. Importar outro perfil exige sair da conta.
  IDs públicos de contas não podem ser apresentados por visitantes para assumir autoria.
- `PermissionStore.visible` aplica ACL inclusive ao dono; `has` ainda delega administração
  global. Alterar cargos que afetam um canal inacessível é recusado, evitando autoliberação.
  Limpeza nunca mescla perfis apenas pelo nome nem apaga referências de conta/canal no reset.
  Continua sendo controle de acesso do aplicativo: o operador da VM tem acesso aos arquivos.
- Rolagens `NdM` com modificador opcional: 1–100 dados, 2–10.000 lados e modificador até 10.000.
  `crypto.randomInt` sorteia no servidor, que persiste antes de anunciar. Limites: 500 ms e
  20 pedidos/minuto por identidade, inclusive entre canais/reconexões. Histórico geral
  acessível a todos conectados, sem depender de canal ou call. `dice-history` e `dice-roll`
  retornam `scope: server`; `dice-rolled` é anunciado para toda a sala, sem IDs/nomes de
  canais. O nome vem do usuário validado no servidor. Excluir um canal não apaga rolagens.
  O formato v1 por canal é copiado para `dice.json.por-canal-v1` (0600) antes de iniciar um
  histórico geral vazio, evitando publicar registros privados antigos. Sem pasta persistente,
  dura só até reiniciar. `room-info.diceVersion: 2` anuncia suporte; a interface bloqueia a
  rolagem e explica a atualização necessária em servidores antigos, sem inventar resultados.
- Novos módulos Node precisam entrar em `build.files` e no staging de `deploy/oracle/deploy.sh`.
  O APK usa todos os arquivos de `public/`; incrementar `versionCode` junto da próxima release
  e manter assinatura, ID e nome do artefato existentes.

### Acesso por transmissão

O servidor anuncia `streamAccess` em `room-info`. O painel em `public/stream-access.js` usa o evento `stream-access` para preparar ou editar o acesso de cada tela e da câmera na call. A transmissão começa aberta por padrão. `stream-access.js` no Node mantém em memória os convites e bloqueios por identidade de membro, a verificação da senha por HMAC com chave efêmera e as admissões por sessão. O término daquela transmissão ou a saída do dono limpa a regra. Se a conexão de quem transmite cair, o cliente interrompe a fonte protegida e exige revisar o acesso antes de retomá-la. Transmissões restritas não oferecem quadros de prévia.

Os pedidos e as ofertas/respostas P2P e a emissão de tokens de espectador no SFU consultam a mesma regra. A expulsão fecha o peer de saída no transmissor e retira a reprodução no espectador. Cada espectador tem uma identidade de mídia própria por transmissão no SFU, revogada pelo endpoint interno existente, inclusive ao sair do canal. A voz, o bot de música e as outras telas têm sessões independentes. O cliente novo e o servidor Node atualizado habilitam o recurso.

### Amigos por conta e controles em tela cheia (31/10/2026, local)

`accounts.json` v2 ganha `friendships`, opcional ao ler arquivos anteriores. Cada relação
guarda `from`, `to` e `status` (`pending`/`accepted`), sem duplicar o par. A gravação usa a
mesma fila/rename das contas: não anuncia sucesso nem troca o estado em RAM se falhar.
Limites: 500 relações/pedidos por conta e 25 mil na sala. Só o destinatário aceita/recusa;
o remetente cancela e qualquer lado remove uma amizade aceita.

`friend-list/request/accept/reject/cancel/remove` exigem sessão autenticada no socket,
com limite por conta. O cliente nunca escolhe o autor. `friends-state` retorna somente
ID de conta, usuário, apelido e presença (esta apenas para amizades aceitas); não retorna
credenciais, dados de canal ou o perfil completo. Presença considera qualquer sessão
válida conectada, mesmo fora de call, e atualiza ao conectar/desconectar/recuperar/sair.
Não é uma lista global entre servidores. Clientes antigos ignoram os novos eventos;
o painel novo informa falta de suporte ao entrar em servidor anterior.

`public/friends.js` também apresenta a amizade no mini perfil usando o ID de conta fornecido pelo servidor para membros autenticados. O mesmo estado de pedidos alimenta o perfil, a aba Amigos na lateral e a aba correspondente na navegação móvel.

As ligações de voz entre amigos usam o módulo Node `private-calls.js` e o cliente
`public/private-calls.js`. O convite expira em 30 segundos. O primeiro aparelho a
atender fica vinculado à ligação. O servidor emite credenciais de host e viewer
para duas salas efêmeras do SFU, uma por sentido da voz. Ao desligar, perder a
conexão ou remover a amizade, o servidor revoga as duas identidades de mídia.
A ligação fica em memória e exige SFU configurado. O P2P do servidor local de
desenvolvimento continua disponível para testar canais comuns.

Convite e toque valem mesmo com uma das pessoas num canal de voz (inclusive o de
ausentes): `reachable` só exige `private-ready` e nenhum bloqueio da moderação
(`moderated`, que ignora o mutado automático do canal de ausentes). Ao atender, o
servidor chama `leaveCurrentChannel` para os dois aparelhos e manda o `soundSeed` em
`private-active.leftSeed`; o cliente só desliga a voz do canal (`leaveCallLocally`).
Ligação atendida exige os dois fora de canal (`available`), e só ela bloqueia o
`join-channel` (`busy`); tocando, a pessoa ainda pode trocar de canal. O cliente
mostra um `<dialog>` não modal no topo, com toque sintetizado em Web Audio
(recebendo: notas subindo; ligando: tom de chamada de 425 Hz), sem tocar no Não
perturbe. A foto vem de `calls.lookup`, preenchido por `friends.js`.

Atendida, a ligação abre a sala `#private-room` (`body.private-room-open`), que esconde
palco, chat da call e Amigos. Qualquer navegação da pessoa (`closeFriendsPage`,
`setMobileView` sem `automatic`, aba Amigos) só fecha a sala; a ligação segue no cartão,
com o botão **Abrir**. A conversa privada é o mesmo `#dm-dialog`, movido para dentro da
sala por `direct.dock()` (aberto com `show()`, classe `dm-docked`) e devolvido por
`undock()` ao desligar ou ao abrir uma conversa pela lista. Quem fala é medido localmente
(AnalyserNode no microfone e no áudio recebido); mutado e ensurdecido vão ao outro lado
por `private-state` (`{ id, muted, deafened }`), repassado pelo servidor só dentro da
ligação atendida. Ensurdecer silencia o `<audio>` da ligação e muta o microfone.

Tela na ligação: `private-token` aceita `kind: 'screen'` (sala `priv-<id>-<lado>-tela`,
mesma identidade de mídia da voz, revogada junto). A captura é `captureScreen()` em
`app.js`, extraída de `onStartScreenShare` e usada pelos dois (qualidade, fonte, som do
PC/app, Android); `releaseScreenCapture()` desfaz rota de som e áudio por processo.
Quem transmite manda `sharing: true` no `private-state`; o outro abre uma `SfuSession`
viewer `kind: 'screen'` com o socket do par (`private-active.peer`) e fecha ao receber
`false`. O som da tela recebida segue o "desativar áudio" da ligação.

No Vidro, a sala e o cartão da ligação têm estilo próprio em `vidro.css` ("Ligação privada"), igual aos cartões da
call do canal; `fillRoom` põe a `--cor-pessoa`. No celular a sala cobre o app, então leva o fundo inteiro.

Teste completo com voz: `PRIVATE_CALL_TEST=1` em `tests/controls-friends-browser.cjs`
precisa de um SFU compilado do código atual (`go build -o <pasta temporária>/sfu ./sfu`;
o `telinha-sfu` antigo da raiz recusa as senhas novas) e de
`SFU_SECRET`, `SFU_PATH=ws://127.0.0.1:<porta>/ws` e `SFU_INTERNAL_URL`. O offscreen
headless captura imagens 1×1; para prints, rode num compositor virtual separado
(`kwin_wayland --virtual --socket <nome>`) com `--ozone-platform=wayland`.

`public/accounts.js` restaura as preferências em memória se a gravação da sessão falhar.
`public/stage-controls.js` esconde a barra após 3 s em tela cheia nativa ou alternativa CSS,
mantém Tab/toque disponíveis e suspende a ocultação durante hover, arraste ou foco de teclado.
As faixas de participantes seguem suas próprias regras.

Android: `ScreenCaptureService` + `NativeScreenCapture` usam MediaProjection/WebRTC local
para fornecer uma MediaStream à interface; o fluxo de envio P2P/SFU existente a publica.
Detalhes, limitações de áudio e comandos de teste em [ANDROID.md](ANDROID.md).
Validação: `npm run test:friends`, `npm run test:friends:ui`, `npm run test:android:screen`.
O último exige emulador aberto e APK local instalado; só usa dados de uma sala temporária.

### Lista de membros e exclusão do Geral (31/10/2026, local)

`server-members` entrega pessoas da sala inteira, inclusive fora da voz, agrupadas por
identidade comprovada (`accessId`), sem mesclar nomes iguais. Aparelhos da mesma conta
contam uma vez; fica offline somente ao desconectar o último. Perfis conhecidos usam os
registros de permissões, e contas offline mantêm os campos públicos salvos. Visitantes
offline sem foto persistida aparecem com iniciais. A lista não contém canal, atividade,
fala/mute/transmissão, credenciais ou permissões administrativas. Isso permite listar a
pessoa sem revelar a call privada em que ela está.

Atualizações de canais agendam a leitura; um resumo do resultado evita anunciar e
reconstruir a lista por mudanças de fala, mute ou relógio. Conexões novas recebem o estado
mesmo quando o resumo global não muda. `room-info.membersVersion: 1` anuncia suporte.
`/api/member-avatar/:memberId?access=...` usa a chave efêmera de uma conexão válida e
responde sem cache. Fotos offline vêm apenas do perfil de conta; `profileUpdatedAt` em
`accounts.json` invalida a URL depois de editar. Nenhum arquivo novo de dados é criado.

`public/server-members.js/css` acrescentam a lateral e os botões no topo desktop/celular.
Busca e perfil funcionam offline; recolher é salvo no desktop. Em janelas estreitas o
painel abre sobre o conteúdo, com fechamento por fora/Escape/Voltar e foco pelo teclado.
O perfil usa o estado público da lista quando a pessoa não está numa call visível.

O Geral continua sendo o canal público inicial, mas `manageChannels` permite excluí-lo.
`channels.json.deletedDefaultChannels` registra `geral` para não recriar ao iniciar, e
pedidos de entrada antigos deixam de criar um Geral temporário. O cliente também não
inventa o canal ausente. Gravação é confirmada antes de expulsar os participantes; falha
de disco preserva o canal e a call. Criar explicitamente outro canal chamado Geral continua
permitido e ele passa a ser um canal comum. Servidor anterior ignora o registro de exclusão:
evite downgrade sem restaurar/ajustar o backup dos canais. O app antigo pode mostrar um
Geral fantasma, mas o servidor novo recusa entrar/recriá-lo automaticamente.

Testes: `node --test tests/server-members.test.js` verifica persistência entre reinícios,
autorização, falha de gravação, links antigos, presença, aparelhos e privacidade/fotos.
`electron tests/server-members-browser.cjs` confere perfil, busca, recolher, chat central,
três temas, celular e a exclusão do Geral pela interface. Também passaram a regressão
de canais/admin e a regressão móvel. Sem release/deploy nesta retomada.

### Tempo individual por canal (31/10/2026, local)

Substitui no contador visível o total único de calls da 4.2.1. Cada identidade acumula
separadamente em cada canal durante o dia de Brasília. Geral → AFK pausa um e inicia o
outro; voltar retoma o acumulado correto. Saída, desconexão, movimento pela moderação e
AFK automático continuam usando a mesma rotina de entrada/saída. O reset diário não muda.

`DailyCallStore.joinChannel` vincula cada socket a um canal e mantém acumuladores por
identidade/canal. Duas sessões da mesma identidade no mesmo canal contam a união dos
períodos. Se os aparelhos estiverem em canais diferentes, cada canal conta seu período.
`snapshotChannel` produz `{ ...snapshot, scope: 'channel', channelId }`. O `publicUser` e
`daily-call-times` passam a usar esse snapshot apenas para canais visíveis ao destinatário;
a lista global de membros continua sem expor tempo/canal privado. `snapshot` permanece
como total geral separado, para compatibilidade e preservação do registro anterior.

`daily-call-time.json` passa a `{ version: 2, day, timeZone, totals, channelTotals }`, com
`channelTotals[canal][identidade]` em milissegundos. Mesmo arquivo, backup, escrita atômica
e modo 0600; nenhum período desligado é contado. Arquivos anteriores recuperam `totals`
e começam os acumulados por canal vazios: o registro anterior não tem informação para
distribuir o tempo já transcorrido entre canais. Não atribuir o total antigo ao canal
em que a pessoa entrou primeiro. Excluir um canal limpa seu acumulado; recriar o mesmo
ID começa do zero. Migração/limpeza de identidade percorre todos os acumuladores.

A interface diferencia o snapshot por canal pelo `scope` e ajusta a dica do contador.
Contra servidor anterior, continua mostrando o total antigo com a descrição correspondente.
É preciso atualizar servidor e app para ativar o comportamento novo. Sem release/deploy
nesta sessão; o APK local foi reconstruído. Testes de calendário/persistência, AFK real
do servidor, duas pessoas no Electron, troca Geral/AFK, retorno e reabertura passaram,
incluindo os três temas e o layout de celular.

## 12. Convenções

- **Tudo em português**: interface, mensagens, comentários e commits. Tom informal, do jeito
  que o grupo fala.
- Comentários explicam o **porquê**, curtos, no mesmo estilo dos que já existem.
- Commits: `git add -A -- . ':!public/sounds'` (**nunca** adicionar os áudios) e mensagem em
  português dizendo o que mudou pra quem usa. Quem commita com IA costuma terminar com a
  linha `Co-Authored-By` da ferramenta.
- Sem framework no front: HTML + CSS + JS puro, módulos ES. Sem build do front.
- Ícones: SVG desenhado no mesmo traço (`stroke-width 2`, `round`), classe `icon-svg`.
  Emojis só onde é emoji mesmo (reações, soundboard).
- Cores sempre pelos tokens CSS (`var(--bg-primary)` etc.) pra funcionar nos 3 temas.
- O servidor valida tudo que vem do cliente (`safeObject`, regex, limites de tamanho) e nunca
  confia no app. Mídia enviada passa por checagem de tipo (`imageMatchesType`, `SOUND_RE`).
- Compatibilidade: evento novo ou mudado não pode quebrar quem ainda não atualizou o app.

## 13. Armadilhas conhecidas

**Auditoria local de segurança (10/11/2026):** o relatório completo fica em
`notas/AUDITORIA-SEGURANCA-2026-11-10.md` (fora do git, repositório público).
Foram confirmadas falhas envolvendo identidade pública de visitantes, sussurros,
anexos de salas com senha e tokens de mídia após moderação. Há também dependência
vulnerável identificada. As cinco falhas receberam correções e regressões;
release e deploy concluídos na 4.5.1 em 13/11/2026. Riscos adicionais da auditoria continuam registrados.

- **`room-info` tem que ir sempre completo** (`roomInfoFor(user)`): vários módulos do app desligam o recurso que não vier nele. Mandar só um pedaço apagava as prévias de link ao trocar a senha da sala.
- **Medir janelinha pra posicionar: use `offsetWidth`/`offsetHeight`.** No Vidro elas nascem encolhidas pela animação (`scale: .88`) e o `getBoundingClientRect()` mede a menos, cortando a parte de baixo.
- **Identidade pública não autoriza autoria (correção local de 10/11/2026):** mensagens
  usam `authorMemberId`; canais novos persistem `createdByMemberId` em `channels.json`;
  sons novos persistem `ownerMemberId` no índice do soundboard; reações novas incluem
  `m` (ID do membro). Campos antigos de perfil continuam só para aparência/compatibilidade.
  Não deduzir propriedade de conteúdo legado pelo `profileId`, mesmo quando só houver
  uma correspondência: um visitante pode copiar esse identificador. Conteúdo sem prova
  exige moderação para exclusão; reações antigas permanecem sem reivindicação automática.
  Criadores e donos dos sons entram nas referências preservadas pela limpeza de membros.
- **Moderação e SFU (correção local de 10/11/2026):** publicação e recepção de voz têm
  identidades temporárias separadas de tela/câmera/música. Mute revoga a publicação;
  deafen revoga também a recepção. Sair da call revoga as três identidades. O endpoint
  existente `/revoke` do SFU continua igual, com até três tentativas; falhas são registradas
  e uma indisponibilidade entre Node/SFU pode atrasar o fechamento de mídia já aberta.
  Testes novos: `npm run test:security` e `npm run test:security:ui`. Como há mudança em
  `public/app.js`, publicar exige release da interface e deploy do servidor, só a pedido.

- **Reversão dos microfones na 3.6.2:** a 3.6.1 foi revertida após relatos de flicker
  e falha na redução de ruído. O grafo de áudio e os controles voltaram aos da 3.6.0;
  o nivelador, o worklet novo e a atualização periódica do nível na interface foram retirados.
  Os testes locais anteriores não reproduziram os problemas relatados; a causa não foi
  isolada. Não reaplicar essa mudança sem investigar nos dispositivos afetados. O código
  e o diagnóstico da tentativa continuam no histórico do commit `e5ac540`.

Coisas que já deram problema e o motivo:

1. **Mudou `public/` e só fez deploy:** quem usa o app não recebe nada, porque a interface
   vem instalada nele. Precisa de release.
2. **Esqueceu de aumentar a versão** no `package.json`: o release sai, mas ninguém atualiza.
3. **`public/sounds/` fora do git:** são vozes dos amigos e o repositório é público. Os
   arquivos ficam só no PC do dono, mas **vão dentro do instalador**, então o release tem que
   ser feito de um PC que tenha essa pasta. Clonando o repositório em outro lugar, os sons de
   entrar/sair e os "Áudios do app" do soundboard não existem.
4. **`dnf` na VM antiga** trava a máquina (1 GB de RAM). Não rode; a nova usa Ubuntu.
5. **Mídia baixada com `fetch()` pelo app** (som de entrada, soundboard) precisa do cabeçalho
   `Access-Control-Allow-Origin: *` no servidor, porque o app roda em `telinha://app` (outra
   origem). Sem isso o som toca só pra quem subiu. `<img>` não precisa disso.
6. **Reiniciar o servidor** (todo deploy faz isso) perde o chat da call, a moderação do admin
   e a mídia do perfil até cada um reabrir o app.
7. **Electron do sistema:** não há Electron em `node_modules`; o `npm run app` e os scripts de
   teste usam o binário do sistema (`command -v electron` ou `/usr/lib/electron*/electron`).
   `npx electron` baixa outra versão: não use.
8. **Ícone no `.exe`:** a config do Windows usa `"signExecutable": false` (e não
   `signAndEditExecutable: false`), senão o electron-builder não grava o ícone no executável.
9. **`uiohook-napi`** (atalhos com Ctrl/Shift/Alt sozinhos) é dependência **opcional** e usa
   binário pronto (N-API). Por isso o build tem `"npmRebuild": false`. Se ela não carregar, as
   teclas sozinhas só funcionam com a janela em foco.
10. **Wayland:** atalho global no meio do jogo é do compositor; o app abre um socket em
    `$XDG_RUNTIME_DIR/telinha.sock` que o compositor chama (`/mute`, `/deafen`). Está no README.
11. **Ensurdecer não cala as transmissões** (escolha do grupo). Quem quiser o jeito antigo
    marca a opção em Configurações → Som (`prefs.deafenStreams`).
12. **Mic aparecendo mutado mas falando:** quem ouve zera o volume de quem está com
    `isMicOn: false` (proteção contra app antigo). Se mexer em `applyUserVolume`, mantenha isso.
13. **Senha da sala com app antigo:** quem está numa versão antes da 3.2 não consegue digitar
    a senha. Coloque senha só depois que todo mundo atualizar.
14. **Arquivo `channels.json`/`text/*.jsonl` corrompido:** o servidor ignora linhas inválidas
    em vez de cair; o arquivo é reescrito via `.tmp` + `rename` pra não corromper no meio.
15. **Duas VMs atualizando DuckDNS:** a antiga pode reapontar o domínio para si a cada 30 min.
    Desative o timer antigo antes de ativar o novo. A cópia final dos dados precisa da antiga
    parada. Procedimento e volta em [MIGRAR-SERVIDOR.md](MIGRAR-SERVIDOR.md).
16. **Restore rejeitando backup válido:** não use `grep -q` na listagem do tar com pipefail;
    o pipe fecha antes de o tar terminar e provoca SIGPIPE. O validador lê a listagem completa.
17. **SFU parando uma faixa por erro de um espectador:** o `TrackLocalStaticRTP.Write` do Pion
    tenta enviar para todos e retorna erros agregados. Encerrar a leitura do host nesse erro
    interrompia a faixa também para espectadores saudáveis. `forwardPackets` continua o
    repasse até o host encerrar; erros de envio são registrados no máximo a cada 5 s por faixa.
    Testes em `sfu/main_test.go`; contexto e limites em
    DIAGNOSTICO-TRANSMISSOES.md (`notas/DIAGNOSTICO-TRANSMISSOES.md`, fora do git).
18. **GIF congelando com modo leve desligado:** as regras de avatar estático precisam de
    `html.light-mode`. A pausa em segundo plano é independente (`pauseInBackground`) e deve
    prevalecer sobre fala, mouse e perfil aberto. GIF não obedece `animation-play-state`:
    avatares usam o canvas de `freezeAvatar`; animações CSS precisam pausar também os
    pseudoelementos das molduras. Sem as duas opções, os avatares animam continuamente.
19. **GIF parado no perfil grande impedindo ampliar:** `.profile-card-avatar` também
    precisa liberar a animação no modo leve. O clique para ampliar procura a imagem dentro
    do avatar inteiro, inclusive se o alvo do clique for o canvas estático.
    Os avatares têm uma janela `.avatar-photo` que recorta a imagem animada; o canvas de
    `freezeAvatar` recebe o mesmo enquadramento. A pausa em segundo plano continua
    prevalecendo no perfil aberto.
20. **Próprio AO VIVO sem abrir com a prévia oculta:** `hideOwnStream` controla a abertura
    automática. `localPreviews` guarda o `MediaStream` original mesmo escondido; o clique
    explícito usa esse mesmo objeto em `registerScreenStream(..., true)`, sem outra captura,
    conexão SFU ou assinatura de si próprio. O ✕ sobre a prévia local chama `removeScreenStream`,
    mantendo captura e transmissão. Parar a transmissão chama `dropLocalPreview` e limpa
    também o registro. Não chame `unwatchScreen` nem pare faixas para esconder a prévia.
21. **Início e hover em PC fraco:** o início usa as listas que já chegam do servidor,
    sem consultas extras ou vídeos. As fotos usam `avatarInnerHtml`, respeitando recorte,
    modo leve e pausa em segundo plano. Uma assinatura de canais/nomes/cores/fotos/recortes/
    molduras evita reconstruir os cartões durante mudanças de fala, mas atualiza a foto editada.
    O hover das reações exibe apenas sete botões já disponíveis; a importação e os dados
    do seletor completo só são carregados pelo **＋**. Há apenas um timeout curto ao
    sair do hover para atravessar o espaço entre botão e painel.
22. **Atividade sem varrer processos na interface:** só o main lê processos locais, com
    operações assíncronas e limite de concorrência. O tempo na tela muda apenas o texto,
    sem reconstruir canais ou fotos. Uma geração de consulta descarta detecções pendentes
    ao desligar o compartilhamento. O preload não expõe a lista de processos.

- **Preço em F$ segue o pico de 24 h (`e.picoFps`).** Bônus do dia e patrocínios custam horas de produção; pela
  produção do instante, bastava esvaziar o cardápio (grátis) pra pagar um quarto. Preço novo ligado à produção usa `fpsDoPreco`.
- **O 7-7-7 adianta a roça 2 minutos**, o tempo do trigo: teste que precisa de planta crescendo zera `SETE_FAZENDA.min`.
- **Teste da janela de transmissão sem tela.** No Electron 42 com `--ozone-platform=headless`, qualquer
  `BrowserWindow` sem `offscreen: true` dá core dump (código 139), inclusive a janela filha aberta por
  `window.open`. O `tests/stream-window-browser.cjs` põe `offscreen` também nela e roda em `npm run teste:tela`;
  tela cheia nativa e tamanho da janela filha só com `COM_TELA=1` num compositor. Precisa do
  `.cache/music-lab/` (`npm run music:build`).
- **Animação de entrada com o app em segundo plano.** Com "Pausar animações em segundo plano" ligado,
  `animation-play-state: paused` congela as animações no primeiro quadro. Uma entrada que começa
  com opacidade baixa (a `chegada-na-call` de `sala.css`) deixa o cartão apagado até o app ganhar foco.
  Entradas novas devem partir do elemento visível (o Aconchego usa só escala e desliga a animação sem foco).

### Nomes que não podem mudar

Mudar qualquer um destes quebra a atualização automática ou faz a galera perder dados:

- `appId: com.castzin.telinha` e `desktopName: telinha.desktop` (package.json).
- A pasta de dados do Electron fixada em **"Telinha"** (`app.setPath('userData', ...)` no
  `main.cjs`).
- Repositório `Castzzz/Teletela` (o auto-update procura os releases lá).
- Chaves de preferências como `telinha_prefs`, `telinha_audio_*`.
- Nomes de artefato `Teletela.AppImage`, `Teletela-Setup.exe` etc. (os links do README
  apontam pra eles).
- Na VM: serviços `telinha-*`, `/opt/telinha`, `/etc/telinha`. Dá pra mudar, mas exige
  migrar na mão.

**Servidor em `server/` (29/11/2026):** os módulos do servidor saíram da raiz pra `server/` e
`server/jogos/`. O serviço novo roda `node server/server.js`, mas o deploy da madrugada só troca
`app/` e mantém o serviço que já está na VM. Por isso o `deploy.sh` põe no pacote um `server.js`
de uma linha que importa `./server/server.js`. Não tire esse arquivo enquanto a VM tiver um
serviço instalado antes dessa mudança.

- **Animação que pesa em todo quadro (18/12/2026):** a pausa em segundo plano (`pause-in-background`)
  só pausa animações CSS. `<animate>` de SVG (SMIL) e laços em `requestAnimationFrame` seguem rodando:
  um símbolo de avião sem uso refazia o layout na taxa do monitor com as Atividades abertas. Em keyframe,
  anime só `transform`/`opacity` (um `filter` ou `background-position` recalcula estilo e repinta a cada
  quadro). Laço em rAF: ligue só com a tela aberta e visível, limite a ~30–60 quadros/s (o dono usa 180 Hz)
  e escreva no estilo só quando o valor mudar.
- **CSP no `index.html` (18/12/2026):** script só do próprio app (mais WebAssembly e worklet em `blob:`).
  Nada de `onclick=`/`onload=` em HTML montado por string (use ouvinte, com captura se o evento não
  sobe, como o `load` dos avatares) e nada de `import('data:…')`, nem em teste. Imagem, mídia e conexão
  seguem abertas (sala em outro endereço, prévias de link).
- **`document.hidden` no app do PC (18/12/2026):** a janela usa `backgroundThrottling: false` (a voz não
  pode parar), e com isso o Chromium diz "visível" mesmo minimizado. O `main.cjs` manda `janela-visivel`
  (minimize/restore/hide/show) e `public/janela-visivel.js` faz `document.hidden`/`visibilityState`
  refletirem isso e dispara `visibilitychange`. Pause trabalho visual por `document.hidden`; voz e detector
  de fala nunca. No Wayland, minimizar pelo compositor só gera `blur` (sem `minimize`, `isMinimized()` fica
  falso; conferido num KWin virtual em 19/12/2026): lá só esconder pelo app conta. No Windows funciona.

- **Ler arquivo de dados com erro não é o mesmo que arquivo vazio.** Só `ENOENT` quer dizer "não
  existe"; qualquer outro erro tratado como vazio faz o próximo salvamento apagar os dados. Os
  arquivos de canais, sala e soundboard ilegíveis são guardados como `<nome>.ilegivel-<hora>`
  (`server/arquivo-ilegivel.js`) e o histórico de texto adia a limpeza.
- **Ao reconectar, nada do que passou chega sozinho.** Quem guarda estado no app (como o
  histórico em `appState.textMessages`) precisa buscar de novo no `connect`
  (`refreshTextAfterReconnect`).
- **Jogo novo com coins** entra em `atualizarMesas` (`server.js`), e estado preso a um canal precisa
  de um fim quando o canal é apagado (como `apostas.encerrarCanal`).

## 14. Checklist pra uma mudança

1. Ler a seção certa do `app.js`/`server.js` (tabela da §11) e seguir o estilo do redor.
2. Mexeu no servidor: validar entrada, pensar em app antigo e acrescentar caso no `m4`.
3. Rodar `npm test` (já inclui o `m4`).
4. Conferir na tela (`npm run app`, de preferência com dois apps num servidor local).
5. Atualizar o README (curto: só a lista "O que tem" e "Deu problema?") se mudou algo que o usuário vê, e este arquivo se
   mudou arquitetura, deploy, dados ou uma armadilha nova.
6. Pra lançar: versão no `package.json` + popup de novidades, commit sem `public/sounds/`,
   `npm run release` e/ou `npm run deploy:oracle` (tabela da §6).


### Migração de propriedade da 3.8.0

O deploy gera `OWNER_KEY` independente de `ADMIN_KEY` em `/etc/telinha/telinha.env`, sem
imprimir seu valor. Quem conhece a senha compartilhada antiga não pode assumir/recuperar
a propriedade. Não reutilize o valor antigo nessa chave nova.

O operador pode fornecer `/etc/telinha/owner-bootstrap.json` (root, 0600) contendo apenas
`permissionToken` do perfil confirmado. Com os serviços parados, o instalador executa
`scripts/configurar-dono.mjs`: verifica o HMAC contra `permissions.json`, vincula o dono,
preserva os cargos e apaga o pedido. UUID público/nome não são aceitos como comprovação.
O script não imprime a credencial; o arquivo nunca deve entrar no Git. O backup anterior
à migração precisa incluir `data/permissions.json` e `telinha/telinha.env`.


### Publicação 3.8.0 concluída em 26/10/2026

Código de release: `364043e`, tag [v3.8.0](https://github.com/Castzzz/Teletela/releases/tag/v3.8.0).
Node/SFU/Caddy ativos na VM; perfil do proprietário comprovado por HMAC e vinculado antes
do início do Node novo. Cargos e atribuições anteriores foram comparados ao backup e
preservados. API `get-channel-settings` e protocolo de propriedade v2 conferidos na sala.

Windows Setup/portátil, Linux AppImage/tar.gz, blockmap, `latest.yml`, `latest-linux.yml`
e APK publicados (8 arquivos), tamanhos/SHA256 verificados contra o GitHub. SHA512 dos
metadados Windows/Linux corresponde aos instaladores. APK 3.8.0/versionCode 5 usa a mesma
assinatura da 3.7.0. Ainda falta escuta dos microfones/teclados e teste físico no Android.

Backups íntegros antes/depois: `~/Teletela-backups/teletela-dados-2026-10-26_17-23-58.tar.gz`
e `~/Teletela-backups/teletela-dados-2026-10-26_17-37-35.tar.gz`. O segundo inclui a
propriedade e a chave exclusiva de recuperação; o pedido privado de migração foi removido.

### Publicação 3.9.0 concluída em 27/10/2026

Tag [v3.9.0](https://github.com/Castzzz/Teletela/releases/tag/v3.9.0), código `63d5d99`.
Microfones restaurados ao processamento da 3.7; música compartilhada e playlists
habilitadas na Oracle. SFU/Node/Caddy ativos; fontes extraídas como usuário telinha.
Node v24.22.1 e Caddy 2.11.7 preservados, FFmpeg 8.0.1/libopus e yt-dlp 2026.10.26 instalados.

Validação pública com faixa Spotify buscada no YouTube: dois ouvintes Electron receberam
áudio da mesma sala SFU na Oracle, ~49,99 pacotes/s e ~0,15% de correção de ritmo.
Corrigido o formato de `urls` ICE exigido pelo Pion. Canal temporário encerrado após o teste.

Publicados os oito artefatos: Windows Setup/portátil, Linux AppImage/tar.gz, blockmap,
`latest.yml`, `latest-linux.yml` e APK. SHA-256/tamanhos iguais ao GitHub; SHA-512 dos
metadados de atualização conferido contra os instaladores. APK 3.9.0/versionCode 6 mantém
a assinatura da 3.8.0. Assets de microfone/música nos pacotes equivalem aos arquivos testados.

Testes: 62 do runner, 78 de permissões/perfil, 15 de música, integração m4, Go com race,
áudio comparado ao grafo 3.7, controles/mute, celular/permissões na interface e bot pelo
SFU com STUN. A qualidade nos aparelhos reais deve ser conferida pelos amigos.
Backups antes e depois: `~/Teletela-backups/teletela-dados-2026-10-27_17-49-34.tar.gz` e
`~/Teletela-backups/teletela-dados-2026-10-27_18-01-25.tar.gz`. Segredos preservados na VM,
sons dos amigos fora do git. Resultado e histórico em TESTE-BOT-MUSICA.md (`notas/TESTE-BOT-MUSICA.md`, fora do git).

### Ajustes do cinema, música e dados após a conferência de 28/10/2026

A faixa do cinema usa itens horizontais com avatar, nome e indicadores de áudio/transmissão
em regiões separadas. A música fica ao lado e não entra no contador de pessoas. Avatares
continuam preservados ao mudar apenas a fala; tela cheia, temas e modo leve permanecem.
O painel do bot separa reprodução, busca, resultados e fila; controles são os mesmos.
Dados prontos rolam ao clicar e exibem o total em destaque, com histórico geral da sala.
Testar a interface desta branch contra servidor anterior não habilita os handlers novos:
para os dados funcionarem na sala oficial são necessários release do cliente e deploy do Node.

### Retomada do cinema, música e chat em 28/10/2026

Aberta ou recolhida, a faixa de participantes acompanha a interação com o vídeo. Ela some
ao tirar o mouse ou após 2,5 segundos parado. O toque a revela e o foco de teclado na faixa a mantém visível.
Os snapshots de música e de fala não reiniciam esse tempo. A fala fica na borda dos avatares.

A barra de ações fica acima do overlay de participantes. Na tela cheia nativa, o mesmo
`#stage-controls-bar` acompanha o alvo (`.video-tile` ou `#videos-grid`) e volta ao marcador
original ao sair, preservando os listeners. Guarda-se também uma referência à barra
para recuperá-la caso o vídeo em tela cheia seja removido ao parar de assistir.
Isso mantém o seletor de reações clicável;
no fallback CSS a barra permanece fixa embaixo. Não subir a camada de participantes acima
da barra: popovers filhos não conseguem escapar do contexto de empilhamento do pai.

`updateTextLayout()` usa `text-full` para canais de texto abertos e `text-with-stream`
quando existe transmissão. A prévia é o próprio `#stage-section` reduzido por CSS (arrastável
pela tela via `--stream-preview-left`/`--stream-preview-top`, sem reservar folga gigante no
final de `#chat-messages`): nenhum
vídeo, MediaStream, captura ou conexão é recriado ao mudar a conversa. O chat da call usa
a lateral e conserva a largura salva; o canal independente ocupa o centro. No celular,
a prévia fica acima do chat e abaixo da barra da call, escondendo-se com o teclado aberto.

A limpeza da busca de música incrementa uma revisão própria para ignorar respostas em
trânsito. Não reutilizar a revisão de áudio/canal: limpar resultados não deve reiniciar
a escuta. Botão **Limpar busca** e envio de campo vazio compartilham esse caminho.

Validação: `npm test`, suítes m1/m2/m3, `npm run test:mobile` e
`npm run test:music:call`. O último testa alvos de clique e arraste reais, faixa recolhida,
reações em tela cheia, chat central em PC/celular, continuidade do vídeo e do áudio,
limpeza de resposta atrasada e preservação da fila. APK de teste atualizado localmente.


### Câmera frontal/traseira e nome do dono (28/10/2026)

O celular agora tem **Virar** nos controles da call e **⋯ → Virar câmera**. A lógica de
captura está em `public/camera-source.js`, integrada ao fluxo de câmera em `app.js` e aos
controles de `mobile.js`. Mantém a MediaStream, troca apenas o vídeo com `replaceTrack`
nos emissores da câmera e conserva os peers de voz e transmissão de tela. Caso um emissor
recuse a substituição, reconecta apenas aquele envio de câmera. O fluxo inicial e o de
troca têm cancelamento por geração para não reabrir a câmera depois de sair/desligar.

Armadilha: alguns Androids encerram a lente antiga ao abrir a outra, ou exigem que a
captura antiga seja liberada. O `onended` da faixa antiga durante a troca não deve chamar
`stopCameraShare`; o controlador trata esse encerramento e a recuperação. Se a troca
falhar, mantém a captura antiga ou tenta reabri-la, sem mexer no microfone. Detalhes e
validação em [ANDROID.md](ANDROID.md#alternar-câmera-28102026).

A coroinha foi retirada do nome do proprietário na lista, na call e no cabeçalho do
perfil. O texto **Dono do servidor** continua nos detalhes do perfil; identidade,
propriedade e permissões não mudaram. Não transformar a retirada do selo numa alteração
de `isOwner`, `isAdmin` ou dos handlers do servidor.

### Publicação da 4.1.0 (28/10/2026)

Release pública [v4.1.0](https://github.com/Castzzz/Teletela/releases/tag/v4.1.0), código
`7f68864` integrado à main. Inclui Windows (Setup/Portátil), Linux (AppImage/tar.gz), APK
Android (4.1.0, código 8) e os manifests de atualização.

Servidor atualizado com backup anterior em
`~/Teletela-backups/teletela-dados-2026-10-28_19-42-14.tar.gz`. Node `v24.22.1` e Caddy
`2.11.7` foram mantidos, sem trocar versões de infraestrutura. Serviço Node, SFU e Caddy
ativos, saúde HTTP e hashes do código instalado conferidos. A assinatura do APK permanece
a mesma, permitindo atualizar a instalação anterior.

A pedido do dono, a bateria de testes já executada foi reaproveitada; na publicação foram
conferidos versão, build/lint, conteúdo dos pacotes, hashes/tamanhos e links de atualização.
Os artefatos foram gerados com `npm run dist -- --publish never` e `npm run build:android`.
O release foi preparado como rascunho, recebeu os oito arquivos e só depois foi publicado
como latest, com notas em português. Assim não houve uma versão pública com assets pela metade.

### Inicialização, busca e diagnóstico (30/10/2026, ainda sem publicação)

Branch `melhoria/inicializacao-busca-e-diagnostico`:

- `electron/autostart.cjs`: opção desligada por padrão em Configurações → Geral.
  Consulta o estado do sistema; Windows usa `get/setLoginItemSettings` e Linux usa
  `$XDG_CONFIG_HOME/autostart/telinha.desktop` (ou `~/.config/autostart`). AppImage aponta
  para `APPIMAGE`, nunca para o mount temporário. No desenvolvimento aponta para o Electron
  do sistema e `electron/main.cjs`. Portátil Windows mostra a limitação. Não depende do
  perfil nem do servidor e não entra na call. Mover o AppImage exige reativar a opção.
  A ponte aceita somente a interface instalada e a tela inicial, na frame principal.
- `public/message-search.js`: lupa no chat e cabeçalho móvel; texto, autor e data inicial
  (limite em UTC), sem diferença de acento/maiúscula. Busca por canal, páginas de 30 do mais
  novo para o antigo. “Ver contexto” mostra até três mensagens de cada lado, sem alterar
  o cache paginado do chat. Eventos `message-search` e `message-context` checam acesso
  no servidor antes de ler arquivos e compartilham limite de uma consulta por 700 ms/socket.
  Usa o JSONL consolidado (edições e exclusões aplicadas), inclusive além das 250 mensagens
  em memória, até a retenção existente de 50 mil/canal. O chat da call continua efêmero,
  limitado às 50 mensagens da call atual. Resultados são limpos ao perder acesso/desconectar.
  Não há migração de dados nem índice adicional; a leitura é síncrona, como a paginação
  existente, limitada ao canal escolhido.
- `public/transmission-diagnostics.js`: painel em Mais opções (⋯) no palco e em Configurações → Transmissão.
  `getStats()` a cada 2 segundos apenas com o painel aberto; tela, extras e câmera,
  envio/recepção P2P e SFU. Taxa usa delta de bytes de vídeo; recepção calcula perdas por
  intervalo, envio usa perda informada pelo destino. Codec RTX não é contado como vídeo.
  Dados ausentes ficam indisponíveis; reset de contador não gera valores negativos.
  No SFU mede apenas o trecho local↔SFU, não a conexão inteira entre os amigos.
  Não abre captura, muda bitrate nem coleta IP/candidatos.

Validação: `npm test` (62), suítes m1/m2/m3 + autostart/métricas (84), integração m4,
`node --test tests/message-search.test.js` e Electron do sistema executando
`tests/desktop-tools-browser.cjs` (autostart em diretório temporário, reabertura, busca além
 do cache, contexto, três temas/celular e envio/recepção WebRTC reais). A integração nativa
no Windows e o login real após reiniciar o PC ainda precisam de conferência nesse sistema.

Referências: [Electron: login items](https://www.electronjs.org/docs/latest/api/app#appsetloginitemsettingssettings-macos-windows),
[Desktop Entry: Exec](https://specifications.freedesktop.org/desktop-entry/latest/exec-variables.html),
[estatísticas WebRTC](https://www.w3.org/TR/webrtc-stats/).


#### Hyprland e janela única

A sessão local do dono usa Hyprland sem gerenciador XDG de autostart identificado.
Ao marcar a opção nessa sessão, o app também adiciona um bloco próprio `exec-once` em
`$XDG_CONFIG_HOME/hypr/hyprland.conf`, com backup inicial `.teletela-backup`. O comando
chama um script próprio `autostart/telinha-hyprland.sh`; os argumentos têm escape de shell.
A configuração e seus symlinks são preservados; desmarcar remove só esse bloco/script e
mantém alterações posteriores do usuário. Configuração padrão ausente é informada na tela.
Não dispara o aplicativo na hora: vale no próximo login. Outros ambientes usam apenas XDG.
O app usa `requestSingleInstanceLock` para que disparos duplicados foquem a janela aberta.

O teste de autostart cobre instalação/remoção, reativação sem duplicar blocos, symlink,
backup e execução de argumentos contendo espaços e caracteres especiais. O teste de
interface usa um `hyprland.conf` temporário e verifica a restauração exata ao desmarcar.
A configuração real deste PC não foi alterada nos testes.
Referência: [Hyprland: exec-once](https://wiki.hypr.land/0.53.0/Configuring/Keywords/).

### Experimento de personalização local (30/10/2026)

Branch `experimento/personalizacao-local`, derivada do commit das melhorias de
inicialização/busca/diagnóstico. Inicialmente a personalização ficou separada;
`main` permanece como estava. Sem release/deploy ou alteração de versão.

- `public/personalization.js` / `.css`: seção Personalização em Aparência, seis cores
  prontas, seletor de cor, fundo estático e intensidade de 5 a 30%. As cores claras são
  escurecidas até contraste mínimo de 4,5 com branco nos botões de destaque.
- Preferência `appearanceExperiment: { accent, wallpaper, intensity }` dentro do prefs
  local; não enviada ao servidor nem incluída no perfil compartilhado da conta. A branch
  sem esse módulo ignora a preferência, então alternar entre branches é reversível.
- PNG/JPG/WebP até 2 MB; decodificação local, redução para no máximo 1920×1080 e WebP.
  Apenas data URLs desses formatos, até 3 MB de texto, são aceitas ao restaurar preferências.
  Não aceita SVG, GIF, URL remota ou CSS arbitrário. Bitmap temporário é liberado.
- Usa tokens CSS existentes. Imagens ficam no fundo; cartões, configurações e controles
  preservam superfícies sólidas, sem adicionar blur ou animações. Restaurar remove apenas
  cor/fundo experimentais, sem tocar em tema, perfil, acesso ou volumes.
- Gravações são sequenciais; em falha de persistência restaura o estado anterior e avisa.
  A escolha de outro arquivo/remoção/restauração cancela uma decodificação anterior pendente.

Validação: `node --test tests/personalization.test.js` e Electron do sistema executando
`tests/personalization-browser.cjs`: cor, imagem local real, intensidade, reabertura,
três temas, falha de gravação, remoção e restauração com identidade/tema preservados.
Esse teste também repete os caminhos de inicialização automática, busca e vídeo WebRTC.
Todos os dados e a entrada de autostart desses testes ficam em diretórios temporários.

### Categorias, ordem, apelidos, download e ausentes (30/10/2026, teste local)

Branch `melhoria/categorias-apelidos-e-ausentes`, baseada nas melhorias anteriores. A
personalização foi integrada posteriormente a pedido do dono, sem release/deploy. Os dados antigos continuam
válidos: os canais começam nos grupos padrão até alguém organizar.

- `channel-extras.js` persiste `channel-extras.json` dentro de `TELINHA_DATA_DIR`, via
  arquivo temporário e rename, com rollback em memória quando a gravação falha. Contém
  `categories`, `placements` (`voice:<id>` / `text:<id>` → categoria/posição), `nicknames`
  (por `accessId` e `call:<id>` / `text:<id>`) e `afk: { channelId, minutes }`.
  Faz parte do backup da pasta data; foi incluído nos arquivos do instalador e do deploy.
- Categorias de voz/texto têm tipos separados. Os dois títulos padrão podem ser renomeados;
  os grupos personalizados podem ser criados, reordenados e apagados quando vazios.
  Os grupos padrão permanecem no começo de cada seção. Categorias não acrescentam ACL:
  o acesso continua por canal. Categorias que só contêm canais invisíveis não são enviadas
  a quem não vê nenhum deles, inclusive o dono. Listas de posições só incluem canais visíveis,
  numerados sem lacunas para não denunciar a quantidade de canais ocultos.
- `category-save`, `category-delete`, `category-move`, `channel-move` e `afk-settings`
  exigem `manageChannels`, com máximo de 30 operações por socket em 10 segundos.
  `channel-layout` comunica categorias/posições/ausentes e capacidade de gerenciamento.
  A ordem é compartilhada. Mover usa o ID de um canal anterior ou fim da categoria; não
  aceita destinos de outro tipo ou IDs ocultos. Posições relativas de canais ocultos são
  preservadas. As regras de acesso, senha e propriedade dos canais não mudam ao movê-los.
- `public/channel-organization.js` agrupa a lista existente sem perder seus listeners.
  A alça pontilhada permite arrastar antes de outro canal ou soltar no título de um grupo
  para colocar no final. Um clique abre os seletores de categoria/posição, também para
  teclado e celular. O controle no cabeçalho da lista abre nomes, categorias e ausentes.
  Recolhimento das categorias personalizadas fica local em `collapsedCategories`.
- `chat-nickname-get` / `chat-nickname-set` aceitam somente `scope: 'call'` no canal de voz
  atual e alteram somente o apelido da própria identidade (máximo 25 caracteres, até 10
  mudanças/10 s por socket). A opção **Trocar apelido neste chat** aparece no próprio perfil
  da call, no popup e no cartão ampliado, apenas enquanto está em voz. Não fica no compositor.
  O apelido vale nos participantes e no chat da call. Canais de texto usam o nome de perfil;
  valores antigos `text:<id>` ficam inativos e não podem mais ser consultados/alterados pelo protocolo do chat.
  As mensagens guardam `profileName` para identificar o nome original no tooltip e na busca.
  Histórico não é reescrito; o nome do perfil/conta permanece igual. Apagar o canal limpa
  seu apelido e posição; vazio volta ao nome do perfil. Conta opcional preserva o accessId,
  então usa o mesmo apelido nos aparelhos dessa identidade.
- Imagens da call e dos canais de texto têm **Baixar imagem**, inclusive na ampliação.
  As mesmas rotas recebem `download=1`, validam acesso e devolvem attachment com extensão
  da imagem; não há rota pública alternativa. Revogar acesso bloqueia o download mesmo
  para o dono. CORS permite o uso pela interface instalada; o nome é gerado pelo servidor.
- Ausentes começa desligado. Quem gerencia canais escolhe/cria um canal público sem senha,
  diferente do Geral, e um tempo de 5, 10, 15, 30 ou 60 minutos. A varredura acontece a cada
  10 s; fala, transmissão, câmera e assistir a uma transmissão mantêm a presença.
  `idle-activity` envia apenas atividade sim/não e a preferência, sem teclas ou coordenadas.
  Desktop Windows/X11 consulta `powerMonitor.getSystemIdleTime()` por IPC da interface local;
  Wayland e navegador usam interações dentro do Teletela. A tela explica essa diferença e
  permite desativar em Som (`afkEnabled`), útil ao jogar em silêncio fora da janela.
  Não altera a preferência salva de mute. Não retorna automaticamente ao canal anterior.
  O destino mantém todos mutados, inclusive dono e cargos administrativos, na entrada
  manual ou automática. `applyServerModeration` deriva `afkMuted` do canal atual e o inclui
  em `serverMuted`, sem gravar uma punição no perfil. Entrada, reentrada e atualizações
  bloqueiam microfone/fala; desmutar pela moderação e obter token SFU de voz como host
  nesse canal são negados. Mudar/desligar o destino reaplica o bloqueio aos presentes e
  envia `server-moderation`. A interface silencia o microfone ao entrar e explica o bloqueio;
  sair restaura o estado anterior do microfone, mantendo eventuais punições de moderação.
  `channel-state` e `server-moderation` compartilham `micOnBeforeAdminLock` para preservar
  a escolha durante bloqueios sobrepostos. A restauração reativa a faixa de áudio e
  comunica `isMicOn` ao servidor, sem alterar `prefs.micOn`.
- Ao vencer o tempo, o servidor encerra a participação anterior e emite `afk-move`; o
  cliente entra no destino pelo fluxo normal, que reconfere acesso/senha. Clientes antigos
  que não anunciam suporte via `idle-activity` não são movidos. Se o destino ganhar senha,
  ficar privado ou for apagado, a varredura para; apagar o canal desliga a configuração.

Validação: `npm test` (62), suítes m1/m2/m3 + busca (80), integração m4,
`node --test tests/channel-extras.test.js tests/channel-extras-store.test.js` (3),
e Electron do sistema executando `tests/channel-extras-browser.cjs`: duas pessoas, categorias,
ordem compartilhada por drag/drop e formulário, apelido preservado ao recarregar, download
real de PNG, movimento para Ausentes e interface nos três temas/em 390 px.

Referência para inatividade nativa: [Electron powerMonitor](https://www.electronjs.org/docs/latest/api/power-monitor#powermonitorgetsystemidletime).

As melhorias de categorias/apelidos/ausentes também foram integradas na branch
`experimento/personalizacao-local` para testar tudo junto. Depois, a pedido do dono,
a personalização também foi integrada na branch `melhoria/categorias-apelidos-e-ausentes`.
A `main` permanece sem essas mudanças.


#### Ajuste dos apelidos para voz

A pedido do dono, os apelidos passaram a existir só em voz. Mensagens antigas de texto não
são reescritas; novas mensagens de texto ignoram qualquer apelido de teste anteriormente
salvo. O perfil global/conta permanece igual. Com uma conversa de texto aberta durante a
call, clicar no próprio perfil continua alterando o apelido do canal de voz atual.

Conferido com servidor real (nega get/set para texto e ignora valor antigo) e duas janelas
Electron: menu do próprio participante, opção oculta no perfil alheio, cartão ampliado,
nome recebido pela outra pessoa e persistência ao recarregar/entrar na call novamente.
Criação/nomes/ordem das categorias exigem deploy do servidor; o desktop instalado também
precisa de release para receber a interface. O teste local usa servidor e interface novos.


### Atualizações reunidas (30/10/2026)

A pedido do dono, `experimento/personalizacao-local` foi integrada por fast-forward em
`melhoria/categorias-apelidos-e-ausentes`, que ficou selecionada para os testes de tudo junto.
Inclui inicialização com o PC, busca, diagnóstico de vídeo, categorias/ordenação, apelido
apenas na voz, downloads de imagens, ausentes e personalização. Nenhuma branch foi apagada;
a `main` não foi alterada e não houve push, release ou deploy.


### Publicação da 4.2.0 concluída (30/10/2026)

Release pública [v4.2.0](https://github.com/Castzzz/Teletela/releases/tag/v4.2.0), marcada como
latest e sem pré-release. A tag aponta para `b94a8350357847a153019399e7984a4f94b82c1c`,
integrado por fast-forward e enviado à `main`. Inclui as duas frentes reunidas, com
personalização, e o ajuste final de apelido somente na voz pelo próprio perfil.

- Desktop: Windows Setup/Portátil e Linux AppImage/tar.gz, `latest.yml`, `latest-linux.yml`
  e blockmap do Setup. APK Android 4.2.0, código 9, com a assinatura da 4.1.0 preservada.
- Pacotes gerados com `npm run dist -- --publish never` e `npm run build:android`. A release
  ficou em rascunho até os oito arquivos serem enviados e verificados; depois foi publicada
  como latest. Todos os tamanhos/SHA-256 no GitHub conferem com os arquivos locais. Os dois
  manifests têm versão 4.2.0, tamanhos/SHA-512 válidos e conteúdo público idêntico ao local.
- Pacotes Linux/Windows e APK contêm os módulos novos e os nove sons privados de entrada.
  `public/sounds/` continua fora do Git. Tar.gz validado; o executável Linux empacotado abriu
  a tela inicial e ativou/desativou autostart em configuração temporária do Hyprland.
- Validação: runner (62), testes adicionais incluindo permissões, identidade, busca,
  autostart, personalização e métricas (108), integração m4, interfaces de personalização
  e categorias com duas pessoas, build/lint Android e popup de novidades vindo da 4.1.0.
- Backups íntegros antes de alterar a VM: `~/Teletela-backups/teletela-dados-2026-10-30_20-00-49.tar.gz`
  e `~/Teletela-backups/teletela-dados-2026-10-30_20-05-14.tar.gz` (o segundo foi feito pelo deploy).
- Deploy com Node `v24.22.1` e Caddy `2.11.7` mantidos. Serviços Node, SFU e Caddy ativos;
  `/api/health` saudável. Versão instalada 4.2.0; hashes de `server.js`, `channel-extras.js`
  e `public/app.js` iguais aos locais. Segredos, propriedade, contas e dados preservados.

A `main` ficou selecionada após a publicação. As branches de desenvolvimento foram mantidas.


### Tempo diário por pessoa na call (30/10/2026)

Implementado na branch `melhoria/tempo-diario-na-call`, a partir da 4.2.0 publicada.
Publicado na 4.2.1 com autorização do dono. O contador individual passa de duração da entrada atual para
acumulado em voz no dia civil, com referência comum `America/Sao_Paulo` (Brasília).
O relógio de cada canal (`callStartedAt`) continua medindo a sessão ativa daquele canal.

- `daily-call-store.js`: acumula por `accessId`, com sessões vinculadas aos sockets. Soma
  somente enquanto ao menos uma sessão daquela identidade participa de uma call. Sair,
  trocar de canal, ser movido/removido e desconectar passam por `leaveCurrentChannel` e
  pausam o trecho. Entrar novamente retoma o total. Dois aparelhos da mesma conta/perfil
  contam a união dos intervalos, sem duplicar. Ausentes também é um canal de voz e conta.
- Persistência em `TELINHA_DATA_DIR/daily-call-time.json`, com `{ day, timeZone, totals }`.
  Os totais são milissegundos por identidade, somente do dia corrente, sem nomes ou canais.
  Gravação por arquivo temporário/rename, `0600`, ao entrar/sair, a cada 30 segundos e ao
  fechar o servidor/processo normalmente (inclusive servidor embutido no Electron).
  Reiniciar recupera o último total salvo sem somar o período em que o processo ficou fora.
  Uma interrupção forçada/SIGKILL pode perder os segundos desde o último checkpoint.
  O arquivo participa dos backups existentes da pasta data. Sem diretório, fica em memória.
- Ao mudar a data, descarta os acumulados anteriores. Sessões que continuam abertas
  passam a contar desde a primeira hora válida do novo dia; nenhum tempo de ontem vaza
  para hoje. `public/call-time.js` calcula as fronteiras pelo fuso, incluindo dias históricos
  com horário de verão. Leituras normais usam a janela já calculada, evitando converter
  o fuso para cada pessoa/destinatário durante grandes sequências de presença.
- `publicUser` inclui `dailyCallTime: { day, timeZone, elapsedMs, running, serverTime,
  dayEndsAt }` apenas enquanto aquele socket está em voz. A cada 30 segundos,
  `daily-call-times` atualiza `{ userId, time }` somente para quem pode ver o canal,
  inclusive respeitando canais invisíveis para o dono. Não aceita contadores do cliente.
  A presença de cada canal é calculada uma vez por broadcast e reutilizada entre
  destinatários autorizados; visibilidade e poderes continuam filtrados por destinatário.
- O cliente ancora os snapshots em `performance.now()`, independente do relógio/fuso do
  aparelho. Atualiza a cada segundo, zera localmente na virada mesmo sem outro pacote e
  congela quando a conexão cai. Trocar de canal/recarregar recebe o acumulado do servidor.
  Servidor antigo continua mostrando o contador da sessão anterior, como compatibilidade.
- `daily-call-store.js` foi incluído no instalador e no empacotamento do deploy. Servidor
  e clientes precisam de atualização para disponibilizar o contador novo aos amigos.

Validação: runner (62), m1/m2/m3 + tempo diário (87), testes específicos de calendário,
pausas, troca, aparelhos simultâneos, persistência/reinício, virada e saída do processo,
integração de servidor com privacidade e Electron real com duas pessoas. A conferência
visual cobre meia-noite sem novo pacote, pausa/retorno, troca, reabertura, três temas e
390 px. Todos os dados e relógios simulados desses testes são locais e temporários.

### Publicação da 4.2.1 concluída (30/10/2026)

Release pública [v4.2.1](https://github.com/Castzzz/Teletela/releases/tag/v4.2.1), marcada como
latest e sem pré-release. A tag aponta para `ae01ed6062d1ca70f4d0443a08f86bdcfde65d14`,
integrado por fast-forward e enviado à `main`.

- Oito arquivos publicados: Setup, Portátil, AppImage, tar.gz, blockmap do Setup,
  `latest.yml`, `latest-linux.yml` e APK Android 4.2.1/código 10. Assinatura do APK igual
  à 4.2.0. Tamanhos e SHA-256 de todos os arquivos no GitHub conferem com os locais;
  manifests públicos idênticos aos locais, com tamanhos e SHA-512 validados.
- Pacotes Windows/Linux e APK conferidos com os módulos novos e nove sons privados.
  Tar.gz íntegro. O executável Linux empacotado entrou numa call local e exibiu o
  acumulado diário. `public/sounds/` continua fora do Git.
- Validação final: runner (62), suíte adicional m1/m2/m3, contador diário, permissões e
  identidade (104), integração m4, interface Electron com duas pessoas, popup de novidades
  e build/lint Android. Todos passaram.
- Backups íntegros antes do deploy: `~/Teletela-backups/teletela-dados-2026-10-30_21-30-57.tar.gz`
  e `~/Teletela-backups/teletela-dados-2026-10-30_21-33-43.tar.gz` (automático do deploy).
- Servidor atualizado para 4.2.1, mantendo Node `v24.22.1` e Caddy `2.11.7`. Node, SFU e
  Caddy ativos; saúde pública confirmada. Hashes remotos de `server.js`,
  `daily-call-store.js`, `public/call-time.js` e `public/app.js` iguais aos locais.
  Persistência real confirmada com seis perfis, tempo acumulado, dia de Brasília correto
  e permissão `0600` em `daily-call-time.json`.

A `main` ficou selecionada após a publicação. As branches de desenvolvimento foram mantidas.


### Publicação da 4.3.0 concluída (31/10/2026)

Release e deploy solicitados explicitamente pelo dono.
[4.3.0 pública e marcada como mais recente](https://github.com/Castzzz/Teletela/releases/tag/v4.3.0),
sem pré-release; tag no commit `76648db1c4e62f09ce7aed9d1a2e703ffc0abf43`.

- Oito arquivos publicados: Setup, Portátil, AppImage, tar.gz, blockmap do Setup,
  `latest.yml`, `latest-linux.yml` e APK Android 4.3.0/código 11. Tamanhos e SHA-256
  conferidos com os locais; manifests públicos idênticos, com SHA-512 e tamanhos validados.
  Assinatura do APK preservada em relação à 4.2.1; permite instalar por cima.
- Pacotes Windows/Linux conferidos com os módulos novos e os sons privados.
  `public/sounds/` continua somente no disco e nos instaladores, fora do Git.
- Testes funcionais, integrações de contas/amigos, membros, canais e contador por canal,
  interfaces desktop/celular, popup de novidades e build/lint Android passaram. Captura
  Android validada em emulador, via P2P e SFU; validação em aparelhos físicos continua pendente.
- Backup íntegro anterior ao deploy:
  `~/Teletela-backups/teletela-dados-2026-10-31_14-25-47.tar.gz`.
  Backup íntegro posterior: `~/Teletela-backups/teletela-dados-2026-10-31_14-28-52.tar.gz`.
- Deploy concluído mantendo Node `v24.22.1` e Caddy `2.11.7`. Serviços Node, SFU, WARP
  e Caddy ativos; saúde pública confirmou quatro canais e três usuários reconectados.
  Nove arquivos importantes conferidos por hash entre o código local e a VM.
  Segredos, dono, três contas, um cargo e dezesseis membros preservados.
- Registros de desenvolvimento local anteriores são históricos.


### Publicação da 4.3.1 concluída (31/10/2026)

Release solicitada pelo dono, publicada como versão mais recente e sem pré-release:
[v4.3.1](https://github.com/Castzzz/Teletela/releases/tag/v4.3.1), no commit
`dbe34a8272a86f9269b306070948be9255401b71`, enviado à `main`.

- Janela desktop normal para a transmissão, tela cheia independente, cabeçalho integrado
  ao tema e barra flutuante. Controles somem após três segundos mesmo com foco ou mouse
  parado nos botões; fechar o player mantém a recepção na sala e não duplica o áudio.
- Oito arquivos publicados: Setup, Portátil, AppImage, tar.gz, blockmap, `latest.yml`,
  `latest-linux.yml` e APK Android 4.3.1/código 12. Tamanhos e SHA-256 no GitHub iguais
  aos locais. Manifests 4.3.1 conferidos com os tamanhos e SHA-512 dos instaladores.
- Player e versão conferidos nos pacotes Linux/Windows; interface conferida no APK.
  Sons privados presentes nos instaladores e fora do Git. Tar.gz íntegro. Certificado
  SHA-256 do APK igual ao da 4.3.0, permitindo instalar por cima.
- Validação: runner (62), m1/m2/m3 (79), dois clientes Electron com WebRTC real,
  tela cheia, áudio sem duplicação, foco/mouse parado, fechar/reabrir/parar de assistir,
  três temas e controles compactos. Popup novo e histórico já visto conferidos na tela;
  build e lint Android passaram.
- Sem deploy nesta atualização: nenhuma mudança no servidor ou no protocolo. O servidor
  permanece na 4.3.0; o player novo é específico do app desktop.

### Publicação da 4.3.3 concluída (05/11/2026)

Release solicitada pelo dono e publicada como mais recente, sem pré-release:
[v4.3.3](https://github.com/Castzzz/Teletela/releases/tag/v4.3.3), no commit
`a0e66a0edc7ea0267aaba6afd168e0ccf6a5861d`, enviado à `main`.

- Ausentes mantém todos mutados, inclusive o dono e administradores. Entrada manual e
  automática bloqueiam a captura; sair restaura o estado anterior do microfone. Bloqueios
  da moderação são preservados. O servidor também nega tentativas de desmutar e tokens
  SFU de publicação de voz no canal de Ausentes.
- Nove arquivos publicados: Setup, Portátil, AppImage, tar.gz, Flatpak, blockmap,
  `latest.yml`, `latest-linux.yml` e APK Android 4.3.3/código 13. Tamanhos e SHA-256
  conferidos com os arquivos locais; os manifests de atualização têm versão 4.3.3 e
  SHA-512/tamanhos corretos. Sons continuam nos pacotes e fora do Git.
- Flatpak experimental instalado e aberto no Wayland: interface 4.3.3, conexão ao
  servidor local, entrada mutada no Geral e popup de novidades conferidos. Captura de
  tela, áudio por aplicativo, jogos e atalhos no sandbox ainda exigem validação própria.
  Atualização manual por bundle; nenhum pacote foi publicado no Flathub.
- Validação: runner (62), integração de extras/cargos (16), interface de organização e
  Ausentes com movimentação automática e restauração de faixa de áudio, três temas e
  celular. Popup e código dos pacotes Linux/Windows conferidos; APK com build/lint,
  versão e interface verificados. Certificado Android de desenvolvimento preservado.
- Deploy com backup prévio em `~/Teletela-backups`, preservando Node v24.22.1 e Caddy
  2.11.7. Node/SFU/Caddy ativos; saúde pública saudável e interface 4.3.3 acessível.
  SHA-256 de `server.js`, `package.json`, `public/app.js` e `public/index.html`
  conferidos entre o código local e a VM. Segredos não foram exibidos nem versionados.


### Protótipo de presença e atividades (09/11/2026, local)

Branch `prototipo/presenca-e-atividades`, criada da `main` mantendo as alterações locais
anteriores de áudio. Sem release/deploy; versão permanece 4.3.3.

- `prefs.invisible` é uma preferência por aparelho. O handshake envia `invisible` antes
  de anunciar presença, evitando aparecer online na reconexão. `room-info.presenceVersion: 1`
  anuncia suporte e `update-presence: { invisible: boolean }` confirma mudanças por callback.
- Membros e Amigos só consideram sockets visíveis. Uma conta com outro aparelho visível
  continua online. O participante permanece na call e pode escrever/transmitir normalmente;
  o modo não promete ocultar essas ações nem impedir moderação.
- `publicUser` e eventos de atividade retornam `null` enquanto invisível. A linha offline
  de membros usa perfil persistido e ID de membro, sem expor o socket invisível.
- `update-activity` aceita `type` opcional: `playing`, `studying`, `working`, `watching`,
  `listening`, `custom`. Ausência mantém compatibilidade com jogos dos clientes antigos.
  ID, nome e início continuam validados; campos extras não são repassados.
- Atividade manual existe só nesta janela, funciona também em navegador/Android e tem
  prioridade sobre a detecção. Limpar retoma o jogo detectado, se compartilhamento estiver ligado.
  Invisível oculta ambas. A detecção idêntica não reconstrói os elementos da atividade;
  o relógio continua atualizando separadamente.
- Cliente antigo mostra nomes manuais com o prefixo antigo “Jogando”; publicar o cliente
  e o servidor juntos ao aprovar este protótipo. Servidor antigo não habilita invisibilidade.
- Verificações: `node --test tests/presence-activity.test.js tests/server-members.test.js tests/friends.test.js`
  e `electron tests/server-members-browser.cjs` para formulário, presença, temas e celular.


### Ajustes do protótipo de atividades e seletores (09/11/2026, local)

- Atividades prontas são aplicadas ao selecionar e não exigem descrição. O nome enviado
  é o próprio rótulo (“Estudando”); `activityLabel` evita repetir o prefixo. Somente `custom`
  pede texto. Conversão e rótulos ficam em `public/game-activity.js`, compartilhados com os testes.
- O perfil do rodapé abre `#profile-quick-menu` com atividade, invisibilidade e **Editar perfil**.
  No celular: **Você → Trocar atividade e presença**. O painel usa `popover`, fecha por
  clique fora/Escape/voltar no Android e acompanha as sobreposições de tela cheia.
  Os dois formulários usam a mesma lógica e sincronizam atividade e presença entre si.
- A regra global de `select` em `style.css` também estiliza `::picker(select)`, opções,
  destaque, seta e marca da seleção por tokens. Abrange todos os seletores da sala,
  inclusive os preenchidos dinamicamente. Preserva controles nativos, eventos e teclado,
  sem biblioteca ou cópia de opções em JavaScript. Uso de `appearance: base-select`
  conforme a [documentação do Chromium](https://developer.chrome.com/blog/a-customizable-select).
- O Electron do projeto suporta o seletor personalizável. Em navegador/WebView sem esse
  suporte, `@supports` mantém o controle nativo com as cores de texto/fundo disponíveis;
  o formato da lista pode continuar sendo definido pelo sistema. O laboratório de música
  em `scripts/music-lab/` é uma ferramenta separada da interface instalada.
- Sons da call: tudo passa por `playCallSound` (`app.js`). Em Configurações → Som, cada um escolhe
  separado, só pra si: `joinSoundChoice` e `leaveSoundChoice` (`standard` = toque de `public/avisos/chamada-*.wav`,
  `random`, número do áudio ou `off`) e `profileJoinSounds` (ouvir o som de entrada de quem tem um no perfil).
  A antiga `standardCallSounds` só é lida pra converter quem vem da 6.2.2 ou antes;
  `recordingSounds` toca `gravacao-*.wav` nos estados `gravando` e `salvando`/`perdida` do evento `gravacao`.
  Os toques são gerados por `scripts/sons-avisos.py`. Testes: `sons-call-browser.cjs` e `gravacao-browser.cjs`.
- No Vidro, `select option` precisa de `background: transparent`: sem isso herda o cinza do Clássico
  e tampa a lista. O Firefox não aceita `base-select` e abre a lista do sistema (só dá pra trocar as cores).
- `font: 600 .8rem inherit` é inválido e o navegador ignora a linha inteira; separe em `font-family`,
  `font-weight` e `font-size`.
- Conferência no Electron: todos os selects recebem `base-select`; listas de atividade
  abertas nos três temas, seleção por teclado, presets sem texto, texto personalizado,
  limpeza, menu rápido desktop/celular, edição do perfil e invisibilidade sincronizada.


### Redesign de canais, configurações e abertura (09/11/2026, protótipo)

- `electron/connect.html`, `connect.css` e `connect.js`: nova abertura com sala principal,
  amigos online e outro endereço recolhido no rodapé. Sem **Hospedar no meu PC**; removidos
  IPCs `launcher-host/open/copy`, inicialização local e ciclo de vida do túnel. O comando
  `npm start`, P2P e entrada por endereço continuam úteis no desenvolvimento.
- `launcher-preview` só aceita a página exata do início. `electron/launcher-preview.cjs`
  usa a sessão salva da sala oficial, consulta HTTP sem abrir socket e não anuncia presença.
  Atualiza a cada 30 s com a página visível; cache de consulta por 10 s. Estados de sessão
  expirada, falta de conta, servidor antigo, ninguém online e falha de rede têm mensagens próprias.
  A entrada continua disponível se a prévia falhar.
- `GET /api/launcher/friends` exige `Authorization: Bearer <sessão de conta>` e membro
  autorizado na sala, como o handshake da conta. Só retorna amigos online com amizade aceita da própria conta,
  sem canal, atividade, credenciais ou perfil completo; presença respeita invisibilidade.
- `GET /api/launcher/friend-avatar/:accountId` exige a mesma sessão e amizade aceita.
  Respostas privadas e sem cache HTTP. O processo principal baixa fotos da origem fixa
  (sem seguir redirecionamentos), recorta conforme o enquadramento salvo, reduz para PNG de 80×80 e devolve só a miniatura ao início.
  Até oito amigos são mostrados, com iniciais se a imagem faltar; mais amigos aparecem no contador.
  O cache em memória guarda até 16 miniaturas e separa sessões. Nenhum dado novo em disco.
- `public/redesign.css` e `renderChannelsTree/renderTextChannels`: ícones SVG consistentes,
  nomes com até duas linhas, contexto de Ausentes/Restrito abaixo e ações ao passar mouse/focar.
  Categorias, permissões, ordenação e canais privados preservados.
- `public/settings-layout.js`: agrupa a navegação e recolhe explicações estáticas não interativas
  em **Como funciona**. Perfil/admin e mensagens dinâmicas de erro/estado continuam visíveis.
  O cadastro manual de jogos fica em **Adicionar um jogo não reconhecido**. Modo invisível
  mantém o aviso curto de que a call continua visível; a explicação completa continua acessível.
- Requer release para a interface instalada e deploy para a prévia HTTP. Sem publicação
  nesta etapa. No servidor antigo, o app oferece entrar normalmente e explica que a prévia
  virá com a atualização. Sem conexão, não reutiliza amigos como se estivessem online.
- Testes: `tests/launcher-preview.test.js`, `tests/cinema-music-connect-browser.cjs`,
  `tests/server-members-browser.cjs`, canais/permissões e regressões móveis.


Validação desta etapa: runner 62/62 e regressões de servidor/mídia/contas/atividades 87/87
(`--test-concurrency=1`), além das interfaces de início, canais, configurações, três temas e
celular. Uma execução paralela do teste antigo de desconexão rápida falhou no prazo de
convergência; o mesmo teste passou isolado e na execução sequencial, sem mudança no protocolo.
Capturas de teste em `/tmp/teletela-inicio-*.png`, `/tmp/teletela-canais-redesign.png` e
`/tmp/teletela-config-*-redesign.png` usam dados locais de exemplo.



### Avisos gerais, bugs e ideias e abas das configurações (27/12/2026)

- **Avisos gerais:** `server/aviso-geral.js` guarda até 3 avisos em `avisos-gerais.json` (lista de `{ id, tipo, texto, em, ate, criadoEm }`).
  O dono publica com `aviso-geral-publicar` e tira com `aviso-geral-tirar: { id }`; todo mundo recebe `avisos-gerais`
  (`{ agora, lista }`) e, ao entrar, o campo `avisosGerais` do `room-info` (a chave não existe em servidor antigo). Os tempos
  sobem em minutos a partir de agora e o `agora` do servidor desce junto, pra contagem não depender do relógio de cada PC.
  Atualização é uma só: a nova troca a anterior e não gasta vaga.
- Tipo `atualizacao` some sozinho quando o servidor volta (com a hora passada ou até 15 min antes dela, ou sem hora marcada)
  e, se ninguém reiniciar, 1 h depois da hora. Tipo `aviso` dura o que o dono escolher.
- `public/aviso-geral.js`/`.css`: a faixa mede a própria altura em `--aviso-h`, e o `.app-layout` desconta (também no celular),
  então nada fica tapado. Em tela cheia ela vira `popover` por 14 s, porque só o que está na camada de cima aparece.
  Fechar vale por aviso e por fase: quem fechou cedo vê de novo nos 2 minutos finais. App antigo ignora tudo isso.
  A faixa mostra um por vez (atualização primeiro) e o ícone na barra de cima abre a lista com todos; abrir marca como lidos.
- **Bugs e ideias:** `server/sugestoes.js` guarda em `sugestoes.json` (até 500; cheia, sai a mais antiga já resolvida).
  Eventos `sugestao-enviar`, `sugestoes-lista`, `sugestao-marcar` e `sugestao-apagar`. Cada pessoa recebe só as próprias; todas,
  só o dono e quem tem a permissão `readFeedback`. `sugestoes-mudou` não leva o texto: cada app busca de novo o que pode ver.
- **Foto e vídeo nos avisos e relatos:** `server/midia.js` (`Midias`) guarda em `avisos-midia/` (até 200 MB) e `sugestoes-midia/` (até 1 GB,
  fora do backup do PC). O item leva `midia: { file, mime, width, height, spoiler }`; o arquivo some junto com o item. Saem por
  `/api/aviso-midia/` (quem está na sala) e `/api/sugestao-midia/` (quem mandou e quem tem `readFeedback`), com `?access=`.
- **Fotos (6.2):** `public/imagens.js` tem o visualizador com zoom e o menu do botão direito (copiar, baixar), pra call, canais, privado, avisos e relatos. O visualizador é um `<dialog>` modal, porque a conversa privada também é e taparia qualquer `z-index`; pelo mesmo motivo o menu é um popover posto dentro do dialog da foto, e o "Copiada!" sai no próprio botão. A área de transferência só aceita PNG: o resto é convertido, e do GIF vai o primeiro quadro. O link da foto leva a chave da sala, então não existe "copiar link". Teste: `tests/fotos-chat-browser.cjs`.
- **Spoiler:** `public/spoiler.js` é usado pelo app e pelo servidor. No texto é `||trecho||`; na foto, vídeo ou arquivo é `spoiler: true` em
  `image`/`attachment`. Todo lugar que mostra o texto **fora** da mensagem (notificação, resposta, busca) passa por `semSpoiler`, e todo
  corte de texto por `cortarTexto`, senão o começo do trecho vaza. `room-info.spoiler` diz se o servidor guarda a marca; app até a 6.1.2 mostra tudo aberto.
- **Configurações:** o grupo SERVIDOR tem uma aba por assunto: Servidor (dono, imagem, senha), Avisos e Coins (só o dono)
  e Cargos e acesso (quem recebe `directory`). A aba Geral junta iniciar com o PC, modo leve, animações e aceleração.
  A ordem do menu fica em `settings-layout.js`; aba nova precisa entrar na lista de lá e, no celular, ganhar uma linha em
  `#mobile-profile-page`.
- **Armadilha:** `bichoPronto`, `tempoBicho` e `qtdBicho` precisam do estado da fazenda (nível do cercado, árvore, Dia da
  Bicharada). Sem ele a conta sai com o tempo cheio e o balão do campo aparecia minutos depois do painel. Tem teste.

### Presença completa e imagem do servidor (09/11/2026, protótipo)

- `public/presence.js` compartilha estados/rótulos com servidor e interface. `prefs.presence`
  guarda `online`, `away`, `dnd` ou `offline` por aparelho; `prefs.invisible` antigo migra para
  Offline e continua atualizado para compatibilidade. O handshake aceita `presence`; clientes
  antigos ainda podem enviar `invisible`. `room-info.presenceVersion` passa a **2**.
- `update-presence: { status }` valida a escolha e tem limite de alterações. `presence-state`
  devolve `{ presence, selected, automatic }`; `user-presence-updated` atualiza os indicadores
  dos participantes autorizados sem reconstruir a mídia. Metadados de membros/amigos e a
  prévia HTTP incluem `presence`, preservando o booleano `online` dos clientes antigos.
- Online é o modo automático. Cinco minutos sem atividade marcam Ausente, mesmo fora da
  call. Fala, transmissão ou assistir mantêm a presença ativa; o canal de Ausentes também
  marca ausência. Atividade ou saída desse canal restaura Online. Ausente, DND e Offline
  manuais têm prioridade e não são trocados pela automação.
- O sinal `idle-activity` usa a interação no app e, no desktop compatível, o tempo de
  inatividade do PC via [powerMonitor](https://www.electronjs.org/docs/latest/api/power-monitor).
  O guard existente retorna `null` no Wayland; nesse caso, navegador e Android, a referência
  é a interação no Teletela. A varredura reaproveita o timer de 10 s do AFK. `sweepPresence`
  permite verificar os tempos nos testes sem esperar cinco minutos reais.
- A escolha segue por aparelho. Na presença pública da mesma identidade, Não perturbe
  tem prioridade, depois Online, Ausente e Offline. Um aparelho Offline não oculta outro
  conectado. Nenhum status concede permissões ou esconde participantes da call.
- DND bloqueia avisos de entrada/saída e notificações/toasts de menções. Mensagens,
  indicadores de não lidas e áudio de voz/música continuam; sons de botões e prévias manuais
  continuam disponíveis. O teste de interface confirma mensagem recebida sem notificação
  e notificação voltando após escolher Online.
- `Colheita Fartus` substitui Sala da turma. `channel-extras.json` ganha `server.icon`
  (PNG/JPG/WebP em data URI) e `server.iconVersion`. A gravação usa a mesma transação atômica
  das categorias e restaura o estado anterior se falhar. Backups já incluem esse arquivo;
  senha, identidade e segredos do servidor não mudam.
- `server-icon-set: { icon }` exige `manageServer` e valida assinatura/tamanho (até 512 KB
  após conversão). A interface aceita arquivos até 2 MB, recorta no centro e converte para
  PNG 256×256 antes de enviar. `brandingVersion: 1` anuncia suporte no `room-info`;
  `server-info` anuncia a nova versão após salvar.
- `/api/server-info` e `/api/server-icon` expõem apenas o nome/imagem públicos, inclusive
  para a abertura sem conta; não incluem membros, canais ou dados de autenticação.
  `launcher-preview.cjs` consulta a marca em paralelo aos amigos, gera miniatura e reutiliza
  o cache. A prévia dos amigos também mostra os indicadores amarelo/vermelho.
- Interface: seletores no perfil rápido e configurações, cores em membros/amigos/call,
  nome completo no tooltip do dock, navegação das configurações sem faixas cinzas.
- Testes novos: `tests/presence-status.test.js` e `tests/server-branding.test.js`; regressões
  de membros/amigos/início e teste de imagem por upload na interface. Sem release/deploy.
  A criação/adição dos futuros servidores permanece somente em Ideias futuras (`notas/IDEIAS-FUTURAS.md`, fora do git).


Validação da presença/imagem: runner 62/62, regressões 93/93, integração m4 de canais/chat,
interface de permissões e regressão móvel. A interface confirma cores compartilhadas entre
membros e dock, menção recebida silenciosamente em DND, aviso restaurado em Online,
upload de PNG pelo seletor de arquivo e restauração do ícone. As capturas de `/tmp` usam
perfis/arquivos de teste; os dados da sala oficial não foram alterados.


### Ajustes finais: avatares do chat, teste de mic e largura de Membros (09/11/2026, local)

- Mensagens novas incluem `authorMemberId` e `userAvatarCrop`, preenchidos pelo servidor.
  O ID temporário do socket continua para compatibilidade, mas o cliente usa a rota
  autenticada `/api/member-avatar/:memberId?access=...` para a foto do autor. O histórico,
  paginação, busca, contexto e mensagens fixadas recebem metadados atuais ao serem lidos;
  edições/reações também mantêm a referência. Não há base64 de imagem em cada mensagem.
- `member-avatar-store.js` conserva a última imagem/recorte dos visitantes e ajuda a localizar
  autores de mensagens antigas. Novas referências usam a identidade autenticada; antigas
  usam a conta/perfil conhecido e só associam índices sem ambiguidade. Quando nunca houve
  foto salva, é preciso o autor voltar com o perfil; não é possível reconstruir a imagem perdida.
- `member-avatars/` guarda um JSON por identidade, com troca atômica e remoção registrada,
  preservando os bytes do GIF (sem converter a animação). Limites: 15 MB por arquivo, 256 MB
  no conjunto e cache de mídia em memória até 32 MB. Não usa nomes de arquivo do cliente.
  Perfil sem mudança não regrava. Em falha de gravação, o arquivo anterior é mantido e há
  aviso no log; contas continuam com o perfil persistido em `accounts.json`. Somente uma
  conexão válida da sala pode ler as imagens; a chave de uma conexão encerrada não funciona.
- O novo módulo consta nos arquivos do instalador e na preparação do deploy. O backup já
  inclui a pasta dentro de `data/`; não houve mudança nos segredos nem nos arquivos de voz.
- `public/microphone-test.js` abre captura própria usando as mesmas restrições, RNNoise/ganho
  da voz. Não usa `AudioManager.acquireMicrophoneStream`, que pertenceria à call. Grava 4 s,
  encerra a captura e depois reproduz com a saída escolhida e volume geral; não publica faixa
  no Socket.IO/P2P/SFU. Ganho muda durante a gravação; trocar dispositivo/filtro cancela o teste.
  Parar, trocar de aba, fechar/minimizar ou sair da página encerra os recursos, inclusive uma
  permissão que termine de abrir depois do cancelamento. O antigo medidor restrito à call foi
  substituído pelo teste independente; a indicação de fala nos avatares continua.
- `membersWidth` é uma preferência local (180–420 px, padrão 224). A alça esquerda usa o
  mesmo controle de arraste/teclado das laterais, atualiza `aria-valuenow`, salva e restaura
  com duplo clique. Limita a largura ao espaço disponível, preservando 280 px para o centro;
  o deslocamento do miniplayer usa `--members-width`. No painel móvel a largura é responsiva
  e a alça fica escondida, sem aplicar uma largura desktop maior que a tela.
- Testes: `node --test tests/message-avatars.test.js` verifica persistência após reinício,
  GIF/recorte, identidade preenchida pelo servidor, chave expirada e falha de gravação;
  `electron tests/final-adjustments-browser.cjs` verifica imagens carregadas no histórico
  offline, arraste/teclado/persistência, gravação e reprodução reais, permissão negada/tardia,
  fechamento e preservação do mute da call. Conferidos desktop, três temas e celular.
- Validação: runner 62/62, regressões 95/95, integração m4 e interfaces de membros, microfone
  e navegação móvel. Sem release/deploy; a versão continua 4.3.3 até preparar a publicação.


### Publicação e deploy da 4.4.0 concluídos (09/11/2026)

Autorizados pelo dono, sem repetir os testes já concluídos (runner 62/62, regressões
95/95 e interfaces). Integração do protótipo por avanço direto na `main`, publicada no
commit `a97a81602154ba5338bc5143609df07034dae9e3`, tag
[v4.4.0](https://github.com/Castzzz/Teletela/releases/tag/v4.4.0), sem rascunho/pré-release
e marcada como versão mais recente.

- `npm run release` gerou e publicou Windows Setup/Portátil, AppImage, tar.gz, blockmap
  e manifests de atualização. Flatpak experimental e APK de teste foram gerados e anexados;
  Android passa a 4.4.0/código 14, preservando assinatura. O build Android pulou `lintDebug`
  por pedido de não repetir verificações; não houve nova execução de suítes de teste.
- Nove arquivos confirmados como enviados: tamanhos e SHA-256 do GitHub iguais aos locais;
  `latest.yml` e `latest-linux.yml` apontam para 4.4.0, com tamanhos/SHA-512 conferidos.
  Os sons estão nos pacotes e continuam fora do Git. Código enviado à `main` e à branch
  `prototipo/presenca-e-atividades`, preservada para referência.
- Deploy com Node v24.22.1 e Caddy 2.11.7 preservados. Backup anterior íntegro:
  `~/Teletela-backups/teletela-dados-2026-11-09_17-39-42.tar.gz` (26 MB).
  Node/SFU/Caddy ativos e `/api/health` público com `status: ok` após a instalação.
  SHA-256 de `server.js`, `package.json`, `public/app.js`, `public/index.html` e
  `member-avatar-store.js` iguais entre a VM e o código publicado. Segredos preservados.

### Revisão das mensagens privadas e fotos (09/11/2026, local)

- `publicUser` inclui `memberId`, já disponível na lista de membros, para deduplicar as
  sugestões pela identidade. Homônimos aparecem separadamente com foto/iniciais.
- Ao escolher destinatário de `/w` ou `/whisper` (também após `/t`), o campo usa
  `@nome#identificador` com os oito primeiros caracteres do membro. O servidor resolve
  somente candidatos autorizados no canal e recusa qualquer ambiguidade, inclusive
  colisão do identificador curto. Nomes sem sufixo continuam aceitos quando únicos.
- `friends-state` inclui `avatarV` e `avatarCrop` para amigos e pedidos. A aba Amigos
  usa `imageCropStyle` numa janela de recorte, preservando GIF e o indicador de presença.
- Regressões: `node --test tests/chat-mentions.test.js tests/friends.test.js
  tests/launcher-preview.test.js` e Electron do sistema com
  `tests/chat-mentions-browser.cjs` / `tests/controls-friends-browser.cjs`.

### Publicação da 4.5.0 (09/11/2026)

- Código `7b3ceab`, integrado por avanço direto à `main`, com tag `v4.5.0` no mesmo commit.
  Release pública marcada como latest, sem pré-release; nove arquivos publicados para
  Windows, Linux, Flatpak experimental e Android 4.5.0/código 15.
- Tamanhos e SHA-256 dos nove downloads conferem com os arquivos locais; SHA-512 dos
  metadados `latest.yml` / `latest-linux.yml` corresponde aos instaladores.
- Deploy Oracle concluído; Node, SFU e Caddy ativos, saúde pública OK e SHA-256 do
  `server.js` instalado igual ao código local. Backup anterior preservado em
  `~/Teletela-backups/teletela-dados-2026-11-09_21-30-36.tar.gz`.
- Nenhum teste foi repetido, conforme pedido. Android compilado com `-x lintDebug`;
  identificadores e assinatura existentes preservados. As verificações desta publicação
  ficaram na integridade dos artefatos, versão instalada e saúde dos serviços.


### Investigação de glitches ao assistir (10/11/2026, local)

- `sfu/main.go` remove as extensões RTP do host antes do repasse e gera TWCC por conexão
  de saída com `ConfigureTWCCHeaderExtensionSender`. `TrackLocalStaticRTP` troca SSRC/PT,
  mas não traduz MID/TWCC de uma conexão para outra. Nunca reutilizar os metadados do host
  cegamente nos espectadores. Sequência RTP, timestamps e mídia continuam preservados.
- Regressões em `sfu/main_test.go`: extensões, pacotes fora de ordem, volta da sequência,
  descarte de pacote malformado e continuidade dos demais espectadores. `go test -race ./sfu`
  e runner 62/62 passaram. `TEST_SFU=1 npm run test:stream:ui` permite a checagem visual com
  SFU local compilado em `.cache/music-lab/music-sfu`; checagem concluída com reprodução,
  tela cheia, três temas e fechamento/reabertura funcionando.
- Consulta somente de leitura à VM não indicou falta de memória/carga alta naquele instante.
  Causa do relato do espectador ainda não confirmada. Evidências e limites em
  DIAGNOSTICO-TRANSMISSOES.md (`notas/DIAGNOSTICO-TRANSMISSOES.md`, fora do git). Exige somente deploy do SFU;
  nenhum deploy/release realizado nesta etapa.

### Análise de travamentos em 1080p60/1440p60 (11/11/2026)

Inspeção somente de leitura encontrou 493 descartes acumulados no socket UDP do SFU,
com buffer de recepção de apenas 208 KiB, compartilhado pelas salas. Os contadores não
cresceram durante a consulta; não foi comprovada relação temporal com o relato. A VM
estava com carga baixa e cerca de 10,9 GB de RAM disponível. O SFU repassa uma única
faixa VP8, sem adaptação à banda de cada espectador; TWCC e NACK não substituem um
controlador de banda. Evidências, limites e ordem recomendada de correção/medição em
DIAGNOSTICO-TRANSMISSOES.md (`notas/DIAGNOSTICO-TRANSMISSOES.md`, fora do git).
Nenhum ajuste de mídia, release ou deploy nesta análise.

### Buffer de recepção do SFU (11/11/2026, ajuste local)

`setupWebRTC` solicita 4 MiB via `UDPConn.SetReadBuffer` antes de entregar o socket ao
ICE mux. O buffer é único para todas as salas, não por espectador. Falha no ajuste gera
aviso e preserva a inicialização com o padrão do sistema; sucesso registra o tamanho
solicitado, sem presumir que o kernel concedeu esse valor. O limite da VM consultada,
`net.core.rmem_max=4194304`, já permite a solicitação; não é necessário mudar o sysctl
global. No Linux, `ss` informa o valor dobrado para contabilização interna: o teste local
confirmou `rb8388608` (8 MiB), comparado aos `rb212992` observados na VM antes do ajuste.

Ao aplicar, conferir `sudo ss -uanmp 'sport = :50000'` e comparar o crescimento de `d`
durante transmissões reais. O buffer absorve rajadas, sem impor espera para enchê-lo;
congestionamento sustentado ainda pode aumentar a fila/latência e exige investigar banda
e adaptação. Exige deploy do SFU; não precisa de release do aplicativo. Nenhum deploy
realizado nesta etapa.

### Deploy do SFU com buffer maior (11/11/2026, 15:58 de Brasília)

Autorizado pelo dono. Atualização direcionada ao binário do SFU para preservar as outras
alterações locais pendentes; não foi usado o instalador completo. Inclui o buffer maior e
a correção anterior de extensões RTP/TWCC já testada. Apenas `telinha-sfu` foi reiniciado;
Node, Caddy, interface servida, dependências e configuração da VM foram preservados.

- Backup prévio íntegro: `~/Teletela-backups/teletela-dados-2026-11-11_15-58-18.tar.gz`
  (39 MB, `gzip -t` passou). A primeira tentativa foi descartada por mudança de arquivo
  durante a leitura; a segunda concluiu normalmente.
- Compilação `linux/arm64`, substituição atômica do binário, com cópia anterior em
  `/opt/telinha/bin/telinha-sfu.rollback.B562tm`. SHA-256 local/enviado/instalado:
  `834d67c8c22f3bb6b2a2251f29f86fb247aee96b6628bb2fd5f093263a354ad6`.
- `ss` na VM confirmou `rb8388608` (8 MiB), comparado aos 208 KiB anteriores, e zero
  descartes desde o reinício nas consultas iniciais. Esse contador recomeça no socket
  novo: não comprova resolução do problema sob carga.
- Node/SFU/Caddy ativos; `/api/health` e `/sfu/health` públicos saudáveis. Os clientes
  reconectaram e as cinco salas de voz voltaram. Sem release do aplicativo; os testes
  concluídos na preparação foram aproveitados.


### Publicação da 4.5.1 (13/11/2026)

- Release pública [v4.5.1](https://github.com/Castzzz/Teletela/releases/tag/v4.5.1),
  marcada como mais recente, sem rascunho/pré-release. Tag no commit `4c98a99`.
- Nove arquivos publicados: Setup/Portátil Windows, AppImage, tar.gz, Flatpak experimental,
  APK Android 4.5.1/código 16, blockmap e os dois metadados de atualização automática.
  Tamanhos e SHA-256 de todos os downloads conferem com os arquivos locais; SHA-512 dos
  metadados confere com os instaladores. Bundle Flatpak aplicado em repositório temporário
  para conferir a versão interna; tar.gz e interface Android também conferidos.
- Sons locais conferidos nos pacotes desktop/Android e preservados fora do Git.
  Popup da 4.5.1 conferido visualmente no Electron. Testes de ontem aproveitados a pedido
  do dono, sem repetir suítes; Android compilado com `-x lintDebug`.
- Deploy completo Oracle concluído, mantendo Node v26.13.0 e Caddy 2.11.9.
  `telinha-server`, `telinha-sfu` e Caddy ativos; `/api/health` e `/sfu/health` públicos OK,
  com clientes reconectados. SHA-256 de `server.js`, `public/app.js` e `public/index.html`
  na VM iguais aos arquivos locais; versão instalada 4.5.1. Buffer UDP do SFU continua
  `rb8388608`, sem descartes na consulta inicial (não comprova comportamento sob carga).
- Backup anterior ao deploy íntegro em
  `~/Teletela-backups/teletela-dados-2026-11-13_10-55-11.tar.gz` (`gzip -t` passou).
  O reinício do Node aguardou o limite de encerramento de 90 segundos do systemd;
  houve indisponibilidade HTTP temporária nesse intervalo. Segredos preservados na VM.


### Publicação da 4.6.0 (14/11/2026)

Publicação de release e deploy autorizada pelo dono para disponibilizar Assistir juntos
e corrigir o download da extensão na sala oficial. Inclui as alterações locais de
volume das transmissões até 300% e a compatibilidade do extrator de música do YouTube.
Popup de novidades atualizado; Android 4.6.0/código 17.

- `npm test`: 62 testes passaram; regressões m1/m2/m3: 81 testes passaram.
- Integração de canais/admin e 12 testes de fontes de música/segurança passaram.
- Electron: janela de transmissão e amplitude real de 50–300% passaram; popup 4.6.0
  e painel Assistir juntos conferidos visualmente.
- Verificação local da sessão, código de uso único, autenticação, sincronização via HTTP,
  ZIP com oito arquivos e revogação ao sair passou. Não valida reprodução real na Netflix.

- Release pública marcada como mais recente, sem rascunho/pré-release, tag no commit
  `10ccc66`. Dez arquivos: Setup/Portátil Windows, AppImage, tar.gz, Flatpak experimental,
  APK Android 4.6.0/código 17, ZIP da extensão, blockmap e dois metadados do updater.
  Tamanhos e SHA-256 publicados conferem; metadados públicos e SHA-512 dos instaladores
  conferem. Versão interna do tar.gz/Flatpak e interface do APK conferidas.
- Sons locais presentes nos pacotes e preservados fora do Git. Android compilado com lint.
- Deploy Oracle completo preservou Node v26.13.0 e Caddy 2.11.9. Serviços ativos;
  `/api/health` e `/sfu/health` saudáveis, com clientes reconectados. Versão instalada
  4.6.0 e hashes de servidor/interface iguais ao código local.
- `GET /api/watch-together/extension.zip` público retorna HTTP 200, ZIP e attachment;
  SHA-256 idêntico ao pacote local. Corrige o `Cannot GET` da versão anterior no servidor.
- Backup prévio íntegro: `~/Teletela-backups/teletela-dados-2026-11-14_12-55-42.tar.gz`
  (`gzip -t` passou). Segredos preservados na VM.


### Firefox na extensão 0.2.0 — adaptação local (14/11/2026)

Solicitada pelo dono após a publicação da 4.6.0. O mesmo pacote passa a carregar em
Firefox 140+ e Chromium 121+, sem mudar o protocolo nem exigir mudança no servidor.
A instalação Firefox usa `about:debugging#/runtime/this-firefox` e o `manifest.json`
extraído; é temporária até fechar/reiniciar o navegador. Instalação permanente ainda
depende de assinatura pela Mozilla. Não desativar a verificação de assinatura.

- Firefox 159.0.1 no Linux, em perfil descartável via Selenium/geckodriver: manifesto
  instalado, background ativo, popup aberto, autorização do host e pareamento local
  passaram. O teste acionou a conexão pela API do popup após conceder a permissão,
  sem automatizar o clique final do formulário dentro do painel.
- Content script instalado em aba YouTube enviou play, pausa e avanço de um WebM
  de teste para o servidor local; desconexão passou. Isso não valida anúncios,
  dois participantes sincronizados nem episódio real da Netflix.
- `npm test`: 62 testes passaram. `node --test tests/watch-extension.test.js`: dois
  testes passaram para namespaces `browser`/`chrome`, sem exposição do token ao popup,
  bloqueio de abas não selecionadas e desconexão.
- Pacote local gerado com `npm run watch:extension`; instruções no painel, README e
  LEIA-ME atualizadas. Naquela etapa ainda sem nova release/deploy; o deploy direcionado
  autorizado posteriormente está registrado abaixo.


### Download público da extensão Firefox 0.2.0 (14/11/2026)

Atualização do servidor autorizada pelo dono. Publicados somente os oito arquivos de
`public/watch-extension/` e `public/watch-together.js` (instruções no site). A rota do
ZIP lê os arquivos a cada requisição; não foi necessário reiniciar Node, SFU ou Caddy.
A pasta da extensão foi trocada atomicamente, com cópia do código anterior em
`/opt/telinha/extension-backup-h_xtc_t5`. Demais arquivos e configuração preservados.

- Backup prévio íntegro: `~/Teletela-backups/teletela-dados-2026-11-14_13-34-18.tar.gz`
  (`gzip -t` passou).
- `node --test tests/watch-extension.test.js`: dois testes passaram antes da publicação;
  testes gerais e Firefox real da preparação anterior aproveitados.
- Download público conferido: ZIP íntegro, oito arquivos, manifesto 0.2.0 e bytes iguais
  ao pacote local. SHA-256: `a18fe28d17b7e704e19f62a1d58a56e49332bdf9697b3b6a1cf5d2a3c34ebcfd`.
- Node, SFU e Caddy ativos e com mesmos PIDs/horários de início antes e depois;
  `/api/health` e `/sfu/health` saudáveis. Hashes do manifesto e da ajuda iguais aos locais.
- Sem nova release desktop/Android nem alteração dos anexos da release 4.6.0 no GitHub.
  O botão **Baixar extensão** dos apps já instalados agora entrega a versão 0.2.0.
  As instruções novas dentro do app instalado dependem de uma release futura.

### Janelinha de escolher a tela aparecendo duas vezes no Wayland (27/12/2026)

`desktopCapturer.getSources()` no Wayland já é uma captura: abre o seletor do portal, e a transmissão de
verdade abria outro. Por isso `electron/pedido-de-tela.cjs` não lista nada no Wayland: responde ao
`getDisplayMedia` com um id de tela qualquer, diferente a cada pedido (com id repetido, a opção de lembrar a
escolha poderia fazer a 2ª tela copiar a 1ª), e o portal pergunta uma vez. Não chamar `getSources` nesse caminho.
Conferido com um portal de mentira em D-Bus e PipeWire isolados: antes 2 perguntas, agora 1, com imagem.

### Captura de janela ao entrar em tela cheia no Linux (14/11/2026)

Firefox continua reproduzindo YouTube, mas a captura no Teletela congela ao entrar em
tela cheia e não volta ao sair. Confirmado pelo dono somente no Linux; monitor inteiro
funciona. No PC inspecionado, Hyprland 0.57.1/Wayland e portal Hyprland 1.5.0; o journal
mostra renegociação de formatos e falhas DMA-BUF durante uma captura de janela.
A issue upstream #451 descreve o mesmo gatilho e callbacks de falha sem retomada de
quadros, conferidos no código da versão 1.5.0. Hipótese forte de falha no portal,
ainda sem reprodução instrumentada que confirme a causa neste PC.
Evidências, contorno e critérios de validação em
DIAGNOSTICO-TRANSMISSOES.md (`notas/DIAGNOSTICO-TRANSMISSOES.md`, fora do git).
Nenhuma correção de código, mudança no sistema, release ou deploy nesta análise.

### Clipes de voz da chamada

Na entrada confirmada no canal, `public/voice-clips.js` liga ao mixer um AudioWorklet
com histórico circular de 60 s (mono, Float32 na taxa do mixer, 11,52 MB a 48 kHz). Entram o mic local e os
ganhos individuais das vozes recebidas por SFU ou P2P. Ensurdecer silencia a entrada.
Tela, música e soundboard têm outras rotas. Sair, trocar de canal ou desconectar
descarta a sessão. A tesoura congela uma cópia para escolher o trecho e o destino.
A prévia e o envio reutilizam o mesmo WAV PCM16 (até 48 kHz, 5,76 MB/min). Picos acima do limite são atenuados em conjunto ao exportar o trecho. O player usa o volume geral do mixer. O evento existente `text-file` publica o WAV e a data/hora do clique no canal escolhido,
com as permissões, a persistência e a cota dos anexos. A VM só recebe o trecho enviado.

### Gravação de reunião (estilo Craig)

Qualquer pessoa na call aperta **Gravar** (`#btn-gravar`, ou a linha no menu do celular) e
escolhe o canal de texto. O servidor (`server/gravacao.js`) pede ao SFU
`POST /gravar {acao:"iniciar"}` com `Authorization: Bearer SFU_SECRET` (a rota fica
exposta como `/sfu/gravar` pelo Caddy, por isso a senha é obrigatória). O SFU
(`sfu/gravacao.go`) passa a copiar os pacotes Opus de cada sala `<canal>__<socket>__voz`
para um `.ogg` por pessoa em `/tmp`, sem recodificar (cerca de 20 MB por hora por pessoa).
A pessoa é a `accessId`: reconectar ou trocar de aparelho continua na mesma faixa.
Todas as faixas começam no início da gravação. Os buracos no timestamp RTP (DTX), quem
entra depois e quem reconecta são preenchidos com quadros Opus de silêncio, e no fim
todas recebem silêncio até o mesmo comprimento. Assim dá pra abrir tudo junto no
Audacity, alinhado.

O Node avisa o SFU de quem entra (`acao:"pessoas"`) e anota presença e o `isSpeaking`
de cada um. Ao parar, seja pelo botão, quando todo mundo sai ou no limite de 12 h,
`acao:"parar"` devolve um `.zip` (faixas + `quem-falou.txt`). O zip é guardado como
anexo `.bin` do canal de texto, com a mensagem no nome de quem começou. Ele fica no
servidor até alguém apagar a mensagem e tem cota própria de 20 GB (não divide com os anexos).

O estado vai em `channels-list` (`recording: { startedAt, by, pending, textChannelId }`; o
`textChannelId` vira `null` pra quem não enxerga o canal de destino) e mostra o REC no título
da call, na lista de canais e, no celular, embaixo do título do cabeçalho (`#mobile-rec`).
O evento `gravacao` dispara os avisos; quem entra numa call que já grava recebe um aviso
próprio. **Todo mundo tem que ver o REC:** desde a 5.5.0 o app manda `recursos: ['gravacao']`
no `auth` do Socket.IO; o servidor recusa começar se alguém na call não manda (app antigo, APK
que não atualizou) e, se um app antigo entrar no meio, manda só pra ele uma mensagem no chat da
call. Também recusa gravar num canal `x` se existir outro `x__…` (o SFU acha a call pelo começo
do nome da sala); nomes novos de canal não podem ter `__`.
O pedido `parar` leva o `quem-falou.txt` (o SFU aceita até 16 MiB; o Node corta o texto em 8 MB
e, se o SFU recusar o pedido, para de novo só com o áudio). O SFU só descarta uma gravação que
o Node não conhece depois de 30 s de vida (renovação atrasada não mata gravação nova), e quem
não ganhou faixa por erro de disco entra no aviso de faixa incompleta.
Sem SFU (servidor local P2P), o botão fica escondido. Reiniciar o Node ou o SFU no
meio de uma gravação perde essa gravação; o SFU descarta uma gravação esquecida
depois de 13 h. Teste de ponta a ponta com SFU real:
`tests/gravacao-browser.cjs`, com o prefixo headless do AGENTS.md.
Carga: `tests/gravacao-longa-browser.cjs` (`GRAVACAO_PESSOAS`, `GRAVACAO_MINUTOS`, `GRAVACAO_CENARIO=
normal|matar-sfu|reiniciar-node`). Em 19/12/2026, 7 pessoas com tom contínuo por 20 min: ~32 MB
por pessoa por hora (12 h com 7 ≈ 2,7 GB), SFU ~69 MB e ~9% de um núcleo, zip pronto em 0,2 s.

### Passar o controle (jogar no PC do amigo)

Estilo Parsec, só no app de PC. Quem empresta precisa estar transmitindo; os dois lados usam Windows ou Linux.
Até **4 jogadores** no mesmo PC (cada um com seu controle), e só um deles com teclado e mouse.
O botão aparece em cima da transmissão (`controleRemoto.botao`) quando o servidor manda `controleRemoto: true` no `room-info`.

- **Servidor** (`server/controle-remoto.js`, evento `controle-remoto`): só apresenta os dois (`pedir`, `responder`, `sinal`, `parar`). Um pedido por vez, que vale 30 s. O `fim` com `de` é só daquela pessoa: um pedido vencido não pode tirar quem já joga; teclado só se foi pedido **e** liberado; acaba sozinho se alguém sai, para de transmitir ou perde o acesso (`conferir`).
- **Mídia** (`public/controle-remoto.js`): conexão WebRTC própria, direta entre os PCs. Reserva de imagem zerada (`jitterBufferTarget = 0`), som e vídeo em streams separados (juntos, o navegador atrasa a imagem pra casar com o som) e `maintain-resolution` (com o padrão, começava em 180p e levava uns 13 s pra subir). O topo da tela diz se está `direto` ou `pelo servidor`.
- **Plano B** (`sfu/repasse.go`): se os PCs não se ligam direto, o ICE cai sozinho num TURN dentro do SFU, na **mesma porta 50000** UDP/TCP (não precisa abrir outra). `ehTurn` separa os pacotes; voz e transmissões continuam lidas direto. Não é TURN aberto: o lado de fora só existe na memória e uma partida só alcança a si mesma. A senha (`HMAC(SFU_SECRET, "repasse|validade:partida")`) sai do `server.js` depois do "deixar" e vale 5 min pra abrir. Sem `SFU_SECRET` não existe plano B. `SFU_MEDIA_PORT` no Node só muda em teste (padrão 50000, a `MEDIA_PORT` do SFU). Limites: a senha abre por 5 min e renova por até 12 h; conexão TCP calada cai em 11 min (`tcpCalado`) e há teto de 256 abertas (`repasseMaxTCP`).
- **Comandos** (`public/controle-protocolo.js`): dois canais, `controle` (sem ordem nem reenvio, com número de sequência) e `comandos` (na ordem). O app de quem empresta confere tipo, tamanho e permissão antes de repassar.
- **Taxa** (`taxaPorJogador`): cada jogador recebe um vídeo próprio, então a taxa é dividida entre eles (piso de 3 Mb/s) e refeita quando alguém entra ou sai.
- **Linux** (`native/controle-linux`):
  - Precisa de permissão no `/dev/uinput` (regra no README). Flatpak não tem acesso.
  - **Não prende teclado e mouse a uma janela**: valem pro PC inteiro, e o aviso do pedido diz isso. Transmitindo só uma janela pelo seletor do app, só o controle é oferecido.
  - O programa recebe `--tela` (monitor transmitido) e `--mesa` (todos juntos). No Hyprland o cursor vai pelo socket dele (`movecursor` ou, na config em Lua, `hl.dsp.cursor.move`), porque lá um ponteiro absoluto cai no monitor em foco. Nos outros, pelo ponteiro absoluto escalado na mesa.
  - No Wayland o portal não conta qual monitor foi escolhido: com mais de um, o pedido pergunta.
  - Não dá pra saber quando o jogo prende o mouse. O app avisa quem joga (`mouse-manual`), que ganha o botão **Prender mouse** (Ctrl+Shift+M).
  - No Wayland a tecla global é do compositor: a volta é pelo botão do app ou por `http://telinha/tomar` no `telinha.sock`.
  - Opção desconhecida encerra o programa, pra nunca ligar ignorando um limite.
  - Compilar exige `cargo`. Sem ele, `release` e `dist` avisam e saem **sem** emprestar no Linux; o Windows não é afetado.
  - `TELINHA_OZONE_X11=1` abre o app pelo XWayland, pra quem tem NVIDIA e a transmissão trava. Não é automático.
- Teste de tela: `tests/controle-remoto-browser.cjs` (`EMPRESTA=linux` faz o lado do Linux, com dois monitores). O programa de verdade não roda em teste, porque criaria mouse e teclado na sessão.
- **Windows** (`electron/controle-remoto.cjs` → `teletela-controle.exe`): controle de Xbox virtual pelo ViGEmBus, que a pessoa instala uma vez, e `SendInput` pra teclado e mouse. Transmitindo uma **janela**, tudo fica preso ao programa dela; com a **tela inteira**, a pessoa mexe no PC todo (o aviso diz isso). Tecla Windows nunca passa. Um segundo sem sinal solta tudo.
- **Tomar de volta:** botão ou `Ctrl+Alt+F12` (no Linux `Ctrl+Shift+F12`, porque o outro troca de terminal; no Wayland veja abaixo), que funciona com o jogo na frente. `setGlobalHotkeys` limpa os atalhos, por isso chama `controleRemoto.atalho()`.
- **Limites:** jogo aberto como administrador ignora o teclado e mouse simulados; antitrapaça pode recusar; o ViGEmBus foi arquivado pelo autor (funciona, sem versões novas).
- **Testes:** `go test ./sfu` (repasse), `tests/controle-remoto.test.js` e `tests/controle-remoto-browser.cjs` (ajudante de mentira: nada é apertado no PC; a segunda partida bloqueia o caminho direto).

### Conversas privadas entre amigos

**Aviso de mensagem nova:** `dm-message` de amigo com a conversa fechada (ou o app fora de foco) chama `notifyDirectMessage` (`app.js`): três notas próprias, no máximo uma vez a cada 2 s, e um aviso na tela ou notificação do sistema sem o texto da mensagem. Não toca em "Não perturbe", nem ensurdecido, nem com `directMessageSound` desligado (Configurações de som).

`direct-messages.js` atende `dm-history` e `dm-send` pelo Socket.IO autenticado da sala.
O servidor resolve o autor pela sessão e exige amizade aceita em cada operação. Entrega
`dm-message` aos aparelhos ativos dessas duas contas. Remover a amizade bloqueia
envio e leitura; se a dupla voltar a ser amiga, recupera o mesmo histórico.
As mensagens ficam no backup de dados, em `conversas/<par de contas>/`, fora de
`public/`. Cada página JSON contém até 40 mensagens de 2000 caracteres. O arquivo
`recentes.json` é substituído por rename depois de salvar uma página cheia.
A interface em `public/direct-messages.js` abre pela lateral ou pela aba Amigos.
`dm-inbox` consulta a última atividade somente das amizades aceitas. O marcador
de leitura fica no aparelho, por sala, conta e amigo, sem o conteúdo das mensagens.
A tesoura do painel de voz e a da barra móvel usam o mesmo histórico local da call.

A prévia usa uma URL de blob local do WAV do trecho selecionado. Trocar a duração
ou fechar a janela libera a URL. O título usa o texto editável da mensagem; o valor
inicial é a data e a hora da captura. O atalho `clip` usa o registro de atalhos
do Electron e a rota local `/clip` no Wayland. Os clipes podem ser fixados como qualquer mensagem do canal de texto.

### Recursos locais de 19/11/2026

- A tesoura e os anexos WAV do chat abrem o editor de trecho em `public/sound-trim.js`. O cliente gera um WAV mono a 24 kHz e usa o envio existente `soundboard-add`. Quinze segundos cabem no limite de 1 MB.
- Os canais de texto usam a marca de leitura das preferências e carregam páginas anteriores ao retomar. O chat temporário da call usa uma marca em memória. As DMs usam a marca local por sala, conta e amigo.
- O emissor gera um JPEG de até 320 × 180 por tela a cada 15 segundos. O evento `screen-preview-set` troca o quadro em memória no socket do emissor. A consulta `screen-preview-get` verifica a visibilidade do canal, a senha e a tela ativa. Encerrar a tela ou sair da call descarta o quadro. A prévia depende da atualização do servidor.

**Importar canal do Discord** (`scripts/importar-discord.mjs`): lê o JSON do DiscordChatExporter (exportado
com um bot do próprio servidor, formato Json com `--media`) e cria um canal de texto novo, escrevendo direto
na pasta de dados com o servidor parado (`channels.json`, `text/<canal>.jsonl`, `text/images`, `text/files`).
Mantém autor (nome do Discord, sem foto nem conta), data, respostas, reações de emoji comum, fixadas e editadas;
mensagens de sistema ficam de fora e cada anexo vira uma mensagem. O vídeo dos links do Medal baixado pelo
exportador entra como anexo, no lugar do link. `--so <membros>` deixa o canal privado; `--testar` só conta.
As mensagens levam `importadoDe: 'discord'` e `discordId`.

### Integração Cassino 6.0 ↔ Fazenda 6.0

- **Cardápio por Tier** (`TIER_CARDAPIO` em `public/cassino-regras.js`): itens vendendo no bar multiplicam o F$/s do cassino conforme a complexidade — Colheita `+3%`, Básico `+6%`, Artesanal `+11%`, Gourmet `+18%`.
- **Harmonização por Andar** (`HARMONIZACAO_POOLS`, `favoritosAndar`, `harmonizacaoAtiva`): cada andar (Térreo, 1º, 2º e Sala VIP) tem 3 pratos/bebidas favoritos que giram a cada **2 dias** de forma determinística e diferente pra cada conta (`e.harmSeed`, que passa de uma temporada pra outra; `+25% / +45% / +65%` F$/s nas máquinas daquele andar).
  Desde a 6.2: dos 3 favoritos, 2 são "Da Casa" (sempre possíveis no Marco atual de quem joga) e 1 é o Prato Estrela, do pool do andar. Os 3 vendendo = **Noite Lotada** (`temNoiteLotada`): +75% no andar, e servir Baleia/fiscal dá 10 min de Turbo (1 min depois dos 15 prêmios inteiros do dia). `importarDegustacao` é o contrato do Maitre: 18 min de F$ e o Prato Estrela conta como servido por 6 h naquele andar, sem entregar pratos (`e.importacaoMaitre[andar] = { item, ate }`; save antigo tem só o número). Custa metade quando ninguém ativo produz o prato (`calcularProdutoresHarm` no servidor, que manda `produtoresHarm`).
- **Demanda do Bar por Andares** (`TETO_COZINHA`): o consumo de pratos da cozinha escala com moderação pelos andares abertos (`3 → 4 → 5 → 6,5` pratos/h) para escoar fábricas avançadas sem inflacionar coins.
- **Nível do Império** (`NIVEIS_IMPERIO`): 4 estágios combinados de Marco da Fazenda + Andares do Cassino (`Boteco da Roça`, `Complexo do Bairro`, `Resort da Estância`, `Império Fartus`), dando `+F$/s`, `+Bar` e `+vagas no cardápio`.
- **Câmbio turbinado pela Fazenda** (`CAMBIO` em `public/cassino-clicker.js`): base `100 coins`, crescimento `1,8×` a cada troca do dia, com bônus de `+5%` por Marco acima do 1 e `+1,5%` por estrela de Maestria em fábricas.
- **Patrocínios em F$** (`PATROCINIOS`, ação `patrocinio` em `server/jogos/cassino.js`): 4 buffs pagos em F$ (2h de duração, 4h de recarga; o preço sobe com F$/s^0,84 a partir de um piso, então pesa cada vez menos, e quem segura o uso é a recarga) — *Festival da Colheita* (`-25%` tempo culturas), *Turno Extra nas Fábricas* (`-25%` tempo fábricas), *Feira VIP* (`+30%` Balcão e Cargas) e *Bônus de Expediente* (`+4h` Fazendeiro/Tratador e Ministro).
- **Vales e materiais (6.2)**: colher, recolher bicho, fábrica, pomar e balcão dividem um ritmo só (`DROP_COOLDOWN` 30 min, juntando até `DROP_FOLGA` = 3 pra quem fica longe; `e.dropAteCat.mao`). O automático (`auto`, 90 min) e ajudar amigo ficam fora dele. `DROP_PESOS` 62/30/8, e o pacote do Correio usa o mesmo sorteio; calendário, banquete e a carga pra Oficina ainda dão o que mais falta, pra quem joga só não travar. Conquistas somam 109 vales (eram 260), 32 deles nas sociais. `premiarTroca` dá 1 vale pros dois na primeira troca do dia entre a mesma dupla. Medido com quem joga 12 h seguidas: 84 → 26 materiais por dia; com 4 visitas por dia não muda (5 a 6). `atalhoMaterial` (`cassino.js`) é o "Pedir pros amigos" dos cartões e painéis.
- **Lista de amigos** (`ganhoDe` em `server/jogos/cassino.js`): coins/h é `R.previsao` numa cópia do estado, igual à tela do dono, e não `taxaHora`; vem com o F$/s (`fps`) e fica guardado por 1 min.
- **Barra de sementes** (`desenharSementeNaMao` em `public/cassino.js`, `.cassino-semente-mao`): com uma semente na mão, mostra as culturas liberadas; teclas 1 a 9 trocam, botão direito ou Esc soltam. Fica acima dos botões de baixo e perde os nomes quando o cassino tem menos de 1240 px.
- **Eventos Cruzados**: clicar em **Baleia** com prato Artesanal/Gourmet na Despensa serve o prato (`×6 F$/s` + `3×` valor em coins); **Fiscal** com Cappuccino/Vinho/Tábua sobe o jeitinho de `50%` para `85%`; **Fiado/Trapaceiro** adianta `+5 min` em plantações e fábricas (sem dropar materiais, preservando trocas na barraquinha); **7-7-7** (`SETE_FAZENDA`) adianta `+2 min` em plantações e fábricas, no máximo um a cada 30 s, com ou sem Azarão, e só gasta a espera se tiver algo crescendo.
- **Rework de UI (Cassino, Fazenda e Amigos):** HUD superior unificado (seletor de mundo, coins/h, botão-Cofre com coleta em 1 clique e controle de música em popover), tokens artesanais adaptáveis aos 3 temas (feltro/latão no Cassino, madeira/pergaminho na Fazenda, botões físicos 3D), Fazenda em tela cheia com HUD de 4 cantos (estilo Hay Day), Bandeja de Melhorias em 1 clique no Cassino (estilo Cookie Clicker) + Harmonização clicável na placa do andar + aba `Economia` unificada (Câmbio + Império + Patrocínios), e Friend Dock retrátil ordenado por prioridade (`!`) com Tour de Visitas (`◀ / ▶`).
