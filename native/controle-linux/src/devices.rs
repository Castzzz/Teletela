//! Virtual Linux input devices backed by `/dev/uinput`:
//! - Xbox 360 gamepad (with force-feedback rumble reporting)
//! - Virtual keyboard
//! - Virtual relative mouse (FPS / pointer lock + wheel)
//! - Virtual absolute pointer (cursor positioning)

use std::collections::{HashMap, HashSet};
use std::io;
use std::os::fd::RawFd;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread::{self, JoinHandle};

use crate::protocol::{all_keyboard_evdev_codes, PadState};
use crate::uinput::{
    close_fd, ev, ioctl_int, ioctl_none, ioctl_ptr, open_uinput, poll_fd, read_event, syn,
    write_events, FfRumbleEffect, InputAbsInfo, InputId, UinputAbsSetup, UinputFfErase,
    UinputFfUpload, UinputSetup, ABS_HAT0X, ABS_HAT0Y, ABS_RX, ABS_RY, ABS_RZ, ABS_X, ABS_Y,
    ABS_Z, BTN_EAST, BTN_EXTRA, BTN_LEFT, BTN_MIDDLE, BTN_MODE, BTN_NORTH, BTN_RIGHT, BTN_SELECT,
    BTN_SIDE, BTN_SOUTH, BTN_START, BTN_THUMBL, BTN_THUMBR, BTN_TL, BTN_TR, BTN_WEST, BUS_USB,
    BUS_VIRTUAL, EV_ABS, EV_FF, EV_KEY, EV_REL, EV_SYN, EV_UINPUT, FF_RUMBLE, INPUT_PROP_DIRECT,
    REL_HWHEEL, REL_HWHEEL_HI_RES, REL_WHEEL, REL_WHEEL_HI_RES, REL_X, REL_Y, UI_ABS_SETUP,
    UI_BEGIN_FF_ERASE, UI_BEGIN_FF_UPLOAD, UI_DEV_CREATE, UI_DEV_DESTROY, UI_DEV_SETUP,
    UI_END_FF_ERASE, UI_END_FF_UPLOAD, UI_FF_ERASE, UI_FF_UPLOAD, UI_SET_ABSBIT, UI_SET_EVBIT,
    UI_SET_FFBIT, UI_SET_KEYBIT, UI_SET_PROPBIT, UI_SET_RELBIT,
};

struct UinputFd {
    fd: RawFd,
    created: bool,
}

impl UinputFd {
    fn open() -> io::Result<Self> {
        Ok(Self {
            fd: open_uinput()?,
            created: false,
        })
    }

    fn raw(&self) -> RawFd {
        self.fd
    }

    fn create(&mut self, setup: &mut UinputSetup) -> io::Result<()> {
        ioctl_ptr(self.fd, UI_DEV_SETUP, setup)?;
        ioctl_none(self.fd, UI_DEV_CREATE)?;
        self.created = true;
        Ok(())
    }
}

impl Drop for UinputFd {
    fn drop(&mut self) {
        if self.created {
            let _ = ioctl_none(self.fd, UI_DEV_DESTROY);
        }
        close_fd(self.fd);
    }
}

fn setup_abs(fd: RawFd, code: u16, min: i32, max: i32, fuzz: i32, flat: i32) -> io::Result<()> {
    ioctl_int(fd, UI_SET_ABSBIT, i32::from(code))?;
    let mut abs = UinputAbsSetup {
        code,
        _pad: 0,
        absinfo: InputAbsInfo {
            value: 0,
            minimum: min,
            maximum: max,
            fuzz,
            flat,
            resolution: 0,
        },
    };
    ioctl_ptr(fd, UI_ABS_SETUP, &mut abs)
}

/// Checks whether `/dev/uinput` is accessible for read/write.
pub fn uinput_available() -> bool {
    match open_uinput() {
        Ok(fd) => {
            close_fd(fd);
            true
        }
        Err(_) => false,
    }
}

pub struct VirtualGamepad {
    dev: UinputFd,
    ff_stop: Arc<AtomicBool>,
    ff_thread: Option<JoinHandle<()>>,
}

impl VirtualGamepad {
    pub fn new<F>(on_rumble: F) -> io::Result<Self>
    where
        F: Fn(u8, u8) + Send + 'static,
    {
        let mut dev = UinputFd::open()?;
        let fd = dev.raw();

        ioctl_int(fd, UI_SET_EVBIT, i32::from(EV_SYN))?;
        ioctl_int(fd, UI_SET_EVBIT, i32::from(EV_KEY))?;
        ioctl_int(fd, UI_SET_EVBIT, i32::from(EV_ABS))?;
        ioctl_int(fd, UI_SET_EVBIT, i32::from(EV_FF))?;

        for btn in [
            BTN_SOUTH, BTN_EAST, BTN_NORTH, BTN_WEST, BTN_TL, BTN_TR, BTN_SELECT, BTN_START,
            BTN_MODE, BTN_THUMBL, BTN_THUMBR,
        ] {
            ioctl_int(fd, UI_SET_KEYBIT, i32::from(btn))?;
        }

        // Exact Xbox 360 (xpad) axis ranges
        setup_abs(fd, ABS_X, -32768, 32767, 16, 128)?;
        setup_abs(fd, ABS_Y, -32768, 32767, 16, 128)?;
        setup_abs(fd, ABS_RX, -32768, 32767, 16, 128)?;
        setup_abs(fd, ABS_RY, -32768, 32767, 16, 128)?;
        setup_abs(fd, ABS_Z, 0, 255, 0, 0)?;
        setup_abs(fd, ABS_RZ, 0, 255, 0, 0)?;
        setup_abs(fd, ABS_HAT0X, -1, 1, 0, 0)?;
        setup_abs(fd, ABS_HAT0Y, -1, 1, 0, 0)?;

        ioctl_int(fd, UI_SET_FFBIT, i32::from(FF_RUMBLE))?;

        // Standard Microsoft Xbox 360 Controller USB ID so SDL/Steam/Proton recognize it natively
        let mut setup = UinputSetup::new(
            InputId {
                bustype: BUS_USB,
                vendor: 0x045e,
                product: 0x028e,
                version: 0x0110,
            },
            "Microsoft X-Box 360 pad",
            16,
        );
        dev.create(&mut setup)?;

        let ff_stop = Arc::new(AtomicBool::new(false));
        let stop_clone = Arc::clone(&ff_stop);
        let ff_thread = thread::spawn(move || {
            let mut effects: HashMap<i16, FfRumbleEffect> = HashMap::new();
            while !stop_clone.load(Ordering::Relaxed) {
                match poll_fd(fd, 100) {
                    Ok(true) => {}
                    Ok(false) => continue,
                    Err(_) => break,
                }
                while let Ok(Some(event)) = read_event(fd) {
                    match event.r#type {
                        EV_UINPUT if event.code == UI_FF_UPLOAD => {
                            let mut upload = UinputFfUpload {
                                request_id: event.value as u32,
                                ..Default::default()
                            };
                            if ioctl_ptr(fd, UI_BEGIN_FF_UPLOAD, &mut upload).is_ok() {
                                if let Some(rumble) = upload.effect.rumble() {
                                    effects.insert(upload.effect.id, rumble);
                                }
                                upload.retval = 0;
                                let _ = ioctl_ptr(fd, UI_END_FF_UPLOAD, &mut upload);
                            }
                        }
                        EV_UINPUT if event.code == UI_FF_ERASE => {
                            let mut erase = UinputFfErase {
                                request_id: event.value as u32,
                                ..Default::default()
                            };
                            if ioctl_ptr(fd, UI_BEGIN_FF_ERASE, &mut erase).is_ok() {
                                effects.remove(&(erase.effect_id as i16));
                                erase.retval = 0;
                                let _ = ioctl_ptr(fd, UI_END_FF_ERASE, &mut erase);
                            }
                        }
                        EV_FF => {
                            if event.value > 0 {
                                if let Some(r) = effects.get(&(event.code as i16)) {
                                    on_rumble(
                                        (r.strong_magnitude >> 8) as u8,
                                        (r.weak_magnitude >> 8) as u8,
                                    );
                                }
                            } else {
                                on_rumble(0, 0);
                            }
                        }
                        _ => {}
                    }
                }
            }
        });

        Ok(Self {
            dev,
            ff_stop,
            ff_thread: Some(ff_thread),
        })
    }

    pub fn apply(&self, state: PadState) {
        let b = state.buttons;
        let hat_x = i32::from((b & 0x0008) != 0) - i32::from((b & 0x0004) != 0);
        let hat_y = i32::from((b & 0x0002) != 0) - i32::from((b & 0x0001) != 0);

        // XInput Y axis is positive-UP; Linux evdev ABS_Y/ABS_RY is negative-UP.
        let ly = (-i32::from(state.ly)).min(32767);
        let ry = (-i32::from(state.ry)).min(32767);

        let events = [
            ev(EV_KEY, BTN_SOUTH, i32::from((b & 0x1000) != 0)),
            ev(EV_KEY, BTN_EAST, i32::from((b & 0x2000) != 0)),
            ev(EV_KEY, BTN_NORTH, i32::from((b & 0x4000) != 0)),
            ev(EV_KEY, BTN_WEST, i32::from((b & 0x8000) != 0)),
            ev(EV_KEY, BTN_TL, i32::from((b & 0x0100) != 0)),
            ev(EV_KEY, BTN_TR, i32::from((b & 0x0200) != 0)),
            ev(EV_KEY, BTN_SELECT, i32::from((b & 0x0020) != 0)),
            ev(EV_KEY, BTN_START, i32::from((b & 0x0010) != 0)),
            ev(EV_KEY, BTN_MODE, i32::from((b & 0x0400) != 0)),
            ev(EV_KEY, BTN_THUMBL, i32::from((b & 0x0040) != 0)),
            ev(EV_KEY, BTN_THUMBR, i32::from((b & 0x0080) != 0)),
            ev(EV_ABS, ABS_HAT0X, hat_x),
            ev(EV_ABS, ABS_HAT0Y, hat_y),
            ev(EV_ABS, ABS_Z, i32::from(state.lt)),
            ev(EV_ABS, ABS_RZ, i32::from(state.rt)),
            ev(EV_ABS, ABS_X, i32::from(state.lx)),
            ev(EV_ABS, ABS_Y, ly),
            ev(EV_ABS, ABS_RX, i32::from(state.rx)),
            ev(EV_ABS, ABS_RY, ry),
            syn(),
        ];
        let _ = write_events(self.dev.raw(), &events);
    }

    pub fn release_all(&self) {
        self.apply(PadState {
            buttons: 0,
            lt: 0,
            rt: 0,
            lx: 0,
            ly: 0,
            rx: 0,
            ry: 0,
            seq: 0,
        });
    }
}

impl Drop for VirtualGamepad {
    fn drop(&mut self) {
        self.release_all();
        self.ff_stop.store(true, Ordering::Relaxed);
        if let Some(handle) = self.ff_thread.take() {
            let _ = handle.join();
        }
    }
}

pub struct VirtualKeyboard {
    dev: UinputFd,
    pressed: HashSet<u16>,
}

impl VirtualKeyboard {
    pub fn new() -> io::Result<Self> {
        let mut dev = UinputFd::open()?;
        let fd = dev.raw();

        ioctl_int(fd, UI_SET_EVBIT, i32::from(EV_SYN))?;
        ioctl_int(fd, UI_SET_EVBIT, i32::from(EV_KEY))?;

        for code in all_keyboard_evdev_codes() {
            ioctl_int(fd, UI_SET_KEYBIT, i32::from(code))?;
        }

        let mut setup = UinputSetup::new(
            InputId {
                bustype: BUS_VIRTUAL,
                vendor: 0x1d6b,
                product: 0x0101,
                version: 1,
            },
            "Telinha Virtual Keyboard",
            0,
        );
        dev.create(&mut setup)?;
        Ok(Self {
            dev,
            pressed: HashSet::new(),
        })
    }

    pub fn key(&mut self, code: u16, down: bool) {
        // Block Ctrl+Alt+F1..F12 on Linux so a remote player cannot trigger a TTY/VT switch.
        if down && matches!(code, 59..=68 | 87 | 88) {
            let ctrl = self.pressed.contains(&29) || self.pressed.contains(&97);
            let alt = self.pressed.contains(&56) || self.pressed.contains(&100);
            if ctrl && alt {
                return;
            }
        }
        if down {
            self.pressed.insert(code);
        } else {
            self.pressed.remove(&code);
        }
        let events = [ev(EV_KEY, code, i32::from(down)), syn()];
        let _ = write_events(self.dev.raw(), &events);
    }

    pub fn release_all(&mut self) {
        if self.pressed.is_empty() {
            return;
        }
        let mut events = Vec::with_capacity(self.pressed.len() + 1);
        for code in self.pressed.drain() {
            events.push(ev(EV_KEY, code, 0));
        }
        events.push(syn());
        let _ = write_events(self.dev.raw(), &events);
    }
}

impl Drop for VirtualKeyboard {
    fn drop(&mut self) {
        self.release_all();
    }
}

pub struct VirtualMouse {
    rel_dev: UinputFd,
    abs_dev: UinputFd,
    pressed: HashSet<u16>,
    wheel_y_acc: i32,
    wheel_x_acc: i32,
}

impl VirtualMouse {
    pub fn new() -> io::Result<Self> {
        // 1) Relative mouse (for pointer lock / FPS / clicks / scroll)
        let mut rel_dev = UinputFd::open()?;
        let rfd = rel_dev.raw();
        ioctl_int(rfd, UI_SET_EVBIT, i32::from(EV_SYN))?;
        ioctl_int(rfd, UI_SET_EVBIT, i32::from(EV_KEY))?;
        ioctl_int(rfd, UI_SET_EVBIT, i32::from(EV_REL))?;

        for btn in [BTN_LEFT, BTN_RIGHT, BTN_MIDDLE, BTN_SIDE, BTN_EXTRA] {
            ioctl_int(rfd, UI_SET_KEYBIT, i32::from(btn))?;
        }
        for axis in [
            REL_X,
            REL_Y,
            REL_WHEEL,
            REL_HWHEEL,
            REL_WHEEL_HI_RES,
            REL_HWHEEL_HI_RES,
        ] {
            ioctl_int(rfd, UI_SET_RELBIT, i32::from(axis))?;
        }

        let mut rel_setup = UinputSetup::new(
            InputId {
                bustype: BUS_VIRTUAL,
                vendor: 0x1d6b,
                product: 0x0102,
                version: 1,
            },
            "Telinha Virtual Mouse",
            0,
        );
        rel_dev.create(&mut rel_setup)?;

        // 2) Separate absolute pointer (avoids libinput conflicts with REL + ABS on one device)
        let mut abs_dev = UinputFd::open()?;
        let afd = abs_dev.raw();
        ioctl_int(afd, UI_SET_EVBIT, i32::from(EV_SYN))?;
        ioctl_int(afd, UI_SET_EVBIT, i32::from(EV_KEY))?;
        ioctl_int(afd, UI_SET_EVBIT, i32::from(EV_ABS))?;
        ioctl_int(afd, UI_SET_PROPBIT, i32::from(INPUT_PROP_DIRECT))?;
        ioctl_int(afd, UI_SET_KEYBIT, i32::from(BTN_LEFT))?;
        setup_abs(afd, ABS_X, 0, 65535, 0, 0)?;
        setup_abs(afd, ABS_Y, 0, 65535, 0, 0)?;

        let mut abs_setup = UinputSetup::new(
            InputId {
                bustype: BUS_VIRTUAL,
                vendor: 0x1d6b,
                product: 0x0103,
                version: 1,
            },
            "Telinha Virtual Pointer",
            0,
        );
        abs_dev.create(&mut abs_setup)?;

        Ok(Self {
            rel_dev,
            abs_dev,
            pressed: HashSet::new(),
            wheel_y_acc: 0,
            wheel_x_acc: 0,
        })
    }

    pub fn move_abs(&self, x: u16, y: u16) {
        let events = [
            ev(EV_ABS, ABS_X, i32::from(x)),
            ev(EV_ABS, ABS_Y, i32::from(y)),
            syn(),
        ];
        let _ = write_events(self.abs_dev.raw(), &events);
    }

    pub fn move_rel(&self, dx: i16, dy: i16) {
        let mut events = Vec::with_capacity(3);
        if dx != 0 {
            events.push(ev(EV_REL, REL_X, i32::from(dx)));
        }
        if dy != 0 {
            events.push(ev(EV_REL, REL_Y, i32::from(dy)));
        }
        if !events.is_empty() {
            events.push(syn());
            let _ = write_events(self.rel_dev.raw(), &events);
        }
    }

    pub fn button(&mut self, btn: u16, down: bool) {
        if down {
            self.pressed.insert(btn);
        } else {
            self.pressed.remove(&btn);
        }
        let events = [ev(EV_KEY, btn, i32::from(down)), syn()];
        let _ = write_events(self.rel_dev.raw(), &events);
    }

    pub fn wheel(&mut self, dy: i16, dx: i16) {
        let mut events = Vec::with_capacity(5);
        if dy != 0 {
            events.push(ev(EV_REL, REL_WHEEL_HI_RES, i32::from(dy)));
            self.wheel_y_acc += i32::from(dy);
            let detents = self.wheel_y_acc / 120;
            if detents != 0 {
                self.wheel_y_acc -= detents * 120;
                events.push(ev(EV_REL, REL_WHEEL, detents));
            }
        }
        if dx != 0 {
            events.push(ev(EV_REL, REL_HWHEEL_HI_RES, i32::from(dx)));
            self.wheel_x_acc += i32::from(dx);
            let detents = self.wheel_x_acc / 120;
            if detents != 0 {
                self.wheel_x_acc -= detents * 120;
                events.push(ev(EV_REL, REL_HWHEEL, detents));
            }
        }
        if !events.is_empty() {
            events.push(syn());
            let _ = write_events(self.rel_dev.raw(), &events);
        }
    }

    pub fn release_all(&mut self) {
        self.wheel_y_acc = 0;
        self.wheel_x_acc = 0;
        if self.pressed.is_empty() {
            return;
        }
        let mut events = Vec::with_capacity(self.pressed.len() + 1);
        for btn in self.pressed.drain() {
            events.push(ev(EV_KEY, btn, 0));
        }
        events.push(syn());
        let _ = write_events(self.rel_dev.raw(), &events);
    }
}

impl Drop for VirtualMouse {
    fn drop(&mut self) {
        self.release_all();
    }
}
