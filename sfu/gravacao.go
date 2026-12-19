// Gravação de reunião (estilo Craig): cada pessoa vira um .ogg próprio, com os pacotes Opus
// copiados como chegaram (sem recodificar). Todas as faixas começam no instante em que a
// gravação começou; pausas e quem entrou depois viram silêncio, então dá pra abrir tudo
// junto num editor e ouvir alinhado. O server.js manda iniciar/parar por POST /gravar.
//
// Quem manda é o server.js: ele renova a licença de cada gravação a cada ~20 s ("manter").
// Gravação sem renovação (server.js reiniciou, perdeu a conta ou desistiu no meio do início)
// é descartada sozinha, pra nunca ficar gravando sem ninguém ver o REC.
package main

import (
	"archive/zip"
	"bufio"
	"crypto/hmac"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/pion/rtp"
	"github.com/pion/webrtc/v4/pkg/media/oggwriter"
)

const (
	taxaOpus         = 48000
	quadroSilencio   = 960 // 20 ms a 48 kHz
	maxGravacoes     = 8
	maxDuracaoSFU    = 13 * time.Hour // o server.js para antes; isto só limpa gravação esquecida
	maxBuracoAmostra = taxaOpus * 60 * 60
	validadeLicenca  = 90 * time.Second
	// Uma renovação atrasada pode trazer a lista de antes desta gravação começar: só descarta
	// gravação desconhecida depois disso (a licença de 90 s ainda limpa a que ficar órfã).
	carenciaNova = 30 * time.Second
	// O "parar" leva o quem-falou.txt: 12 h de conversa picada passam de 1 MiB.
	maxPedido = 16 << 20
	// Dois aparelhos da mesma pessoa falando juntos: fica valendo o que já estava mandando
	// áudio; o outro só assume depois desse tempo em silêncio (senão a faixa sairia comprida demais).
	trocaDeFonte  = 2 * time.Second
	prefixoPastas = "teletela-gravacao-"
)

// Quadro Opus de 20 ms (CELT, banda cheia) que decodifica como silêncio.
var silencioOpus = []byte{0xf8, 0xff, 0xfe}

type pessoaGravada struct {
	Chave string `json:"chave"`
	Nome  string `json:"nome"`
}

type faixa struct {
	nome      string
	arquivo   *os.File
	buf       *bufio.Writer
	ogg       *oggwriter.OggWriter
	pos       uint64 // amostras já escritas
	ssrc      uint32
	temFonte  bool
	ultimoTS  uint32
	ultimaDur uint32
	ultimo    time.Time // último pacote aceito
	erro      error     // primeira falha de escrita: a faixa vai incompleta
}

func (f *faixa) falhou(err error) {
	if err != nil && f.erro == nil {
		f.erro = err
	}
}

type gravacao struct {
	mu        sync.Mutex
	id        string
	canal     string
	inicio    time.Time
	pasta     string
	pessoas   map[string]pessoaGravada // socket -> pessoa
	faixas    map[string]*faixa        // chave da pessoa -> faixa
	ordem     []string
	semFaixa  map[string]string // chave -> nome de quem não conseguiu ganhar faixa (erro no disco)
	fim       bool
	validoAte time.Time // protegido por gravacoesMu
}

var (
	gravacoesMu sync.RWMutex
	gravacoes   = map[string]*gravacao{}
)

// Sala de voz: "<canal>__<socket>__voz". Devolve a gravação do canal e o socket.
func gravacaoDaSala(sala string) (*gravacao, string) {
	resto, ok := strings.CutSuffix(sala, "__voz")
	if !ok {
		return nil, ""
	}
	gravacoesMu.RLock()
	defer gravacoesMu.RUnlock()
	// Fica com o canal mais comprido que casar: "a" e "a__b" gravando juntos não se misturam.
	// (O server.js já recusa gravar em "a" se existir um canal "a__…".)
	var achada *gravacao
	var deQuem string
	for _, g := range gravacoes {
		if socket, ok := strings.CutPrefix(resto, g.canal+"__"); ok && socket != "" && (achada == nil || len(g.canal) > len(achada.canal)) {
			achada, deQuem = g, socket
		}
	}
	return achada, deQuem
}

func gravarPacote(sala string, p *rtp.Packet) {
	if g, socket := gravacaoDaSala(sala); g != nil {
		g.escrever(socket, p)
	}
}

func amostrasOpus(payload []byte) uint32 {
	if len(payload) == 0 {
		return 0
	}
	toc := payload[0]
	var porQuadro uint32
	switch {
	case toc&0x80 != 0:
		porQuadro = (taxaOpus << ((toc >> 3) & 0x03)) / 400
	case toc&0x60 == 0x60:
		porQuadro = taxaOpus / 100
		if toc&0x08 != 0 {
			porQuadro = taxaOpus / 50
		}
	case (toc>>3)&0x03 == 3:
		porQuadro = taxaOpus * 60 / 1000
	default:
		porQuadro = (taxaOpus << ((toc >> 3) & 0x03)) / 100
	}
	quadros := uint32(1)
	switch toc & 0x03 {
	case 1, 2:
		quadros = 2
	case 3:
		if len(payload) < 2 {
			return 0
		}
		quadros = uint32(payload[1] & 0x3f)
	}
	return porQuadro * quadros
}

func (f *faixa) silencioAte(alvo uint64) {
	for f.pos+quadroSilencio <= alvo {
		if err := f.ogg.WriteRTP(&rtp.Packet{Payload: silencioOpus}); err != nil {
			f.falhou(err)
			return
		}
		f.pos += quadroSilencio
	}
}

func (g *gravacao) escrever(socket string, p *rtp.Packet) {
	dur := amostrasOpus(p.Payload)
	if dur == 0 || dur > taxaOpus*120/1000 {
		return
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.fim {
		return
	}
	pessoa, ok := g.pessoas[socket]
	if !ok {
		pessoa = pessoaGravada{Chave: socket, Nome: "Pessoa"}
	}
	f := g.faixas[pessoa.Chave]
	if f == nil {
		var err error
		if f, err = g.novaFaixa(pessoa.Nome); err != nil {
			// Anota pra avisar no fim (senão o zip chegaria sem a pessoa e sem aviso) e tenta
			// de novo no próximo pacote; o log sai uma vez só.
			if g.semFaixa == nil {
				g.semFaixa = map[string]string{}
			}
			if _, ja := g.semFaixa[pessoa.Chave]; !ja {
				log.Printf("gravação %s: %v", g.id, err)
			}
			g.semFaixa[pessoa.Chave] = pessoa.Nome
			return
		}
		g.faixas[pessoa.Chave] = f
		g.ordem = append(g.ordem, pessoa.Chave)
	}
	agora := uint64(time.Since(g.inicio) * taxaOpus / time.Second)
	if f.temFonte && p.SSRC != f.ssrc && time.Since(f.ultimo) < trocaDeFonte {
		return // outro aparelho da mesma pessoa enquanto o primeiro ainda fala
	}
	if !f.temFonte || p.SSRC != f.ssrc {
		// Microfone novo (entrou, reconectou, trocou de aparelho): alinha pelo relógio.
		f.silencioAte(agora)
		f.ssrc, f.temFonte = p.SSRC, true
	} else {
		passo := p.Timestamp - f.ultimoTS
		if int32(passo) <= 0 {
			return // repetido ou fora de ordem
		}
		if buraco := passo - f.ultimaDur; passo > f.ultimaDur && buraco < maxBuracoAmostra {
			f.silencioAte(f.pos + uint64(buraco))
		}
		// Rede travou e os pacotes sumiram: não deixa a faixa ficar pra trás da reunião.
		if agora > f.pos+taxaOpus {
			f.silencioAte(agora)
		}
	}
	f.ultimoTS, f.ultimaDur, f.ultimo = p.Timestamp, dur, time.Now()
	if err := f.ogg.WriteRTP(p); err != nil {
		f.falhou(err)
		return
	}
	f.pos += uint64(dur)
}

func (g *gravacao) novaFaixa(nome string) (*faixa, error) {
	arquivo, err := os.Create(fmt.Sprintf("%s/%02d.ogg", g.pasta, len(g.ordem)+1))
	if err != nil {
		return nil, err
	}
	buf := bufio.NewWriterSize(arquivo, 64*1024)
	ogg, err := oggwriter.NewWith(buf, taxaOpus, 1)
	if err != nil {
		arquivo.Close()
		return nil, err
	}
	return &faixa{nome: nome, arquivo: arquivo, buf: buf, ogg: ogg}, nil
}

func nomeDeArquivo(nome string) string {
	nome = strings.Map(func(r rune) rune {
		if r < 32 || strings.ContainsRune(`/\:*?"<>|`, r) {
			return '_'
		}
		return r
	}, strings.TrimSpace(nome))
	if nome == "" {
		return "Pessoa"
	}
	return nome
}

type pedidoGravar struct {
	Acao    string                   `json:"acao"`
	ID      string                   `json:"id"`
	Canal   string                   `json:"canal"`
	Pessoas map[string]pessoaGravada `json:"pessoas"`
	Extras  map[string]string        `json:"extras"`
	IDs     []string                 `json:"ids"`
}

func handleGravar(w http.ResponseWriter, req *http.Request) {
	// A rota fica exposta em /sfu/gravar pelo Caddy: só o server.js (com a senha) usa.
	// Sem senha configurada a gravação fica desligada, como o /revoke.
	if sfuSecret == "" || !hmac.Equal([]byte(req.Header.Get("Authorization")), []byte("Bearer "+sfuSecret)) {
		http.Error(w, "não autorizado", http.StatusUnauthorized)
		return
	}
	var p pedidoGravar
	if json.NewDecoder(io.LimitReader(req.Body, maxPedido)).Decode(&p) != nil || (p.Acao != "manter" && !roomRe.MatchString(p.ID)) {
		http.Error(w, "pedido inválido", http.StatusBadRequest)
		return
	}
	switch p.Acao {
	case "manter":
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string][]string{"ativas": manterGravacoes(p.IDs)})
	case "iniciar":
		if !roomRe.MatchString(p.Canal) {
			http.Error(w, "canal inválido", http.StatusBadRequest)
			return
		}
		if err := iniciarGravacao(p); err != nil {
			http.Error(w, err.Error(), http.StatusConflict)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	case "pessoas":
		gravacoesMu.RLock()
		g := gravacoes[p.ID]
		gravacoesMu.RUnlock()
		if g == nil {
			http.Error(w, "gravação não existe", http.StatusNotFound)
			return
		}
		g.identificar(p.Pessoas)
		w.WriteHeader(http.StatusNoContent)
	case "parar":
		g := tirarGravacao(p.ID)
		if g == nil {
			http.Error(w, "gravação não existe", http.StatusNotFound)
			return
		}
		defer os.RemoveAll(g.pasta)
		log.Printf("gravação %s terminou: %d faixa(s)", g.id, len(g.ordem))
		// Monta o zip inteiro no disco antes de responder: assim um erro vira resposta de
		// erro (e não um zip cortado), e o server.js sabe o tamanho exato que vai receber.
		caminho := filepath.Join(g.pasta, "pacote.zip")
		if err := g.empacotar(caminho, p.Extras); err != nil {
			log.Printf("gravação %s: zip: %v", g.id, err)
			http.Error(w, "não consegui montar o arquivo da gravação", http.StatusInternalServerError)
			return
		}
		arquivo, err := os.Open(caminho)
		if err != nil {
			http.Error(w, "não consegui abrir o arquivo da gravação", http.StatusInternalServerError)
			return
		}
		defer arquivo.Close()
		info, _ := arquivo.Stat()
		w.Header().Set("Content-Type", "application/zip")
		w.Header().Set("Content-Length", strconv.FormatInt(info.Size(), 10))
		if problemas := g.faixasComProblema(); len(problemas) > 0 {
			w.Header().Set("X-Gravacao-Incompleta", url.QueryEscape(strings.Join(problemas, ", ")))
		}
		io.Copy(w, arquivo)
	default:
		http.Error(w, "ação desconhecida", http.StatusBadRequest)
	}
}

func iniciarGravacao(p pedidoGravar) error {
	gravacoesMu.Lock()
	defer gravacoesMu.Unlock()
	if len(gravacoes) >= maxGravacoes {
		return fmt.Errorf("gravações demais ao mesmo tempo")
	}
	for _, g := range gravacoes {
		if g.id == p.ID || g.canal == p.Canal {
			return fmt.Errorf("esse canal já está gravando")
		}
	}
	pasta, err := os.MkdirTemp("", prefixoPastas)
	if err != nil {
		return err
	}
	pessoas := p.Pessoas
	if pessoas == nil {
		pessoas = map[string]pessoaGravada{}
	}
	g := &gravacao{id: p.ID, canal: p.Canal, inicio: time.Now(), pasta: pasta, pessoas: pessoas, faixas: map[string]*faixa{},
		validoAte: time.Now().Add(validadeLicenca)}
	gravacoes[p.ID] = g
	log.Printf("gravação %s começou no canal %s", g.id, g.canal)
	vigiaUmaVez.Do(func() { go vigiarLicencas() })
	return nil
}

// O server.js manda a lista das gravações que ele conhece: essas ganham mais um prazo, as
// outras (que ele esqueceu) são descartadas. Devolve as que existem aqui.
func manterGravacoes(ids []string) []string {
	conhecidas := map[string]bool{}
	for _, id := range ids {
		conhecidas[id] = true
	}
	var ativas, esquecidas []string
	gravacoesMu.Lock()
	for id, g := range gravacoes {
		if conhecidas[id] {
			g.validoAte = time.Now().Add(validadeLicenca)
			ativas = append(ativas, id)
		} else if time.Since(g.inicio) > carenciaNova {
			esquecidas = append(esquecidas, id)
		}
	}
	gravacoesMu.Unlock()
	for _, id := range esquecidas {
		descartar(id, "o servidor não conhece mais")
	}
	if ativas == nil {
		ativas = []string{}
	}
	return ativas
}

var vigiaUmaVez sync.Once

func vigiarLicencas() {
	for range time.Tick(10 * time.Second) {
		descartarVencidas(time.Now())
	}
}

func descartarVencidas(agora time.Time) {
	var vencidas []string
	gravacoesMu.RLock()
	for id, g := range gravacoes {
		if agora.After(g.validoAte) || agora.Sub(g.inicio) > maxDuracaoSFU {
			vencidas = append(vencidas, id)
		}
	}
	gravacoesMu.RUnlock()
	for _, id := range vencidas {
		descartar(id, "sem renovação do servidor")
	}
}

func descartar(id, motivo string) {
	if g := tirarGravacao(id); g != nil {
		os.RemoveAll(g.pasta)
		log.Printf("gravação %s descartada: %s", id, motivo)
	}
}

// Pastas de gravação que sobraram de um SFU que caiu no meio (o timer de limpeza morreu junto).
func limparGravacoesAbandonadas() {
	pastas, _ := filepath.Glob(filepath.Join(os.TempDir(), prefixoPastas+"*"))
	for _, pasta := range pastas {
		os.RemoveAll(pasta)
	}
	if len(pastas) > 0 {
		log.Printf("gravação: apaguei %d pasta(s) abandonada(s)", len(pastas))
	}
}

// Quem entrou durante a gravação pode mandar áudio antes do server.js dizer quem é: a faixa
// provisória (pelo socket, "Pessoa") passa a ser a da pessoa, com o nome certo.
func (g *gravacao) identificar(pessoas map[string]pessoaGravada) {
	g.mu.Lock()
	defer g.mu.Unlock()
	for socket, pessoa := range pessoas {
		g.pessoas[socket] = pessoa
		if provisoria := g.faixas[socket]; provisoria != nil && pessoa.Chave != socket && g.faixas[pessoa.Chave] == nil {
			delete(g.faixas, socket)
			g.faixas[pessoa.Chave] = provisoria
			for i, chave := range g.ordem {
				if chave == socket {
					g.ordem[i] = pessoa.Chave
				}
			}
		}
		if f := g.faixas[pessoa.Chave]; f != nil && pessoa.Nome != "" {
			f.nome = pessoa.Nome
		}
	}
}

func (g *gravacao) faixasComProblema() []string {
	var nomes []string
	for _, chave := range g.ordem {
		if f := g.faixas[chave]; f.erro != nil {
			nomes = append(nomes, f.nome)
		}
	}
	// Quem ficou um tempo sem faixa perdeu esse pedaço, mesmo que ela tenha aberto depois.
	for chave, nome := range g.semFaixa {
		if f := g.faixas[chave]; f == nil || f.erro == nil {
			nomes = append(nomes, nome)
		}
	}
	return nomes
}

func tirarGravacao(id string) *gravacao {
	gravacoesMu.Lock()
	g := gravacoes[id]
	delete(gravacoes, id)
	gravacoesMu.Unlock()
	if g == nil {
		return nil
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	g.fim = true
	// Todas as faixas terminam juntas, no mesmo comprimento.
	fim := uint64(time.Since(g.inicio) * taxaOpus / time.Second)
	for _, f := range g.faixas {
		f.silencioAte(fim)
		f.falhou(f.ogg.Close())
		f.falhou(f.buf.Flush())
		f.falhou(f.arquivo.Close())
	}
	return g
}

// Faixas sem compressão extra (Opus já é comprimido); os textos do server.js vão junto.
func (g *gravacao) empacotar(caminho string, extras map[string]string) (erro error) {
	saida, err := os.Create(caminho)
	if err != nil {
		return err
	}
	defer func() {
		if err := saida.Close(); erro == nil {
			erro = err
		}
	}()
	z := zip.NewWriter(saida)
	usados := map[string]bool{}
	for i, chave := range g.ordem {
		f := g.faixas[chave]
		nome := fmt.Sprintf("%02d - %s.ogg", i+1, nomeDeArquivo(f.nome))
		usados[nome] = true
		destino, err := z.CreateHeader(&zip.FileHeader{Name: nome, Method: zip.Store, Modified: g.inicio})
		if err != nil {
			return err
		}
		origem, err := os.Open(f.arquivo.Name())
		if err != nil {
			return err
		}
		_, err = io.Copy(destino, origem)
		origem.Close()
		if err != nil {
			return err
		}
	}
	for nome, texto := range extras {
		nome = nomeDeArquivo(nome)
		if usados[nome] {
			continue
		}
		destino, err := z.CreateHeader(&zip.FileHeader{Name: nome, Method: zip.Deflate, Modified: time.Now()})
		if err != nil {
			return err
		}
		if _, err := io.WriteString(destino, texto); err != nil {
			return err
		}
	}
	return z.Close()
}
