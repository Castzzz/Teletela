mod devices;
mod hyprland;
mod protocol;
mod uinput;

use std::env;
use std::io::{self, Write};
use std::process::ExitCode;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use devices::{uinput_available, VirtualGamepad, VirtualKeyboard, VirtualMouse};
use hyprland::{active_window_address, spawn_watcher, HyprEvent};
use protocol::{parse_packet, Packet};
use uinput::poll_fd;

const STDIN_FD: i32 = 0;
const SIGINT: i32 = 2;
const SIGUSR1: i32 = 10;
const SIGTERM: i32 = 15;
const PRIO_PROCESS: i32 = 0;
const WATCHDOG_TIMEOUT: Duration = Duration::from_millis(1000);
const MAX_FRAME_LEN: usize = 64;

static SHUTDOWN: AtomicBool = AtomicBool::new(false);
static TOGGLE_POINTER_LOCK: AtomicBool = AtomicBool::new(false);

extern "C" {
    fn read(fd: i32, buf: *mut u8, count: usize) -> isize;
    fn signal(sig: i32, handler: extern "C" fn(i32)) -> usize;
    fn setpriority(which: i32, who: u32, prio: i32) -> i32;
}

extern "C" fn handle_signal(_sig: i32) {
    SHUTDOWN.store(true, Ordering::Relaxed);
}

extern "C" fn handle_usr1(_sig: i32) {
    TOGGLE_POINTER_LOCK.store(true, Ordering::Relaxed);
}

#[derive(Default)]
struct Config {
    checar: bool,
    controle: bool,
    teclado: bool,
    tela: Option<(i32, i32, i32, i32)>,
    janela: Option<String>,
}

fn parse_args() -> Result<Config, &'static str> {
    let mut cfg = Config::default();
    let mut args = env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--checar" => cfg.checar = true,
            "--controle" => cfg.controle = true,
            "--teclado" => cfg.teclado = true,
            "--tela" => {
                let x = args.next().and_then(|v| v.parse::<i32>().ok()).ok_or("alvo")?;
                let y = args.next().and_then(|v| v.parse::<i32>().ok()).ok_or("alvo")?;
                let w = args.next().and_then(|v| v.parse::<i32>().ok()).ok_or("alvo")?;
                let h = args.next().and_then(|v| v.parse::<i32>().ok()).ok_or("alvo")?;
                if w <= 0 || h <= 0 {
                    return Err("alvo");
                }
                cfg.tela = Some((x, y, w, h));
            }
            "--janela" => {
                let id = args.next().ok_or("alvo")?;
                if id.is_empty() {
                    return Err("alvo");
                }
                cfg.janela = Some(id);
            }
            _ => {}
        }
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
        let n = unsafe { read(STDIN_FD, tmp.as_mut_ptr(), tmp.len()) };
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

fn main() -> ExitCode {
    unsafe {
        signal(SIGINT, handle_signal);
        signal(SIGTERM, handle_signal);
        signal(SIGUSR1, handle_usr1);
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
            _ => (None, None),
        }
    } else {
        (None, None)
    };

    if gamepad.is_none() && (keyboard.is_none() || mouse.is_none()) {
        emit_line(&stdout, "error: sem driver do controle");
        return ExitCode::FAILURE;
    }

    // Optional Hyprland IPC focus / window-close watcher when `--janela` is provided
    // (or when `TELINHA_HYPR_LOCK_WINDOW=1` is set on Hyprland).
    let focused = Arc::new(AtomicBool::new(true));
    let hypr_stop = Arc::new(AtomicBool::new(false));
    let hypr_target = if want_teclado {
        cfg.janela.clone().or_else(|| {
            if env::var("TELINHA_HYPR_LOCK_WINDOW").ok().as_deref() == Some("1") {
                active_window_address()
            } else {
                None
            }
        })
    } else {
        None
    };
    if let Some(addr) = hypr_target {
        let out_h = Arc::clone(&stdout);
        let focused_h = Arc::clone(&focused);
        let stop_h = Arc::clone(&hypr_stop);
        spawn_watcher(addr, stop_h, move |ev| match ev {
            HyprEvent::Focus(is_focused) => {
                focused_h.store(is_focused, Ordering::Relaxed);
                emit_line(&out_h, if is_focused { "foco 1" } else { "foco 0" });
            }
            HyprEvent::WindowClosed => {
                focused_h.store(false, Ordering::Relaxed);
                emit_line(&out_h, "fim janela");
                SHUTDOWN.store(true, Ordering::Relaxed);
            }
        });
    }

    emit_line(&stdout, "ready");

    let mut reader = FrameReader::new();
    let mut last_activity = Instant::now();
    let mut active = false;
    let mut was_focused = true;
    let mut pointer_locked = false;

    while !SHUTDOWN.load(Ordering::Relaxed) {
        if TOGGLE_POINTER_LOCK.swap(false, Ordering::Relaxed) {
            pointer_locked = !pointer_locked;
            emit_line(&stdout, if pointer_locked { "mouse preso" } else { "mouse livre" });
        }

        let is_focused = focused.load(Ordering::Relaxed);
        if was_focused && !is_focused {
            if let Some(k) = &mut keyboard {
                k.release_all();
            }
            if let Some(m) = &mut mouse {
                m.release_all();
            }
        }
        was_focused = is_focused;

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
                                                if !pressed || focused.load(Ordering::Relaxed) {
                                                    k.key(evdev_code, pressed);
                                                    active = true;
                                                }
                                            }
                                        }
                                        Packet::MouseAbs { x, y } => {
                                            if let Some(m) = &mouse {
                                                if focused.load(Ordering::Relaxed) {
                                                    m.move_abs(x, y);
                                                    active = true;
                                                }
                                            }
                                        }
                                        Packet::MouseRel { dx, dy } => {
                                            if let Some(m) = &mouse {
                                                if focused.load(Ordering::Relaxed) {
                                                    m.move_rel(dx, dy);
                                                    active = true;
                                                }
                                            }
                                        }
                                        Packet::MouseButton { evdev_btn, pressed } => {
                                            if let Some(m) = &mut mouse {
                                                if !pressed || focused.load(Ordering::Relaxed) {
                                                    m.button(evdev_btn, pressed);
                                                    active = true;
                                                }
                                            }
                                        }
                                        Packet::Wheel { dy, dx } => {
                                            if let Some(m) = &mut mouse {
                                                if focused.load(Ordering::Relaxed) {
                                                    m.wheel(dy, dx);
                                                    active = true;
                                                }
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

    hypr_stop.store(true, Ordering::Relaxed);
    drop(mouse);
    drop(keyboard);
    drop(gamepad);
    ExitCode::SUCCESS
}
