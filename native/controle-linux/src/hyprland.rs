//! Cursor no Hyprland. Lá um ponteiro absoluto vale pro monitor em foco, não pra mesa toda, então o
//! mouse cairia na tela errada com dois monitores. Pelo socket dele a posição é exata.

use std::env;
use std::io::{Read, Write};
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::time::Duration;

const LIMITE: Duration = Duration::from_millis(100);

pub struct Hyprland {
    socket: PathBuf,
    lua: bool, // configuração nova (hyprland.lua): o dispatch recebe uma expressão
}

impl Hyprland {
    pub fn achar() -> Option<Self> {
        let sig = env::var("HYPRLAND_INSTANCE_SIGNATURE").ok()?;
        let runtime = env::var("XDG_RUNTIME_DIR").ok()?;
        let socket = PathBuf::from(runtime).join("hypr").join(sig).join(".socket.sock");
        socket.exists().then_some(Self { socket, lua: false })
    }

    fn pedir(&self, x: i32, y: i32) -> Option<bool> {
        let mut s = UnixStream::connect(&self.socket).ok()?;
        s.set_read_timeout(Some(LIMITE)).ok()?;
        s.set_write_timeout(Some(LIMITE)).ok()?;
        let cmd = if self.lua {
            format!("dispatch hl.dsp.cursor.move({{ x = {x}, y = {y} }})")
        } else {
            format!("dispatch movecursor {x} {y}")
        };
        s.write_all(cmd.as_bytes()).ok()?;
        let mut resposta = String::new();
        s.read_to_string(&mut resposta).ok()?;
        Some(resposta.trim() == "ok")
    }

    /// `false`: não aceitou de nenhum dos dois jeitos (quem chama usa o ponteiro absoluto).
    pub fn mover(&mut self, x: i32, y: i32) -> bool {
        match self.pedir(x, y) {
            Some(true) => true,
            Some(false) => {
                self.lua = !self.lua;
                self.pedir(x, y) == Some(true)
            }
            None => false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::net::UnixListener;
    use std::sync::{Arc, Mutex};

    fn falso(nome: &str, aceita: &'static str) -> (Hyprland, Arc<Mutex<Vec<String>>>) {
        let socket = env::temp_dir().join(format!("teletela-hypr-{}-{nome}.sock", std::process::id()));
        let _ = std::fs::remove_file(&socket);
        let ouvinte = UnixListener::bind(&socket).unwrap();
        let vistos = Arc::new(Mutex::new(Vec::new()));
        let v = Arc::clone(&vistos);
        std::thread::spawn(move || {
            for s in ouvinte.incoming() {
                let mut s = s.unwrap();
                let mut b = [0u8; 256];
                let n = s.read(&mut b).unwrap();
                let cmd = String::from_utf8_lossy(&b[..n]).to_string();
                let r = if cmd.contains(aceita) { "ok" } else { "Invalid dispatcher" };
                v.lock().unwrap().push(cmd);
                s.write_all(r.as_bytes()).unwrap();
            }
        });
        (Hyprland { socket, lua: false }, vistos)
    }

    #[test]
    fn fala_o_jeito_antigo() {
        let (mut h, vistos) = falso("antigo", "movecursor");
        assert!(h.mover(-10, 20));
        assert_eq!(*vistos.lock().unwrap(), ["dispatch movecursor -10 20"]);
    }

    #[test]
    fn descobre_o_jeito_novo_e_nao_pergunta_de_novo() {
        let (mut h, vistos) = falso("lua", "hl.dsp.cursor.move");
        assert!(h.mover(1, 2) && h.mover(3, 4));
        assert_eq!(vistos.lock().unwrap().len(), 3);
        assert_eq!(vistos.lock().unwrap()[2], "dispatch hl.dsp.cursor.move({ x = 3, y = 4 })");
    }

    #[test]
    fn recusado_dos_dois_jeitos() {
        let (mut h, _) = falso("nenhum", "nunca");
        assert!(!h.mover(1, 2));
        h.socket = "/nao/existe".into();
        assert!(!h.mover(1, 2));
    }
}
