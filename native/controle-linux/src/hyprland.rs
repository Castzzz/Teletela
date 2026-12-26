//! Hyprland IPC integration (zero dependencies, uses `UnixStream`).
//! Watches `$XDG_RUNTIME_DIR/hypr/$HYPRLAND_INSTANCE_SIGNATURE/.socket2.sock`
//! to report window focus (`foco 0/1`) and target window close (`fim janela`).

use std::env;
use std::io::{BufRead, BufReader, Read, Write};
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

fn socket_path(name: &str) -> Option<PathBuf> {
    let sig = env::var("HYPRLAND_INSTANCE_SIGNATURE").ok()?;
    let runtime = env::var("XDG_RUNTIME_DIR").ok()?;
    let path = PathBuf::from(runtime).join("hypr").join(sig).join(name);
    if path.exists() {
        Some(path)
    } else {
        None
    }
}

/// Queries `j/activewindow` on `.socket.sock` and extracts the `"address"` hex string (without `0x`).
pub fn active_window_address() -> Option<String> {
    let path = socket_path(".socket.sock")?;
    let mut stream = UnixStream::connect(path).ok()?;
    let _ = stream.set_read_timeout(Some(Duration::from_millis(500)));
    stream.write_all(b"j/activewindow").ok()?;
    let mut out = String::new();
    let _ = stream.read_to_string(&mut out);
    extract_json_address(&out)
}

fn extract_json_address(json: &str) -> Option<String> {
    let key = "\"address\":";
    let idx = json.find(key)?;
    let rest = json[idx + key.len()..].trim_start();
    let rest = rest.strip_prefix('"')?;
    let end = rest.find('"')?;
    let addr = rest[..end].trim_start_matches("0x").trim();
    if addr.is_empty() || addr == "0" {
        None
    } else {
        Some(addr.to_string())
    }
}

pub enum HyprEvent {
    Focus(bool),
    WindowClosed,
}

/// Spawns a background thread watching Hyprland's `.socket2.sock` for focus/close events
/// on `target_addr` (hex address without `0x`). Returns `true` if connected.
pub fn spawn_watcher<F>(
    target_addr: String,
    stop: Arc<AtomicBool>,
    on_event: F,
) -> bool
where
    F: Fn(HyprEvent) + Send + 'static,
{
    let Some(path) = socket_path(".socket2.sock") else {
        return false;
    };
    let Ok(stream) = UnixStream::connect(path) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(300)));
    let target = target_addr.trim_start_matches("0x").to_string();

    thread::spawn(move || {
        let mut reader = BufReader::new(stream);
        let mut line = String::new();
        let mut last_focus: Option<bool> = None;

        while !stop.load(Ordering::Relaxed) {
            line.clear();
            match reader.read_line(&mut line) {
                Ok(0) => break,
                Ok(_) => {
                    let trimmed = line.trim_end_matches(&['\r', '\n'][..]);
                    if let Some(addr) = trimmed.strip_prefix("activewindowv2>>") {
                        let focused = addr.trim_start_matches("0x") == target;
                        if last_focus != Some(focused) {
                            last_focus = Some(focused);
                            on_event(HyprEvent::Focus(focused));
                        }
                    } else if let Some(addr) = trimmed.strip_prefix("closewindow>>") {
                        if addr.trim_start_matches("0x") == target {
                            on_event(HyprEvent::WindowClosed);
                            break;
                        }
                    }
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock || e.kind() == std::io::ErrorKind::TimedOut => {
                    continue;
                }
                Err(_) => break,
            }
        }
    });

    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_hyprland_window_address() {
        let sample = r#"{"address": "0x55a1b2c3d4e0", "mapped": true, "class": "steam_app_123"}"#;
        assert_eq!(extract_json_address(sample), Some("55a1b2c3d4e0".to_string()));
        assert_eq!(extract_json_address(r#"{"address": "0x0"}"#), None);
        assert_eq!(extract_json_address("{}"), None);
    }
}
