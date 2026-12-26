//! Binary protocol parser for Telinha's "Passar o controle" feature.
//! Matches `public/controle-protocolo.js` and `electron/controle-remoto.cjs`.

use crate::uinput::{BTN_EXTRA, BTN_LEFT, BTN_MIDDLE, BTN_RIGHT, BTN_SIDE};

pub const TIPO_PAD: u8 = 1;
pub const TIPO_TECLA: u8 = 2;
pub const TIPO_MOUSE: u8 = 3;
pub const TIPO_MOUSE_REL: u8 = 4;
pub const TIPO_BOTAO: u8 = 5;
pub const TIPO_RODA: u8 = 6;
pub const TIPO_SOLTAR: u8 = 7;
pub const TIPO_VIVO: u8 = 8;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PadState {
    pub buttons: u16,
    pub lt: u8,
    pub rt: u8,
    pub lx: i16,
    pub ly: i16,
    pub rx: i16,
    pub ry: i16,
    pub seq: u16,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Packet {
    Pad(PadState),
    Key { evdev_code: u16, pressed: bool },
    MouseAbs { x: u16, y: u16 },
    MouseRel { dx: i16, dy: i16 },
    MouseButton { evdev_btn: u16, pressed: bool },
    Wheel { dy: i16, dx: i16 },
    ReleaseAll,
    KeepAlive,
}

pub fn parse_packet(buf: &[u8]) -> Option<Packet> {
    let kind = *buf.first()?;
    match kind {
        TIPO_PAD if buf.len() == 15 => Some(Packet::Pad(PadState {
            buttons: u16::from_le_bytes([buf[1], buf[2]]),
            lt: buf[3],
            rt: buf[4],
            lx: i16::from_le_bytes([buf[5], buf[6]]),
            ly: i16::from_le_bytes([buf[7], buf[8]]),
            rx: i16::from_le_bytes([buf[9], buf[10]]),
            ry: i16::from_le_bytes([buf[11], buf[12]]),
            seq: u16::from_le_bytes([buf[13], buf[14]]),
        })),
        TIPO_TECLA if buf.len() == 3 => {
            let scancode = u16::from(buf[1]) | if (buf[2] & 2) != 0 { 0x100 } else { 0 };
            let pressed = (buf[2] & 1) != 0;
            let evdev_code = scancode_to_evdev(scancode)?;
            Some(Packet::Key {
                evdev_code,
                pressed,
            })
        }
        TIPO_MOUSE if buf.len() == 5 => Some(Packet::MouseAbs {
            x: u16::from_le_bytes([buf[1], buf[2]]),
            y: u16::from_le_bytes([buf[3], buf[4]]),
        }),
        TIPO_MOUSE_REL if buf.len() == 5 => Some(Packet::MouseRel {
            dx: i16::from_le_bytes([buf[1], buf[2]]),
            dy: i16::from_le_bytes([buf[3], buf[4]]),
        }),
        TIPO_BOTAO if buf.len() == 3 => {
            let evdev_btn = browser_button_to_evdev(buf[1])?;
            Some(Packet::MouseButton {
                evdev_btn,
                pressed: buf[2] != 0,
            })
        }
        TIPO_RODA if buf.len() == 5 => Some(Packet::Wheel {
            dy: i16::from_le_bytes([buf[1], buf[2]]),
            dx: i16::from_le_bytes([buf[3], buf[4]]),
        }),
        TIPO_SOLTAR if buf.len() == 1 => Some(Packet::ReleaseAll),
        TIPO_VIVO if buf.len() == 1 => Some(Packet::KeepAlive),
        _ => None,
    }
}

pub fn browser_button_to_evdev(btn: u8) -> Option<u16> {
    match btn {
        0 => Some(BTN_LEFT),
        1 => Some(BTN_MIDDLE),
        2 => Some(BTN_RIGHT),
        3 => Some(BTN_SIDE),
        4 => Some(BTN_EXTRA),
        _ => None,
    }
}

/// Maps AT Set 1 scancodes (as emitted by `public/controle-protocolo.js`) to Linux evdev `KEY_*`.
pub fn scancode_to_evdev(sc: u16) -> Option<u16> {
    match sc {
        // 0x01..=0x44, 0x46..=0x53, 0x56..=0x58 match Linux KEY_* 1:1
        0x01..=0x44 | 0x46..=0x53 | 0x56..=0x58 => Some(sc),
        // Brazilian ABNT2 extras
        0x73 => Some(89),  // KEY_RO (IntlRo)
        0x7E => Some(121), // KEY_KPCOMMA (NumpadComma)
        // Extended keys (+0x100)
        0x11C => Some(96),  // KEY_KPENTER
        0x11D => Some(97),  // KEY_RIGHTCTRL
        0x135 => Some(98),  // KEY_KPSLASH
        0x137 => Some(99),  // KEY_SYSRQ (PrintScreen)
        0x138 => Some(100), // KEY_RIGHTALT
        0x145 => Some(69),  // KEY_NUMLOCK
        0x147 => Some(102), // KEY_HOME
        0x148 => Some(103), // KEY_UP
        0x149 => Some(104), // KEY_PAGEUP
        0x14B => Some(105), // KEY_LEFT
        0x14D => Some(106), // KEY_RIGHT
        0x14F => Some(107), // KEY_END
        0x150 => Some(108), // KEY_DOWN
        0x151 => Some(109), // KEY_PAGEDOWN
        0x152 => Some(110), // KEY_INSERT
        0x153 => Some(111), // KEY_DELETE
        _ => None,
    }
}

/// All evdev keycodes registered on the virtual keyboard device.
pub fn all_keyboard_evdev_codes() -> Vec<u16> {
    let mut keys = Vec::with_capacity(110);
    keys.extend(0x01u16..=0x44);
    keys.extend(0x46u16..=0x53);
    keys.extend([
        0x56, 0x57, 0x58, 69, 89, 96, 97, 98, 99, 100, 102, 103, 104, 105, 106, 107, 108, 109,
        110, 111, 121,
    ]);
    keys.sort_unstable();
    keys.dedup();
    keys
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_pad_packet() {
        let mut buf = [0u8; 15];
        buf[0] = TIPO_PAD;
        buf[1..3].copy_from_slice(&0x1001u16.to_le_bytes()); // A + DPAD_UP
        buf[3] = 200; // LT
        buf[4] = 100; // RT
        buf[5..7].copy_from_slice(&(-12345i16).to_le_bytes());
        buf[7..9].copy_from_slice(&32767i16.to_le_bytes());
        buf[13..15].copy_from_slice(&42u16.to_le_bytes());
        assert_eq!(
            parse_packet(&buf),
            Some(Packet::Pad(PadState {
                buttons: 0x1001,
                lt: 200,
                rt: 100,
                lx: -12345,
                ly: 32767,
                rx: 0,
                ry: 0,
                seq: 42,
            }))
        );
    }

    #[test]
    fn parses_standard_and_extended_keys() {
        // Space (0x39) down
        assert_eq!(
            parse_packet(&[TIPO_TECLA, 0x39, 1]),
            Some(Packet::Key {
                evdev_code: 57,
                pressed: true
            })
        );
        // ArrowUp (0x148) up -> flags = 2 (extended)
        assert_eq!(
            parse_packet(&[TIPO_TECLA, 0x48, 2]),
            Some(Packet::Key {
                evdev_code: 103,
                pressed: false
            })
        );
    }

    #[test]
    fn rejects_wrong_lengths() {
        assert_eq!(parse_packet(&[]), None);
        assert_eq!(parse_packet(&[TIPO_PAD, 1, 2]), None);
        assert_eq!(parse_packet(&[TIPO_TECLA, 1]), None);
        assert_eq!(parse_packet(&[TIPO_BOTAO, 9, 1]), None);
    }
}
