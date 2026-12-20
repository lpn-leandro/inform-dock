use tauri::{AppHandle, PhysicalPosition, PhysicalSize, Position, Size, WebviewWindow};
#[cfg(target_os = "windows")]
use windows_sys::Win32::Foundation::{HWND, POINT};
#[cfg(target_os = "windows")]
use windows_sys::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromPoint,
};
#[cfg(target_os = "windows")]
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetCursorPos, GetForegroundWindow, SetForegroundWindow,
};

use crate::config::MonitorChoice;

#[derive(Clone, Copy, Debug)]
pub struct WorkArea {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

#[derive(Clone, Copy, Debug)]
pub struct Screen {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub scale: f64,
}

#[cfg(target_os = "windows")]
pub fn cursor_position() -> Option<(i32, i32)> {
    let mut point = POINT { x: 0, y: 0 };
    let ok = unsafe { GetCursorPos(&mut point) };
    if ok != 0 {
        Some((point.x, point.y))
    } else {
        None
    }
}

#[cfg(not(target_os = "windows"))]
pub fn cursor_position() -> Option<(i32, i32)> {
    None
}

#[cfg(target_os = "windows")]
pub fn foreground_window() -> isize {
    unsafe { GetForegroundWindow() as isize }
}

#[cfg(not(target_os = "windows"))]
pub fn foreground_window() -> isize {
    0
}

#[cfg(target_os = "windows")]
pub fn restore_foreground(raw: isize) {
    if raw != 0 {
        unsafe {
            SetForegroundWindow(raw as HWND);
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn restore_foreground(_raw: isize) {}

/// Área útil (desconta a barra de tarefas) do monitor que contém o ponto.
#[cfg(target_os = "windows")]
fn work_area_at(x: i32, y: i32) -> Option<WorkArea> {
    unsafe {
        let monitor = MonitorFromPoint(POINT { x, y }, MONITOR_DEFAULTTONEAREST);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(monitor, &mut info) == 0 {
            return None;
        }
        Some(WorkArea {
            left: info.rcWork.left,
            top: info.rcWork.top,
            right: info.rcWork.right,
            bottom: info.rcWork.bottom,
        })
    }
}

#[cfg(not(target_os = "windows"))]
fn work_area_at(_x: i32, _y: i32) -> Option<WorkArea> {
    None
}

pub fn screens(app: &AppHandle) -> Vec<Screen> {
    app.available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|monitor| {
            let pos = monitor.position();
            let size = monitor.size();
            Screen {
                x: pos.x,
                y: pos.y,
                width: size.width as i32,
                height: size.height as i32,
                scale: monitor.scale_factor(),
            }
        })
        .collect()
}

fn contains(screen: &Screen, x: i32, y: i32) -> bool {
    x >= screen.x && x < screen.x + screen.width && y >= screen.y && y < screen.y + screen.height
}

pub fn primary_screen(app: &AppHandle) -> Option<Screen> {
    let primary = app.primary_monitor().ok().flatten()?;
    let pos = primary.position();
    let size = primary.size();
    Some(Screen {
        x: pos.x,
        y: pos.y,
        width: size.width as i32,
        height: size.height as i32,
        scale: primary.scale_factor(),
    })
}

pub fn pick_screen(app: &AppHandle, choice: &MonitorChoice) -> Option<Screen> {
    let list = screens(app);
    if list.is_empty() {
        return None;
    }

    match choice {
        MonitorChoice::Index(index) => list.get(*index).copied(),
        MonitorChoice::Named(name) => match name.as_str() {
            "cursor" => {
                let (x, y) = cursor_position().unwrap_or((0, 0));
                list.iter()
                    .copied()
                    .find(|s| contains(s, x, y))
                    .or_else(|| primary_screen(app))
                    .or_else(|| list.first().copied())
            }
            "rightmost" => list
                .iter()
                .copied()
                .max_by_key(|s| s.x.saturating_add(s.width)),
            "leftmost" => list.iter().copied().min_by_key(|s| s.x),
            "primary" => primary_screen(app),
            _ => list.first().copied(),
        },
    }
}

pub fn layout(app: &AppHandle, monitor: &MonitorChoice) -> (WorkArea, f64) {
    if let Some(screen) = pick_screen(app, monitor) {
        let cx = screen.x + screen.width / 2;
        let cy = screen.y + screen.height / 2;
        let area = work_area_at(cx, cy).unwrap_or(WorkArea {
            left: screen.x,
            top: screen.y,
            right: screen.x + screen.width,
            bottom: screen.y + screen.height,
        });
        return (area, screen.scale);
    }

    (
        WorkArea {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1080,
        },
        1.0,
    )
}

pub struct PlaceTarget<'a> {
    pub window: &'a WebviewWindow,
    pub position: (i32, i32),
    pub size: (u32, u32),
}

pub fn apply_placement(target: PlaceTarget<'_>) {
    let PlaceTarget {
        window,
        position: (x, y),
        size: (w, h),
    } = target;
    let size_ok = window
        .outer_size()
        .map(|s| s.width == w && s.height == h)
        .unwrap_or(false);
    let pos_ok = window
        .outer_position()
        .map(|p| p.x == x && p.y == y)
        .unwrap_or(false);
    if !pos_ok {
        let _ = window.set_position(Position::Physical(PhysicalPosition::new(x, y)));
    }
    if !size_ok {
        let _ = window.set_size(Size::Physical(PhysicalSize::new(w, h)));
    }
}
