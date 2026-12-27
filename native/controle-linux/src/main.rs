mod alvo;
mod devices;
mod hyprland;
mod protocol;
mod uinput;

use std::env;
use std::ffi::c_void;
use std::io::{self, Write};
use std::process::ExitCode;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use alvo::{Alvo, Area};
use devices::{uinput_available, VirtualGamepad, VirtualKeyboard, VirtualMouse};
use hyprland::Hyprland;
use protocol::{parse_packet, Packet, TIPO_MOUSE};
use uinput::poll_fd;

const STDIN_FD: i32 = 0;
const SIGINT: i32 = 2;
const SIGTERM: i32 = 15;
const PRIO_PROCESS: i32 = 0;
const WATCHDOG_TIMEOUT: Duration = Duration::from_millis(1000);
const MAX_FRAME_LEN: usize = 64;

static SHUTDOWN: AtomicBool = AtomicBool::new(false);

extern "C" {
    fn read(fd: i32, buf: *mut c_void, count: usize) -> isize;
    fn signal(sig: i32, handler: extern "C" fn(i32)) -> usize;
    fn setpriority(which: i32, who: u32, prio: i32) -> i32;
}

extern "C" fn handle_signal(_sig: i32) {
    SHUTDOWN.store(true, Ordering::Relaxed);
}

#[derive(Default)]
struct Config {
    checar: bool,
    controle: bool,
    teclado: bool,
    tela: Option<Area>,
    mesa: Option<Area>,
}

fn ler_area(args: &mut impl Iterator<Item = String>) -> Result<Area, &'static str> {
    let mut n = || args.next().and_then(|v| v.parse::<i32>().ok()).ok_or("alvo");
    let a = Area { x: n()?, y: n()?, w: n()?, h: n()? };
    if a.w > 0 && a.h > 0 { Ok(a) } else { Err("alvo") }
}

fn parse_args() -> Result<Config, &'static str> {
    let mut cfg = Config::default();
    let mut args = env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--checar" => cfg.checar = true,
            "--controle" => cfg.controle = true,
            "--teclado" => cfg.teclado = true,
            "--tela" => cfg.tela = Some(ler_area(&mut args)?),
            "--mesa" => cfg.mesa = Some(ler_area(&mut args)?),
            // Opção que este programa não conhece pode ser um limite que não daria pra cumprir.
            _ => return Err("alvo"),
        }
    }
    if cfg.teclado && (cfg.tela.is_none() || cfg.mesa.is_none()) {
        return Err("alvo");
    }
    Ok(cfg)
}

fn emit_line(out: &Arc<Mutex<io::Stdout>>, line: &str) {
    if let Ok(mut guard) = out.lock() {
        let _ = writeln!(guard, "{line}");
        let _ = guard.flush();
    }
}

struct FrameReader {
    buf: Vec<u8>,
}

impl FrameReader {
    fn new() -> Self {
        Self {
            buf: Vec::with_capacity(256),
        }
    }

    fn fill(&mut self) -> io::Result<bool> {
        let mut tmp = [0u8; 256];
        let n = unsafe { read(STDIN_FD, tmp.as_mut_ptr().cast(), tmp.len()) };
        if n < 0 {
            let err = io::Error::last_os_error();
            if err.kind() == io::ErrorKind::Interrupted || err.kind() == io::ErrorKind::WouldBlock {
                return Ok(true);
            }
            return Err(err);
        }
        if n == 0 {
            return Ok(false);
        }
        self.buf.extend_from_slice(&tmp[..n as usize]);
        Ok(true)
    }

    /// Já chegou inteiro outro pacote deste tipo logo atrás?
    fn proximo_e(&self, tipo: u8) -> bool {
        self.buf.len() > 2
            && self.buf[2] == tipo
            && self.buf.len() >= 2 + u16::from_le_bytes([self.buf[0], self.buf[1]]) as usize
    }

    fn next_frame(&mut self) -> Result<Option<Vec<u8>>, ()> {
        if self.buf.len() < 2 {
            return Ok(None);
        }
        let len = u16::from_le_bytes([self.buf[0], self.buf[1]]) as usize;
        if len == 0 || len > MAX_FRAME_LEN {
            return Err(());
        }
        if self.buf.len() < 2 + len {
            return Ok(None);
        }
        let payload = self.buf[2..2 + len].to_vec();
        self.buf.drain(..2 + len);
        Ok(Some(payload))
    }
}

fn mover(m: &VirtualMouse, alvo: Option<Alvo>, hypr: &mut Option<Hyprland>, x: u16, y: u16) {
    let Some(a) = alvo else { return };
    let p = a.ponto(x, y);
    if let Some(h) = hypr {
        if h.mover(p.0, p.1) {
            return;
        }
        *hypr = None; // não aceitou: segue no ponteiro absoluto
    }
    let (ax, ay) = a.absoluto(p);
    m.move_abs(ax, ay);
}

fn main() -> ExitCode {
    unsafe {
        signal(SIGINT, handle_signal);
        signal(SIGTERM, handle_signal);
        // Best-effort higher scheduling priority to reduce input jitter under 100% CPU load
        setpriority(PRIO_PROCESS, 0, -5);
    }

    let stdout = Arc::new(Mutex::new(io::stdout()));

    let cfg = match parse_args() {
        Ok(c) => c,
        Err(_) => {
            emit_line(&stdout, "error: alvo invalido");
            return ExitCode::FAILURE;
        }
    };

    if cfg.checar {
        emit_line(&stdout, if uinput_available() { "vigem 1" } else { "vigem 0" });
        return ExitCode::SUCCESS;
    }

    let want_controle = cfg.controle || !cfg.teclado;
    let want_teclado = cfg.teclado;

    let gamepad = if want_controle {
        let out_ff = Arc::clone(&stdout);
        match VirtualGamepad::new(move |strong, weak| {
            emit_line(&out_ff, &format!("vibra {strong} {weak}"));
        }) {
            Ok(g) => {
                emit_line(&stdout, "vigem 1");
                Some(g)
            }
            Err(_) => {
                emit_line(&stdout, "vigem 0");
                None
            }
        }
    } else {
        emit_line(&stdout, "vigem 0");
        None
    };

    let (mut keyboard, mut mouse) = if want_teclado {
        match (VirtualKeyboard::new(), VirtualMouse::new()) {
            (Ok(k), Ok(m)) => (Some(k), Some(m)),
            _ => {
                emit_line(&stdout, "error: sem driver do controle");
                return ExitCode::FAILURE;
            }
        }
    } else {
        (None, None)
    };

    if gamepad.is_none() && (keyboard.is_none() || mouse.is_none()) {
        emit_line(&stdout, "error: sem driver do controle");
        return ExitCode::FAILURE;
    }

    let alvo = cfg.tela.zip(cfg.mesa).map(|(tela, mesa)| Alvo { tela, mesa });
    let mut hypr = if want_teclado { Hyprland::achar() } else { None };

    emit_line(&stdout, "ready");

    let mut reader = FrameReader::new();
    let mut last_activity = Instant::now();
    let mut active = false;

    while !SHUTDOWN.load(Ordering::Relaxed) {
        match poll_fd(STDIN_FD, 100) {
            Ok(true) => match reader.fill() {
                Ok(true) => {
                    loop {
                        match reader.next_frame() {
                            Ok(Some(payload)) => {
                                last_activity = Instant::now();
                                if let Some(pkt) = parse_packet(&payload) {
                                    match pkt {
                                        Packet::Pad(state) => {
                                            if let Some(g) = &gamepad {
                                                g.apply(state);
                                                active = true;
                                            }
                                        }
                                        Packet::Key { evdev_code, pressed } => {
                                            if let Some(k) = &mut keyboard {
                                                k.key(evdev_code, pressed);
                                                active = true;
                                            }
                                        }
                                        Packet::MouseAbs { x, y } => {
                                            if let Some(m) = &mouse {
                                                // Só o último ponto do lote interessa; os outros já passaram.
                                                if !reader.proximo_e(TIPO_MOUSE) {
                                                    mover(m, alvo, &mut hypr, x, y);
                                                }
                                                active = true;
                                            }
                                        }
                                        Packet::MouseRel { dx, dy } => {
                                            if let Some(m) = &mouse {
                                                m.move_rel(dx, dy);
                                                active = true;
                                            }
                                        }
                                        Packet::MouseButton { evdev_btn, pressed } => {
                                            if let Some(m) = &mut mouse {
                                                m.button(evdev_btn, pressed);
                                                active = true;
                                            }
                                        }
                                        Packet::Wheel { dy, dx } => {
                                            if let Some(m) = &mut mouse {
                                                m.wheel(dy, dx);
                                                active = true;
                                            }
                                        }
                                        Packet::ReleaseAll => {
                                            if let Some(g) = &gamepad {
                                                g.release_all();
                                            }
                                            if let Some(k) = &mut keyboard {
                                                k.release_all();
                                            }
                                            if let Some(m) = &mut mouse {
                                                m.release_all();
                                            }
                                            active = false;
                                        }
                                        Packet::KeepAlive => {}
                                    }
                                }
                            }
                            Ok(None) => break,
                            Err(()) => {
                                SHUTDOWN.store(true, Ordering::Relaxed);
                                break;
                            }
                        }
                    }
                }
                Ok(false) => break,
                Err(_) => break,
            },
            Ok(false) => {
                if active && last_activity.elapsed() >= WATCHDOG_TIMEOUT {
                    if let Some(g) = &gamepad {
                        g.release_all();
                    }
                    if let Some(k) = &mut keyboard {
                        k.release_all();
                    }
                    if let Some(m) = &mut mouse {
                        m.release_all();
                    }
                    active = false;
                }
            }
            Err(_) => break,
        }
    }

    drop(mouse);
    drop(keyboard);
    drop(gamepad);
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn so_o_ultimo_ponto_do_lote() {
        let mut r = FrameReader::new();
        for q in [&[5u8, 0, 3, 1, 0, 1, 0][..], &[5, 0, 3, 2, 0, 2, 0], &[3, 0, 5, 0, 1]] {
            r.buf.extend_from_slice(q);
        }
        assert_eq!(r.next_frame().unwrap().unwrap()[0], TIPO_MOUSE);
        assert!(r.proximo_e(TIPO_MOUSE));
        r.next_frame().unwrap();
        assert!(!r.proximo_e(TIPO_MOUSE)); // agora vem um clique: a posição tem que sair antes
    }
}
