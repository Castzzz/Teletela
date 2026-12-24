package main

import (
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"testing"
	"time"

	"github.com/pion/ice/v4"
	"github.com/pion/stun/v4"
	"github.com/pion/turn/v5"
	"github.com/pion/webrtc/v4"
)

const partidaA, partidaB = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

func usuarioTeste(partida string, vale time.Duration) string {
	return fmt.Sprintf("%d:%s", time.Now().Add(vale).Unix(), partida)
}

// Uma porta de verdade em 127.0.0.1, dividida entre ICE e repasse
func portaTeste(t *testing.T) (int, *webrtc.API) {
	t.Helper()
	antes := sfuSecret
	sfuSecret = "segredo-de-teste"
	t.Cleanup(func() { sfuSecret = antes })
	tcp, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: net.IPv4(127, 0, 0, 1)})
	if err != nil {
		t.Fatal(err)
	}
	porta := tcp.Addr().(*net.TCPAddr).Port
	udp, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4(127, 0, 0, 1), Port: porta})
	if err != nil {
		t.Fatal(err)
	}
	u, l, s := ligarRepasse(udp, tcp)
	if s == nil {
		t.Fatal("o repasse não ligou")
	}
	se := webrtc.SettingEngine{}
	se.SetICEUDPMux(ice.NewUDPMuxDefault(ice.UDPMuxParams{UDPConn: u}))
	se.SetICETCPMux(webrtc.NewICETCPMux(nil, l, 8))
	se.SetNetworkTypes([]webrtc.NetworkType{webrtc.NetworkTypeUDP4, webrtc.NetworkTypeTCP4}) // igual ao setupWebRTC
	se.SetIncludeLoopbackCandidate(true)
	t.Cleanup(func() { s.Close(); udp.Close(); tcp.Close() })
	return porta, webrtc.NewAPI(webrtc.WithSettingEngine(se))
}

// Liga dois PCs e devolve se a mensagem chegou
func ligar(t *testing.T, a, b *webrtc.PeerConnection) bool {
	t.Helper()
	t.Cleanup(func() { a.Close(); b.Close() })
	chegou := make(chan string, 1)
	b.OnDataChannel(func(d *webrtc.DataChannel) {
		d.OnMessage(func(m webrtc.DataChannelMessage) { chegou <- string(m.Data) })
	})
	d, err := a.CreateDataChannel("controle", nil)
	must(err)
	d.OnOpen(func() { d.SendText("botão A") })
	pronto := webrtc.GatheringCompletePromise(a)
	oferta, err := a.CreateOffer(nil)
	must(err)
	must(a.SetLocalDescription(oferta))
	<-pronto
	must(b.SetRemoteDescription(*a.LocalDescription()))
	pronto = webrtc.GatheringCompletePromise(b)
	resposta, err := b.CreateAnswer(nil)
	must(err)
	must(b.SetLocalDescription(resposta))
	<-pronto
	must(a.SetRemoteDescription(*b.LocalDescription()))
	select {
	case m := <-chegou:
		return m == "botão A"
	case <-time.After(4 * time.Second):
		return false
	}
}

func soRepasse(t *testing.T, porta int, transporte, partida string) *webrtc.PeerConnection {
	t.Helper()
	usuario := usuarioTeste(partida, time.Minute)
	pc, err := webrtc.NewPeerConnection(webrtc.Configuration{ICETransportPolicy: webrtc.ICETransportPolicyRelay, ICEServers: []webrtc.ICEServer{{
		URLs: []string{fmt.Sprintf("turn:127.0.0.1:%d?transport=%s", porta, transporte)}, Username: usuario, Credential: senhaRepasse(usuario)}}})
	must(err)
	return pc
}

func TestRepasseLigaOsDoisDaMesmaPartida(t *testing.T) {
	porta, _ := portaTeste(t)
	for _, transporte := range [][2]string{{"udp", "udp"}, {"tcp", "udp"}} {
		if !ligar(t, soRepasse(t, porta, transporte[0], partidaA), soRepasse(t, porta, transporte[1], partidaA)) {
			t.Fatalf("não ligou por %v", transporte)
		}
	}
}

func TestRepasseNaoMisturaPartidas(t *testing.T) {
	porta, _ := portaTeste(t)
	if ligar(t, soRepasse(t, porta, "udp", partidaA), soRepasse(t, porta, "udp", partidaB)) {
		t.Fatal("uma partida alcançou a outra")
	}
}

// A voz e as transmissões usam a mesma porta: têm que continuar ligando, em UDP e em TCP.
func TestRepasseNaoAtrapalhaAsChamadas(t *testing.T) {
	_, sfu := portaTeste(t)
	for _, rede := range []webrtc.NetworkType{webrtc.NetworkTypeUDP4, webrtc.NetworkTypeTCP4} {
		se := webrtc.SettingEngine{}
		se.SetNetworkTypes([]webrtc.NetworkType{rede})
		se.SetIncludeLoopbackCandidate(true)
		cliente, err := webrtc.NewAPI(webrtc.WithSettingEngine(se)).NewPeerConnection(webrtc.Configuration{})
		must(err)
		servidor, err := sfu.NewPeerConnection(webrtc.Configuration{})
		must(err)
		if !ligar(t, cliente, servidor) {
			t.Fatalf("a chamada não ligou por %v", rede)
		}
	}
}

func TestRepasseRecusaSenhaVencidaErradaEDestinoDeFora(t *testing.T) {
	porta, _ := portaTeste(t)
	abrir := func(usuario, senha string) (*turn.Client, net.PacketConn, error) {
		c, err := net.ListenPacket("udp4", "127.0.0.1:0")
		must(err)
		end := fmt.Sprintf("127.0.0.1:%d", porta)
		cliente, err := turn.NewClient(&turn.ClientConfig{Conn: c, STUNServerAddr: end, TURNServerAddr: end, Username: usuario, Password: senha, Realm: repasseRealm})
		must(err)
		must(cliente.Listen())
		t.Cleanup(func() { cliente.Close(); c.Close() })
		r, err := cliente.Allocate()
		return cliente, r, err
	}
	vencido, bom := usuarioTeste(partidaA, -time.Minute), usuarioTeste(partidaA, time.Minute)
	for _, x := range [][2]string{{vencido, senhaRepasse(vencido)}, {bom, "errada"}, {"sem-partida", senhaRepasse("sem-partida")}} {
		if _, _, err := abrir(x[0], x[1]); err == nil {
			t.Fatalf("aceitou %v", x)
		}
	}
	cliente, _, err := abrir(bom, senhaRepasse(bom))
	if err != nil {
		t.Fatal(err)
	}
	for _, ip := range []string{"127.0.0.1", "10.0.0.3", "169.254.169.254", "8.8.8.8"} {
		if cliente.CreatePermission(&net.UDPAddr{IP: net.ParseIP(ip), Port: 80}) == nil {
			t.Fatalf("deixou alcançar %s", ip)
		}
	}
}

// Quem já abriu renova por um tempo, mas não pra sempre.
func TestRepasseParaDeRenovar(t *testing.T) {
	antes := sfuSecret
	sfuSecret = "segredo-de-teste"
	defer func() { sfuSecret = antes }()
	for _, x := range []struct {
		vencidaHa time.Duration
		metodo    stun.Method
		passa     bool
	}{
		{-time.Minute, stun.MethodAllocate, true}, {time.Minute, stun.MethodAllocate, false},
		{11 * time.Hour, stun.MethodRefresh, true}, {13 * time.Hour, stun.MethodRefresh, false},
		{13 * time.Hour, stun.MethodChannelBind, false},
	} {
		_, _, ok := autorizarRepasse(&turn.RequestAttributes{Username: usuarioTeste(partidaA, -x.vencidaHa), Realm: repasseRealm, Method: x.metodo})
		if ok != x.passa {
			t.Errorf("%v vencida há %v: passou=%v", x.metodo, x.vencidaHa, ok)
		}
	}
}

// Conexão TCP calada cai sozinha e devolve a vaga.
func TestRepasseDerrubaTCPCalado(t *testing.T) {
	antes := tcpCalado
	tcpCalado = 200 * time.Millisecond
	t.Cleanup(func() { tcpCalado = antes }) // antes da porta: só volta depois que ela fechar
	porta, _ := portaTeste(t)
	pedido := stun.MustBuild(stun.TransactionID, stun.NewType(stun.MethodAllocate, stun.ClassRequest)).Raw
	abrir := func() net.Conn {
		c, err := net.Dial("tcp4", fmt.Sprintf("127.0.0.1:%d", porta))
		must(err)
		t.Cleanup(func() { c.Close() })
		_, err = c.Write(pedido)
		must(err)
		return c
	}
	caiu := func(c net.Conn) bool {
		c.SetReadDeadline(time.Now().Add(3 * time.Second))
		_, err := io.Copy(io.Discard, c)
		return !errors.Is(err, os.ErrDeadlineExceeded)
	}
	// Enche todas as vagas; se alguma não voltasse, a segunda leva não teria resposta.
	for leva := range 2 {
		cs := make([]net.Conn, repasseMaxTCP)
		for i := range cs {
			cs[i] = abrir()
		}
		cs[len(cs)-1].SetReadDeadline(time.Now().Add(3 * time.Second))
		if n, _ := cs[len(cs)-1].Read(make([]byte, 512)); n == 0 {
			t.Fatalf("leva %d: sem resposta na última vaga", leva)
		}
		for _, c := range cs {
			if !caiu(c) {
				t.Fatalf("leva %d: conexão calada continuou aberta", leva)
			}
		}
	}
}

func TestSeparaPacotesDaPorta(t *testing.T) {
	msg := func(m stun.Method, c stun.MessageClass) []byte {
		return stun.MustBuild(stun.TransactionID, stun.NewType(m, c)).Raw
	}
	for nome, x := range map[string]struct {
		b    []byte
		turn bool
	}{
		"ICE pergunta": {msg(stun.MethodBinding, stun.ClassRequest), false}, "ICE resposta": {msg(stun.MethodBinding, stun.ClassSuccessResponse), false},
		"DTLS": {append([]byte{22, 254, 253}, make([]byte, 40)...), false}, "RTP": {append([]byte{0x90, 111}, make([]byte, 40)...), false},
		"vazio": {nil, false}, "abrir": {msg(stun.MethodAllocate, stun.ClassRequest), true},
		"enviar": {msg(stun.MethodSend, stun.ClassIndication), true}, "canal": {[]byte{0x40, 0, 0, 4, 1, 2, 3, 4}, true},
	} {
		if ehTurn(x.b) != x.turn {
			t.Errorf("%s foi pro lado errado", nome)
		}
	}
}
