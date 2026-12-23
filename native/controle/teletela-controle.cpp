// Recebe pela entrada padrão o que o amigo aperta e repete neste PC.
//   teletela-controle.exe --checar                        diz se o driver do controle virtual existe
//   teletela-controle.exe --controle                      controle de Xbox virtual (ViGEmBus)
//   teletela-controle.exe --teclado --tela x y w h        teclado e mouse nesta tela
//   teletela-controle.exe --teclado --janela <hwnd>       teclado e mouse só com esta janela na frente
// Entrada: [tamanho u16][tipo u8][dados], tudo little-endian. Os tipos estão em public/controle-protocolo.js.
// Saída (uma linha por aviso): ready | vigem 0/1 | mouse livre|preso | foco 0/1 | vibra a b | error: ...
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#include <windows.h>
#include <dwmapi.h>
#include <fcntl.h>
#include <io.h>
#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <set>
#include <string>
#include <thread>
#include "ViGEm/Client.h"

static std::mutex trava;          // estado das teclas e do controle
static std::mutex travaSaida;
static std::set<int> teclas;      // scancode | 0x100 se estendida
static std::set<int> botoes;
static bool comTeclado = false;
static HWND janela = nullptr;
static DWORD pidJanela = 0;
static RECT tela = {0, 0, 0, 0};
static PVIGEM_CLIENT vigem = nullptr;
static PVIGEM_TARGET pad = nullptr;
static std::atomic<ULONGLONG> ultimo{0};
static bool solto = true;

static void diz(const char* fmt, int a = 0, int b = 0) {
  std::lock_guard<std::mutex> l(travaSaida);
  printf(fmt, a, b);
  fputc('\n', stdout);
  fflush(stdout);
}

static bool ligarControle() {
  vigem = vigem_alloc();
  if (!vigem) return false;
  if (!VIGEM_SUCCESS(vigem_connect(vigem))) { vigem_free(vigem); vigem = nullptr; return false; }
  return true;
}

static DWORD pidDe(HWND h) { DWORD p = 0; if (h) GetWindowThreadProcessId(h, &p); return p; }

// Com uma janela só, o amigo fica preso ao programa dela: fora de foco, nada passa.
static bool liberado() {
  if (!comTeclado) return false;
  if (!janela) return true;
  return IsWindow(janela) && !IsIconic(janela) && pidDe(GetForegroundWindow()) == pidJanela;
}

static bool mouseNoAlvo() {
  if (!janela) return true;
  POINT p;
  return GetCursorPos(&p) && pidDe(WindowFromPoint(p)) == pidJanela;
}

static RECT area() {
  if (!janela) return tela;
  RECT r;
  if (FAILED(DwmGetWindowAttribute(janela, DWMWA_EXTENDED_FRAME_BOUNDS, &r, sizeof r)) || r.right <= r.left) GetWindowRect(janela, &r);
  return r;
}

static void mouse(DWORD flags, LONG x = 0, LONG y = 0, DWORD dado = 0) {
  INPUT i = {};
  i.type = INPUT_MOUSE;
  i.mi.dwFlags = flags; i.mi.dx = x; i.mi.dy = y; i.mi.mouseData = dado;
  SendInput(1, &i, sizeof i);
}

static void tecla(int codigo, bool desce) {
  INPUT i = {};
  i.type = INPUT_KEYBOARD;
  i.ki.wScan = codigo & 0xFF;
  i.ki.dwFlags = KEYEVENTF_SCANCODE | (codigo & 0x100 ? KEYEVENTF_EXTENDEDKEY : 0) | (desce ? 0 : KEYEVENTF_KEYUP);
  SendInput(1, &i, sizeof i);
}

static void botao(int b, bool desce) {
  static const DWORD baixo[] = {MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_XDOWN, MOUSEEVENTF_XDOWN};
  static const DWORD cima[] = {MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MIDDLEUP, MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_XUP, MOUSEEVENTF_XUP};
  mouse(desce ? baixo[b] : cima[b], 0, 0, b == 3 ? XBUTTON1 : b == 4 ? XBUTTON2 : 0);
}

// Nada pode ficar apertado quando o amigo sai, cai ou a janela perde o foco.
static void soltarTudo(bool comPad) {
  for (int t : teclas) tecla(t, false);
  for (int b : botoes) botao(b, false);
  teclas.clear(); botoes.clear();
  if (comPad && pad) { XUSB_REPORT r; XUSB_REPORT_INIT(&r); vigem_target_x360_update(vigem, pad, r); }
}

// Win sempre fica de fora; com janela, também o que tira o foco dela.
static bool proibida(int codigo) {
  if (codigo == 0x15B || codigo == 0x15C || codigo == 0x15D || codigo == 0x154 || codigo == 0x15E || codigo == 0x15F || codigo == 0x163) return true;
  if (!janela) return false;
  const bool alt = teclas.count(0x38) || teclas.count(0x138);
  const bool ctrl = teclas.count(0x1D) || teclas.count(0x11D);
  return (alt && (codigo == 0x0F || codigo == 0x01)) || (ctrl && codigo == 0x01);
}

static int16_t i16(const uint8_t* p) { int16_t v; memcpy(&v, p, 2); return v; }
static uint16_t u16(const uint8_t* p) { uint16_t v; memcpy(&v, p, 2); return v; }

static void tratar(const uint8_t* p, int n) {
  std::lock_guard<std::mutex> l(trava);
  ultimo = GetTickCount64();
  solto = false;
  const uint8_t* d = p + 1;
  switch (p[0]) {
    case 1: { // controle: botões u16, gatilhos u8 x2, alavancas i16 x4
      if (!pad || n < 13) return;
      XUSB_REPORT r;
      r.wButtons = u16(d) & 0xF7FF; // o bit 0x0800 não existe no controle
      r.bLeftTrigger = d[2]; r.bRightTrigger = d[3];
      r.sThumbLX = i16(d + 4); r.sThumbLY = i16(d + 6); r.sThumbRX = i16(d + 8); r.sThumbRY = i16(d + 10);
      vigem_target_x360_update(vigem, pad, r);
      return;
    }
    case 2: { // tecla: scancode u8, bits (1 = desce, 2 = estendida)
      if (!comTeclado || n < 3) return;
      const int codigo = d[0] | (d[1] & 2 ? 0x100 : 0);
      if (!(d[1] & 1)) { if (teclas.erase(codigo)) tecla(codigo, false); return; }
      if (!d[0] || !liberado() || proibida(codigo)) return;
      teclas.insert(codigo);
      tecla(codigo, true);
      return;
    }
    case 3: { // mouse absoluto: 0..65535 dentro da imagem
      if (n < 5 || !liberado()) return;
      const RECT r = area();
      const double x = r.left + u16(d) / 65535.0 * (r.right - r.left - 1), y = r.top + u16(d + 2) / 65535.0 * (r.bottom - r.top - 1);
      const int vx = GetSystemMetrics(SM_XVIRTUALSCREEN), vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
      const int vw = GetSystemMetrics(SM_CXVIRTUALSCREEN), vh = GetSystemMetrics(SM_CYVIRTUALSCREEN);
      if (vw < 2 || vh < 2) return;
      mouse(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
        (LONG)((x - vx) * 65535.0 / (vw - 1) + .5), (LONG)((y - vy) * 65535.0 / (vh - 1) + .5));
      return;
    }
    case 4: // mouse relativo (jogo que prende o cursor)
      if (n >= 5 && liberado()) mouse(MOUSEEVENTF_MOVE, i16(d), i16(d + 2));
      return;
    case 5: { // botão do mouse: qual u8, desce u8
      if (!comTeclado || n < 3 || d[0] > 4) return;
      if (!d[1]) { if (botoes.erase(d[0])) botao(d[0], false); return; }
      if (!liberado() || !mouseNoAlvo()) return;
      botoes.insert(d[0]);
      botao(d[0], true);
      return;
    }
    case 6: // roda: vertical i16, horizontal i16
      if (n < 5 || !liberado() || !mouseNoAlvo()) return;
      if (i16(d)) mouse(MOUSEEVENTF_WHEEL, 0, 0, (DWORD)(int)i16(d));
      if (i16(d + 2)) mouse(MOUSEEVENTF_HWHEEL, 0, 0, (DWORD)(int)i16(d + 2));
      return;
    case 7: soltarTudo(true); return;
    default: return; // 8 = sinal de vida
  }
}

static void vigiar() {
  int preso = -1, foco = -1;
  for (;;) {
    Sleep(40);
    std::lock_guard<std::mutex> l(trava);
    // Internet do amigo travou: solta tudo em vez de deixar o boneco andando sozinho.
    if (!solto && GetTickCount64() - ultimo > 1000) { soltarTudo(true); solto = true; }
    if (!comTeclado) continue;
    if (janela && !IsWindow(janela)) { diz("fim janela"); comTeclado = false; soltarTudo(false); continue; }
    const int f = liberado();
    if (f != foco) { foco = f; if (!f) soltarTudo(false); diz("foco %d", f); }
    CURSORINFO c = {}; c.cbSize = sizeof c;
    if (GetCursorInfo(&c)) {
      const int p = !(c.flags & CURSOR_SHOWING);
      if (p != preso) { preso = p; diz(p ? "mouse preso" : "mouse livre"); }
    }
  }
}

static void CALLBACK vibrou(PVIGEM_CLIENT, PVIGEM_TARGET, UCHAR forte, UCHAR fraco, UCHAR, LPVOID) {
  diz("vibra %d %d", forte, fraco);
}

static bool ler(uint8_t* p, size_t n) { return fread(p, 1, n, stdin) == n; }

int main(int argc, char** argv) {
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  _setmode(_fileno(stdin), _O_BINARY);
  setvbuf(stdin, nullptr, _IONBF, 0); // sem isto o fread espera encher o buffer
  bool comControle = false;
  for (int i = 1; i < argc; i++) {
    const std::string a = argv[i];
    if (a == "--checar") { diz("vigem %d", ligarControle()); return 0; }
    if (a == "--controle") comControle = true;
    if (a == "--teclado") comTeclado = true;
    if (a == "--janela" && i + 1 < argc) janela = (HWND)(uintptr_t)strtoull(argv[++i], nullptr, 10);
    if (a == "--tela" && i + 4 < argc) {
      const int x = atoi(argv[i + 1]), y = atoi(argv[i + 2]);
      tela = {x, y, x + atoi(argv[i + 3]), y + atoi(argv[i + 4])};
      i += 4;
    }
  }
  if (comTeclado && (janela ? !IsWindow(janela) : tela.right <= tela.left)) { diz("error: alvo inválido"); return 2; }
  if (janela) pidJanela = pidDe(janela);
  if (comControle) {
    bool ok = ligarControle();
    if (ok) {
      pad = vigem_target_x360_alloc();
      ok = pad && VIGEM_SUCCESS(vigem_target_add(vigem, pad));
      if (ok) vigem_target_x360_register_notification(vigem, pad, vibrou, nullptr);
      else pad = nullptr;
    }
    diz("vigem %d", ok);
    if (!ok && !comTeclado) { diz("error: sem driver do controle"); return 3; }
  }
  if (janela) SetForegroundWindow(janela);
  diz("ready");
  std::thread(vigiar).detach();

  uint8_t buf[64];
  for (;;) {
    uint8_t t[2];
    if (!ler(t, 2)) break;
    const int n = u16(t);
    if (n < 1 || n > (int)sizeof buf || !ler(buf, n)) break;
    tratar(buf, n);
  }
  { std::lock_guard<std::mutex> l(trava); soltarTudo(true); }
  if (pad) { vigem_target_x360_unregister_notification(pad); vigem_target_remove(vigem, pad); vigem_target_free(pad); }
  if (vigem) { vigem_disconnect(vigem); vigem_free(vigem); }
  _exit(0); // o vigia ainda está rodando
}
