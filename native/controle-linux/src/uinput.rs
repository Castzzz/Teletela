//! Low-level Linux `/dev/uinput` and `evdev` FFI definitions (zero external crates).

use std::ffi::{c_char, c_void, CStr};
use std::io;
use std::os::fd::RawFd;

pub const O_RDWR: i32 = 2;
pub const O_NONBLOCK: i32 = 0o4000;
pub const O_CLOEXEC: i32 = 0o2000000;

pub const POLLIN: i16 = 0x0001;
pub const POLLERR: i16 = 0x0008;
pub const POLLHUP: i16 = 0x0010;

// ioctl request codes (verified against linux/uinput.h on x86_64)
pub const UI_DEV_CREATE: u64 = 0x5501;
pub const UI_DEV_DESTROY: u64 = 0x5502;
pub const UI_DEV_SETUP: u64 = 0x405c_5503;
pub const UI_ABS_SETUP: u64 = 0x401c_5504;
pub const UI_SET_EVBIT: u64 = 0x4004_5564;
pub const UI_SET_KEYBIT: u64 = 0x4004_5565;
pub const UI_SET_RELBIT: u64 = 0x4004_5566;
pub const UI_SET_ABSBIT: u64 = 0x4004_5567;
pub const UI_SET_FFBIT: u64 = 0x4004_556b;
pub const UI_SET_PROPBIT: u64 = 0x4004_556e;
pub const UI_BEGIN_FF_UPLOAD: u64 = 0xc068_55c8;
pub const UI_END_FF_UPLOAD: u64 = 0x4068_55c9;
pub const UI_BEGIN_FF_ERASE: u64 = 0xc00c_55ca;
pub const UI_END_FF_ERASE: u64 = 0x400c_55cb;

// Event types
pub const EV_SYN: u16 = 0x00;
pub const EV_KEY: u16 = 0x01;
pub const EV_REL: u16 = 0x02;
pub const EV_ABS: u16 = 0x03;
pub const EV_FF: u16 = 0x15;
pub const EV_UINPUT: u16 = 0x0101;

pub const SYN_REPORT: u16 = 0;

// EV_UINPUT codes
pub const UI_FF_UPLOAD: u16 = 1;
pub const UI_FF_ERASE: u16 = 2;

// Input properties
pub const INPUT_PROP_DIRECT: u16 = 0x01;

// Bus types
pub const BUS_USB: u16 = 0x03;
pub const BUS_VIRTUAL: u16 = 0x06;

// Relative axes
pub const REL_X: u16 = 0x00;
pub const REL_Y: u16 = 0x01;
pub const REL_HWHEEL: u16 = 0x06;
pub const REL_WHEEL: u16 = 0x08;
pub const REL_WHEEL_HI_RES: u16 = 0x0b;
pub const REL_HWHEEL_HI_RES: u16 = 0x0c;

// Absolute axes
pub const ABS_X: u16 = 0x00;
pub const ABS_Y: u16 = 0x01;
pub const ABS_Z: u16 = 0x02;
pub const ABS_RX: u16 = 0x03;
pub const ABS_RY: u16 = 0x04;
pub const ABS_RZ: u16 = 0x05;
pub const ABS_HAT0X: u16 = 0x10;
pub const ABS_HAT0Y: u16 = 0x11;

// Mouse buttons
pub const BTN_LEFT: u16 = 0x110;
pub const BTN_RIGHT: u16 = 0x111;
pub const BTN_MIDDLE: u16 = 0x112;
pub const BTN_SIDE: u16 = 0x113;
pub const BTN_EXTRA: u16 = 0x114;

// Gamepad buttons (Xbox 360 / xpad standard)
pub const BTN_SOUTH: u16 = 0x130; // A
pub const BTN_EAST: u16 = 0x131;  // B
pub const BTN_NORTH: u16 = 0x133; // X
pub const BTN_WEST: u16 = 0x134;  // Y
pub const BTN_TL: u16 = 0x136;    // LB
pub const BTN_TR: u16 = 0x137;    // RB
pub const BTN_SELECT: u16 = 0x13a; // Back
pub const BTN_START: u16 = 0x13b;  // Start
pub const BTN_MODE: u16 = 0x13c;   // Guide
pub const BTN_THUMBL: u16 = 0x13d; // LS
pub const BTN_THUMBR: u16 = 0x13e; // RS

// Force feedback
pub const FF_RUMBLE: u16 = 0x50;

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct TimeVal {
    pub tv_sec: i64,
    pub tv_usec: i64,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct InputEvent {
    pub time: TimeVal,
    pub r#type: u16,
    pub code: u16,
    pub value: i32,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct InputId {
    pub bustype: u16,
    pub vendor: u16,
    pub product: u16,
    pub version: u16,
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct UinputSetup {
    pub id: InputId,
    pub name: [u8; 80],
    pub ff_effects_max: u32,
}

impl UinputSetup {
    pub fn new(id: InputId, name_str: &str, ff_effects_max: u32) -> Self {
        let mut name = [0u8; 80];
        let bytes = name_str.as_bytes();
        let len = bytes.len().min(79);
        name[..len].copy_from_slice(&bytes[..len]);
        Self {
            id,
            name,
            ff_effects_max,
        }
    }
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct InputAbsInfo {
    pub value: i32,
    pub minimum: i32,
    pub maximum: i32,
    pub fuzz: i32,
    pub flat: i32,
    pub resolution: i32,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct UinputAbsSetup {
    pub code: u16,
    pub _pad: u16,
    pub absinfo: InputAbsInfo,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct FfTrigger {
    pub button: u16,
    pub interval: u16,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct FfReplay {
    pub length: u16,
    pub delay: u16,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct FfRumbleEffect {
    pub strong_magnitude: u16,
    pub weak_magnitude: u16,
}

/// Matches `struct ff_effect` (48 bytes on x86_64 Linux, union `u` at offset 16).
#[repr(C)]
#[derive(Clone, Copy)]
pub struct FfEffect {
    pub r#type: u16,
    pub id: i16,
    pub direction: u16,
    pub trigger: FfTrigger,
    pub replay: FfReplay,
    pub _pad: u16,
    pub u: [u8; 32],
}

impl Default for FfEffect {
    fn default() -> Self {
        Self {
            r#type: 0,
            id: 0,
            direction: 0,
            trigger: FfTrigger::default(),
            replay: FfReplay::default(),
            _pad: 0,
            u: [0u8; 32],
        }
    }
}

impl FfEffect {
    pub fn rumble(&self) -> Option<FfRumbleEffect> {
        if self.r#type != FF_RUMBLE {
            return None;
        }
        let strong = u16::from_ne_bytes([self.u[0], self.u[1]]);
        let weak = u16::from_ne_bytes([self.u[2], self.u[3]]);
        Some(FfRumbleEffect {
            strong_magnitude: strong,
            weak_magnitude: weak,
        })
    }
}

/// Matches `struct uinput_ff_upload` (104 bytes on x86_64 Linux).
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct UinputFfUpload {
    pub request_id: u32,
    pub retval: i32,
    pub effect: FfEffect,
    pub old: FfEffect,
}

/// Matches `struct uinput_ff_erase` (12 bytes on x86_64 Linux).
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct UinputFfErase {
    pub request_id: u32,
    pub retval: i32,
    pub effect_id: u32,
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct PollFd {
    pub fd: i32,
    pub events: i16,
    pub revents: i16,
}

extern "C" {
    fn open(path: *const c_char, oflag: i32, ...) -> i32;
    fn close(fd: i32) -> i32;
    fn read(fd: i32, buf: *mut c_void, count: usize) -> isize;
    fn write(fd: i32, buf: *const c_void, count: usize) -> isize;
    fn ioctl(fd: i32, request: u64, ...) -> i32;
    fn poll(fds: *mut PollFd, nfds: u64, timeout: i32) -> i32;
}

pub fn open_uinput() -> io::Result<RawFd> {
    let paths: &[&CStr] = &[c"/dev/uinput", c"/dev/input/uinput"];
    let mut last_err = io::Error::new(io::ErrorKind::NotFound, "uinput not found");
    for path in paths {
        let fd = unsafe { open(path.as_ptr(), O_RDWR | O_NONBLOCK | O_CLOEXEC) };
        if fd >= 0 {
            return Ok(fd);
        }
        last_err = io::Error::last_os_error();
    }
    Err(last_err)
}

pub fn close_fd(fd: RawFd) {
    unsafe {
        close(fd);
    }
}

pub fn ioctl_none(fd: RawFd, req: u64) -> io::Result<()> {
    let rc = unsafe { ioctl(fd, req) };
    if rc < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub fn ioctl_int(fd: RawFd, req: u64, val: i32) -> io::Result<()> {
    let rc = unsafe { ioctl(fd, req, val) };
    if rc < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub fn ioctl_ptr<T>(fd: RawFd, req: u64, ptr: *mut T) -> io::Result<()> {
    let rc = unsafe { ioctl(fd, req, ptr) };
    if rc < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub fn write_events(fd: RawFd, events: &[InputEvent]) -> io::Result<()> {
    if events.is_empty() {
        return Ok(());
    }
    let bytes = std::mem::size_of_val(events);
    let ptr = events.as_ptr().cast();
    let written = unsafe { write(fd, ptr, bytes) };
    if written < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub fn read_event(fd: RawFd) -> io::Result<Option<InputEvent>> {
    let mut ev = InputEvent::default();
    let size = std::mem::size_of::<InputEvent>();
    let n = unsafe { read(fd, (&mut ev as *mut InputEvent).cast(), size) };
    if n < 0 {
        let err = io::Error::last_os_error();
        if err.kind() == io::ErrorKind::WouldBlock {
            return Ok(None);
        }
        return Err(err);
    }
    if (n as usize) < size {
        return Ok(None);
    }
    Ok(Some(ev))
}

pub fn poll_fd(fd: RawFd, timeout_ms: i32) -> io::Result<bool> {
    let mut pfd = PollFd {
        fd,
        events: POLLIN,
        revents: 0,
    };
    let rc = unsafe { poll(&mut pfd, 1, timeout_ms) };
    if rc < 0 {
        let err = io::Error::last_os_error();
        if err.kind() == io::ErrorKind::Interrupted {
            return Ok(false);
        }
        return Err(err);
    }
    Ok(rc > 0 && (pfd.revents & (POLLIN | POLLHUP | POLLERR)) != 0)
}

pub fn ev(r#type: u16, code: u16, value: i32) -> InputEvent {
    InputEvent {
        time: TimeVal::default(),
        r#type,
        code,
        value,
    }
}

pub fn syn() -> InputEvent {
    ev(EV_SYN, SYN_REPORT, 0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::mem::{offset_of, size_of};

    #[test]
    fn abi_sizes_match_linux_x86_64() {
        assert_eq!(size_of::<InputEvent>(), 24);
        assert_eq!(size_of::<UinputSetup>(), 92);
        assert_eq!(size_of::<UinputAbsSetup>(), 28);
        assert_eq!(size_of::<FfEffect>(), 48);
        assert_eq!(size_of::<UinputFfUpload>(), 104);
        assert_eq!(size_of::<UinputFfErase>(), 12);
        assert_eq!(offset_of!(UinputFfUpload, effect), 8);
        assert_eq!(offset_of!(FfEffect, u), 16);
    }
}
