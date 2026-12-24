// Plano B do "passar o controle": quando os dois PCs não conseguem se ligar direto, a partida passa
// por aqui (TURN). Usa a MESMA porta da mídia, a única liberada no firewall, separando os pacotes.
//
// Não é um TURN aberto: o "lado de fora" existe só na memória, sem socket nenhum. Um jogador só
// alcança o outro da mesma partida; não dá pra usar o servidor pra chegar em outro lugar.
package main

import (
	"bufio"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"log"
	"math/rand/v2"
	"net"
	"net/netip"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/pion/logging"
	"github.com/pion/stun/v4"
	"github.com/pion/turn/v5"
)

const (
	repasseRealm      = "teletela"
	repassePorPartida = 24           // dois jogadores, cada um com algumas redes, em UDP e TCP
	repasseTotal      = 240          // teto do servidor todo
	repasseMaxTCP     = 256          // conexões TCP abertas ao mesmo tempo
	repasseDura       = 12 * 60 * 60 // segundos até a senha parar de renovar
	stunCookie        = 0x2112A442
)

var errRepasse = errors.New("repasse recusado")

type pacoteUDP struct {
	dados []byte
	de    net.Addr
}

// Pacote de um cliente TURN? ChannelData (0x40-0x4F) ou mensagem STUN que não seja o Binding do ICE.
func ehTurn(b []byte) bool {
	if len(b) < 4 {
		return false
	}
	if b[0]&0xF0 == 0x40 {
		return true
	}
	if b[0]&0xC0 != 0 || len(b) < 20 || binary.BigEndian.Uint32(b[4:8]) != stunCookie {
		return false
	}
	var tipo stun.MessageType
	tipo.ReadValue(binary.BigEndian.Uint16(b[:2]))
	return tipo.Method != stun.MethodBinding
}

// ---------- a porta UDP dividida ----------

// O ICE lê daqui direto, sem cópia nem espera a mais; só o que é TURN sai pro lado.
type udpDividido struct {
	*net.UDPConn
	turn chan pacoteUDP
}

func (u *udpDividido) separar(b []byte, de netip.AddrPort) bool {
	if !ehTurn(b) {
		return false
	}
	select {
	case u.turn <- pacoteUDP{append([]byte(nil), b...), net.UDPAddrFromAddrPort(de)}:
	default: // fila cheia: UDP perde pacote, a chamada dos outros não espera
	}
	return true
}

func (u *udpDividido) ReadFromAddrPort(b []byte) (int, netip.AddrPort, error) {
	for {
		n, de, err := u.UDPConn.ReadFromUDPAddrPort(b)
		if err != nil || !u.separar(b[:n], de) {
			return n, de, err
		}
	}
}

func (u *udpDividido) WriteToAddrPort(b []byte, para netip.AddrPort) (int, error) {
	return u.UDPConn.WriteToUDPAddrPort(b, para)
}

func (u *udpDividido) ReadFrom(b []byte) (int, net.Addr, error) {
	n, de, err := u.ReadFromAddrPort(b)
	if err != nil {
		return n, nil, err
	}
	return n, net.UDPAddrFromAddrPort(de), nil
}

// O lado TURN da mesma porta
type udpTurn struct{ u *udpDividido }

func (t udpTurn) ReadFrom(b []byte) (int, net.Addr, error) {
	p, ok := <-t.u.turn
	if !ok {
		return 0, nil, net.ErrClosed
	}
	return copy(b, p.dados), p.de, nil
}
func (t udpTurn) WriteTo(b []byte, para net.Addr) (int, error) { return t.u.UDPConn.WriteTo(b, para) }
func (t udpTurn) Close() error                                 { return nil } // a porta é do ICE
func (t udpTurn) LocalAddr() net.Addr                          { return t.u.LocalAddr() }
func (t udpTurn) SetDeadline(time.Time) error                  { return nil }
func (t udpTurn) SetReadDeadline(time.Time) error              { return nil }
func (t udpTurn) SetWriteDeadline(time.Time) error             { return nil }

// ---------- a porta TCP dividida (redes que bloqueiam UDP) ----------

type tcpLido struct {
	net.Conn
	r *bufio.Reader
}

func (c tcpLido) Read(b []byte) (int, error) { return c.r.Read(b) }

// O pion não põe tempo limite na leitura. Quem joga renova a cada poucos minutos (a reserva dura 10),
// então conexão calada por mais que isso é abandono ou ataque.
var tcpCalado = 11 * time.Minute

type tcpTurn struct {
	tcpLido
	uma    *sync.Once
	fechou func()
}

func (c tcpTurn) Read(b []byte) (int, error) {
	c.SetReadDeadline(time.Now().Add(tcpCalado))
	return c.tcpLido.Read(b)
}
func (c tcpTurn) Close() error {
	c.uma.Do(c.fechou)
	return c.tcpLido.Close()
}

type filaTCP struct {
	net.Listener
	fila chan net.Conn
}

func (f *filaTCP) Accept() (net.Conn, error) {
	c, ok := <-f.fila
	if !ok {
		return nil, net.ErrClosed
	}
	return c, nil
}

func dividirTCP(l net.Listener) (iceL, turnL *filaTCP) {
	iceL, turnL = &filaTCP{l, make(chan net.Conn)}, &filaTCP{l, make(chan net.Conn)}
	go func() {
		defer close(iceL.fila)
		defer close(turnL.fila)
		var abertos sync.WaitGroup
		defer abertos.Wait()
		var noTurn atomic.Int32
		for {
			c, err := l.Accept()
			if errors.Is(err, net.ErrClosed) {
				return
			}
			if err != nil {
				time.Sleep(50 * time.Millisecond)
				continue
			}
			abertos.Add(1)
			go func() {
				defer abertos.Done()
				r := bufio.NewReaderSize(c, 2048)
				c.SetReadDeadline(time.Now().Add(10 * time.Second))
				// No ICE por TCP vêm 2 bytes de tamanho antes, então o cookie fica em outro lugar.
				inicio, err := r.Peek(20)
				if err != nil {
					c.Close()
					return
				}
				c.SetReadDeadline(time.Time{})
				if !ehTurn(inicio) {
					iceL.fila <- tcpLido{c, r}
					return
				}
				if noTurn.Add(1) > repasseMaxTCP {
					noTurn.Add(-1)
					c.Close()
					return
				}
				turnL.fila <- tcpTurn{tcpLido{c, r}, new(sync.Once), func() { noTurn.Add(-1) }}
			}()
		}
	}()
	return iceL, turnL
}

// ---------- o lado de fora, só na memória ----------

type repasse struct {
	ip     net.IP
	mu     sync.Mutex
	portas map[int]*pontoRepasse
}

type pontoRepasse struct {
	r       *repasse
	partida string
	end     *net.UDPAddr
	fila    chan pacoteUDP
	fechado chan struct{}
	uma     sync.Once
}

func (r *repasse) Validate() error { return nil }
func (r *repasse) AllocateListener(turn.AllocateListenerConfig) (net.Listener, net.Addr, error) {
	return nil, nil, errRepasse
}
func (r *repasse) AllocateConn(turn.AllocateConnConfig) (net.Conn, error) { return nil, errRepasse }

func (r *repasse) AllocatePacketConn(conf turn.AllocateListenerConfig) (net.PacketConn, net.Addr, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	daPartida := 0
	for _, p := range r.portas {
		if p.partida == conf.UserID {
			daPartida++
		}
	}
	if conf.Network != "udp4" || conf.UserID == "" || daPartida >= repassePorPartida || len(r.portas) >= repasseTotal {
		return nil, nil, errRepasse
	}
	porta := 0
	for porta == 0 || r.portas[porta] != nil {
		porta = 49152 + rand.IntN(65535-49152)
	}
	p := &pontoRepasse{r: r, partida: conf.UserID, end: &net.UDPAddr{IP: r.ip, Port: porta}, fila: make(chan pacoteUDP, 1024), fechado: make(chan struct{})}
	r.portas[porta] = p
	return p, p.end, nil
}

func (p *pontoRepasse) WriteTo(b []byte, para net.Addr) (int, error) {
	a, ok := para.(*net.UDPAddr)
	if !ok || !a.IP.Equal(p.r.ip) {
		return 0, errRepasse
	}
	p.r.mu.Lock()
	outro := p.r.portas[a.Port]
	p.r.mu.Unlock()
	if outro == nil || outro.partida != p.partida { // cada partida só enxerga a própria
		return len(b), nil
	}
	select {
	case outro.fila <- pacoteUDP{append([]byte(nil), b...), p.end}:
	default:
	}
	return len(b), nil
}

func (p *pontoRepasse) ReadFrom(b []byte) (int, net.Addr, error) {
	select {
	case v := <-p.fila:
		return copy(b, v.dados), v.de, nil
	case <-p.fechado:
		return 0, nil, net.ErrClosed
	}
}

func (p *pontoRepasse) Close() error {
	p.uma.Do(func() {
		p.r.mu.Lock()
		delete(p.r.portas, p.end.Port)
		p.r.mu.Unlock()
		close(p.fechado)
	})
	return nil
}
func (p *pontoRepasse) LocalAddr() net.Addr              { return p.end }
func (p *pontoRepasse) SetDeadline(time.Time) error      { return nil }
func (p *pontoRepasse) SetReadDeadline(time.Time) error  { return nil }
func (p *pontoRepasse) SetWriteDeadline(time.Time) error { return nil }

// ---------- senha ----------

// Usuário "validade:partida", senha = HMAC-SHA256(SFU_SECRET, "repasse|usuário"), gerados pelo server.js.
// A validade pesa na hora de abrir. Depois a partida pode renovar por mais 12 h, e não pra sempre.
func senhaRepasse(usuario string) string {
	mac := hmac.New(sha256.New, []byte(sfuSecret))
	mac.Write([]byte("repasse|" + usuario))
	return base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

func autorizarRepasse(ra *turn.RequestAttributes) (string, []byte, bool) {
	exp, partida, ok := strings.Cut(ra.Username, ":")
	validade, err := strconv.ParseInt(exp, 10, 64)
	if !ok || err != nil || len(partida) != 32 || sfuSecret == "" {
		return "", nil, false
	}
	if ra.Method != stun.MethodAllocate {
		validade += repasseDura
	}
	if time.Now().Unix() > validade {
		return "", nil, false
	}
	return partida, turn.GenerateAuthKey(ra.Username, ra.Realm, senhaRepasse(ra.Username)), true
}

// Divide as duas portas e liga o repasse. Sem SFU_SECRET (teste local) ele nem existe.
func ligarRepasse(udp *net.UDPConn, tcp net.Listener) (net.PacketConn, net.Listener, *turn.Server) {
	if sfuSecret == "" {
		return udp, tcp, nil
	}
	ip := net.ParseIP(publicIP).To4()
	if ip == nil {
		ip = net.IPv4(192, 0, 2, 1).To4() // endereço de exemplo: nunca sai da memória
	}
	u := &udpDividido{udp, make(chan pacoteUDP, 4096)}
	iceL, turnL := dividirTCP(tcp)
	r := &repasse{ip: ip, portas: map[int]*pontoRepasse{}}
	soRepasse := func(_ net.Addr, destino net.IP) bool { return destino.Equal(ip) }
	logs := logging.NewDefaultLoggerFactory()
	logs.DefaultLogLevel = logging.LogLevelDisabled // endereço de amigo não vai pro log
	s, err := turn.NewServer(turn.ServerConfig{
		Realm: repasseRealm, AuthHandler: autorizarRepasse, LoggerFactory: logs, StrictAddressFamily: true,
		PacketConnConfigs: []turn.PacketConnConfig{{PacketConn: udpTurn{u}, RelayAddressGenerator: r, PermissionHandler: soRepasse}},
		ListenerConfigs:   []turn.ListenerConfig{{Listener: turnL, RelayAddressGenerator: r, PermissionHandler: soRepasse}},
	})
	if err != nil {
		log.Printf("aviso: sem o plano B do passar o controle: %v", err)
	}
	return u, iceL, s
}
