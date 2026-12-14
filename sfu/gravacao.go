// Gravação de reunião (estilo Craig): cada pessoa vira um .ogg próprio, com os pacotes Opus
// copiados como chegaram (sem recodificar). Todas as faixas começam no instante em que a
// gravação começou; pausas e quem entrou depois viram silêncio, então dá pra abrir tudo
// junto num editor e ouvir alinhado. O server.js manda iniciar/parar por POST /gravar.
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
	"os"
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
	maxDuracaoSFU    = 7 * time.Hour // o server.js para antes; isto só limpa gravação esquecida
	maxBuracoAmostra = taxaOpus * 60 * 60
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
}

type gravacao struct {
	mu      sync.Mutex
	id      string
	canal   string
	inicio  time.Time
	pasta   string
	pessoas map[string]pessoaGravada // socket -> pessoa
	faixas  map[string]*faixa        // chave da pessoa -> faixa
	ordem   []string
	fim     bool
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
	for _, g := range gravacoes {
		if socket, ok := strings.CutPrefix(resto, g.canal+"__"); ok && socket != "" {
			return g, socket
		}
	}
	return nil, ""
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
		if f.ogg.WriteRTP(&rtp.Packet{Payload: silencioOpus}) != nil {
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
			log.Printf("gravação %s: %v", g.id, err)
			return
		}
		g.faixas[pessoa.Chave] = f
		g.ordem = append(g.ordem, pessoa.Chave)
	}
	agora := uint64(time.Since(g.inicio) * taxaOpus / time.Second)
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
	f.ultimoTS, f.ultimaDur = p.Timestamp, dur
	if f.ogg.WriteRTP(p) == nil {
		f.pos += uint64(dur)
	}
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
}

func handleGravar(w http.ResponseWriter, req *http.Request) {
	// A rota fica exposta em /sfu/gravar pelo Caddy: só o server.js (com a senha) usa.
	if sfuSecret != "" && !hmac.Equal([]byte(req.Header.Get("Authorization")), []byte("Bearer "+sfuSecret)) {
		http.Error(w, "não autorizado", http.StatusUnauthorized)
		return
	}
	var p pedidoGravar
	if json.NewDecoder(io.LimitReader(req.Body, 1<<20)).Decode(&p) != nil || !roomRe.MatchString(p.ID) {
		http.Error(w, "pedido inválido", http.StatusBadRequest)
		return
	}
	switch p.Acao {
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
		g.mu.Lock()
		for socket, pessoa := range p.Pessoas {
			g.pessoas[socket] = pessoa
		}
		g.mu.Unlock()
		w.WriteHeader(http.StatusNoContent)
	case "parar":
		g := tirarGravacao(p.ID)
		if g == nil {
			http.Error(w, "gravação não existe", http.StatusNotFound)
			return
		}
		defer os.RemoveAll(g.pasta)
		log.Printf("gravação %s terminou: %d faixa(s)", g.id, len(g.ordem))
		w.Header().Set("Content-Type", "application/zip")
		if err := g.empacotar(w, p.Extras); err != nil {
			log.Printf("gravação %s: zip: %v", g.id, err)
		}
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
	pasta, err := os.MkdirTemp("", "teletela-gravacao-")
	if err != nil {
		return err
	}
	pessoas := p.Pessoas
	if pessoas == nil {
		pessoas = map[string]pessoaGravada{}
	}
	g := &gravacao{id: p.ID, canal: p.Canal, inicio: time.Now(), pasta: pasta, pessoas: pessoas, faixas: map[string]*faixa{}}
	gravacoes[p.ID] = g
	log.Printf("gravação %s começou no canal %s", g.id, g.canal)
	time.AfterFunc(maxDuracaoSFU, func() {
		if esquecida := tirarGravacao(g.id); esquecida == g {
			os.RemoveAll(g.pasta)
			log.Printf("gravação %s descartada: ninguém mandou parar", g.id)
		}
	})
	return nil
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
		f.ogg.Close()
		f.buf.Flush()
		f.arquivo.Close()
	}
	return g
}

// Faixas sem compressão extra (Opus já é comprimido); os textos do server.js vão junto.
func (g *gravacao) empacotar(w io.Writer, extras map[string]string) error {
	z := zip.NewWriter(w)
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
