package main

import (
	"archive/zip"
	"bytes"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/pion/rtp"
)

func pacoteVoz(ssrc, ts uint32) *rtp.Packet {
	return &rtp.Packet{Header: rtp.Header{SSRC: ssrc, Timestamp: ts}, Payload: silencioOpus}
}

func TestGravacaoAlinhaFaixas(t *testing.T) {
	canal := "reuniao-teste"
	if err := iniciarGravacao(pedidoGravar{ID: "g1", Canal: canal, Pessoas: map[string]pessoaGravada{
		"sockA": {Chave: "ana", Nome: "Ana"}, "sockB": {Chave: "bia", Nome: "Bia/Souza"},
	}}); err != nil {
		t.Fatal(err)
	}
	if err := iniciarGravacao(pedidoGravar{ID: "g2", Canal: canal}); err == nil {
		t.Fatal("o mesmo canal não pode gravar duas vezes")
	}
	g := gravacoes["g1"]

	// Ana: 1 s de fala, 1 s de pausa (DTX: o timestamp pula) e mais 1 s.
	ts := uint32(1000)
	for i := 0; i < 50; i++ {
		gravarPacote(canal+"__sockA__voz", pacoteVoz(1, ts))
		ts += quadroSilencio
	}
	ts += taxaOpus
	for i := 0; i < 50; i++ {
		gravarPacote(canal+"__sockA__voz", pacoteVoz(1, ts))
		ts += quadroSilencio
	}
	gravarPacote(canal+"__sockA__voz", pacoteVoz(1, ts-quadroSilencio)) // repetido: ignora
	gravarPacote(canal+"__sockA__cam", pacoteVoz(1, ts))                // não é voz
	gravarPacote("outro__sockA__voz", pacoteVoz(1, ts))                 // outro canal
	if pos := g.faixas["ana"].pos; pos != 3*taxaOpus {
		t.Fatalf("Ana devia ter 3 s, tem %d amostras", pos)
	}

	// Bia entra 5 s depois do começo: a faixa dela começa com silêncio.
	g.mu.Lock()
	g.inicio = g.inicio.Add(-5 * time.Second)
	g.mu.Unlock()
	gravarPacote(canal+"__sockB__voz", pacoteVoz(9, 77))
	if pos := g.faixas["bia"].pos; pos < 5*taxaOpus-quadroSilencio || pos > 5*taxaOpus+2*quadroSilencio {
		t.Fatalf("Bia devia começar perto de 5 s, está em %d amostras", pos)
	}

	parada := tirarGravacao("g1")
	defer os.RemoveAll(parada.pasta)
	for chave, f := range parada.faixas {
		if f.pos < 5*taxaOpus-quadroSilencio {
			t.Fatalf("%s terminou antes do fim da gravação (%d)", chave, f.pos)
		}
	}
	caminho := filepath.Join(parada.pasta, "pacote.zip")
	if err := parada.empacotar(caminho, map[string]string{"quem-falou.txt": "Ana 00:00"}); err != nil {
		t.Fatal(err)
	}
	if problemas := parada.faixasComProblema(); len(problemas) > 0 {
		t.Fatalf("faixas com problema: %v", problemas)
	}
	zipado, err := os.ReadFile(caminho)
	if err != nil {
		t.Fatal(err)
	}
	leitor, err := zip.NewReader(bytes.NewReader(zipado), int64(len(zipado)))
	if err != nil {
		t.Fatal(err)
	}
	var nomes []string
	for _, f := range leitor.File {
		nomes = append(nomes, f.Name)
	}
	if got := strings.Join(nomes, ","); got != "01 - Ana.ogg,02 - Bia_Souza.ogg,quem-falou.txt" {
		t.Fatalf("arquivos do zip: %s", got)
	}
	if tirarGravacao("g1") != nil {
		t.Fatal("parar duas vezes não pode devolver a gravação de novo")
	}
}

func TestGravacaoLicencaEIdentificacao(t *testing.T) {
	canal := "reuniao-licenca"
	if err := iniciarGravacao(pedidoGravar{ID: "l1", Canal: canal, Pessoas: map[string]pessoaGravada{"sockA": {Chave: "ana", Nome: "Ana"}}}); err != nil {
		t.Fatal(err)
	}
	g := gravacoes["l1"]
	defer descartar("l1", "fim do teste")

	// Quem entrou depois fala antes do server.js dizer quem é: faixa provisória pelo socket...
	gravarPacote(canal+"__sockC__voz", pacoteVoz(5, 100))
	if g.faixas["sockC"] == nil || g.faixas["sockC"].nome != "Pessoa" {
		t.Fatal("devia criar a faixa provisória")
	}
	// ...que vira a da pessoa quando a identificação chega, sem criar outra.
	g.identificar(map[string]pessoaGravada{"sockC": {Chave: "caio", Nome: "Caio"}})
	gravarPacote(canal+"__sockC__voz", pacoteVoz(5, 100+quadroSilencio))
	if g.faixas["sockC"] != nil || g.faixas["caio"] == nil || g.faixas["caio"].nome != "Caio" || len(g.ordem) != 1 {
		t.Fatalf("faixa provisória não virou a do Caio: %v", g.ordem)
	}

	// Segundo aparelho da Ana falando junto com o primeiro: ignorado.
	gravarPacote(canal+"__sockA__voz", pacoteVoz(1, 1000))
	antes := g.faixas["ana"].pos
	g.identificar(map[string]pessoaGravada{"sockA2": {Chave: "ana", Nome: "Ana"}})
	gravarPacote(canal+"__sockA2__voz", pacoteVoz(2, 50))
	if g.faixas["ana"].pos != antes || g.faixas["ana"].ssrc != 1 {
		t.Fatal("o segundo aparelho não pode entrar na faixa enquanto o primeiro fala")
	}

	// O servidor conhece a gravação: renova. Não conhece: descarta.
	if ativas := manterGravacoes([]string{"l1"}); len(ativas) != 1 {
		t.Fatalf("devia manter l1: %v", ativas)
	}
	if err := iniciarGravacao(pedidoGravar{ID: "l2", Canal: "outra-call"}); err != nil {
		t.Fatal(err)
	}
	pasta := gravacoes["l2"].pasta
	manterGravacoes([]string{"l1"})
	if gravacoes["l2"] != nil {
		t.Fatal("gravação que o servidor esqueceu tem que ser descartada")
	}
	if _, err := os.Stat(pasta); !os.IsNotExist(err) {
		t.Fatal("a pasta da descartada tem que sumir")
	}
	// Sem renovação dentro do prazo, cai sozinha.
	descartarVencidas(time.Now().Add(validadeLicenca + time.Second))
	if gravacoes["l1"] != nil {
		t.Fatal("licença vencida devia descartar")
	}
}

func TestGravarSemSenhaRecusa(t *testing.T) {
	antes := sfuSecret
	defer func() { sfuSecret = antes }()
	sfuSecret = ""
	res := httptest.NewRecorder()
	handleGravar(res, httptest.NewRequest(http.MethodPost, "/gravar", strings.NewReader(`{"acao":"manter","ids":[]}`)))
	if res.Code != http.StatusUnauthorized {
		t.Fatalf("sem SFU_SECRET a gravação tem que ficar desligada, veio %d", res.Code)
	}
}
