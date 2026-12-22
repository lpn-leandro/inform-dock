use std::sync::{
    Arc, Mutex, MutexGuard,
    atomic::{AtomicBool, Ordering},
};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use crate::config::{Align, Config, MonitorChoice, PanelHeight, Side};
use crate::platform::{
    PlaceTarget, WorkArea, apply_placement, cursor_position, foreground_window, layout,
    restore_foreground,
};

/// Espessura do painel (largura no modo lateral, altura no modo topo/base), em pixels lógicos.
pub const PANEL_WIDTH: f64 = 380.0;
/// Comprimento da alça centralizada na borda (em px lógicos).
const HANDLE_LENGTH: f64 = 96.0;
/// Espessura da área sensível ao mouse sobre a alça (em px lógicos).
const HOT_STRIP: f64 = 12.0;
/// Pequeno atraso sobre a alça para exibir o destaque branco/expansão antes de abrir.
const HANDLE_OPEN_DELAY: Duration = Duration::from_millis(140);
/// Altura mínima do painel quando customizada.
pub const MIN_HEIGHT: f64 = 220.0;
/// Largura mínima do painel quando está no topo/base.
pub const MIN_WIDTH: f64 = 320.0;
/// Espessura mínima do painel nos modos esquerda/direita.
pub const MIN_THICKNESS: f64 = 260.0;
const POLL_INTERVAL: Duration = Duration::from_millis(35);
const COLLAPSE_DELAY: Duration = Duration::from_millis(600);
const CLOSE_ANIMATION: Duration = Duration::from_millis(320);
const RESYNC_INTERVAL: Duration = Duration::from_secs(3);

#[derive(Clone)]
pub struct Panel {
    open: Arc<AtomicBool>,
    /// Aberto pelo atalho: não fecha sozinho quando o mouse sai.
    pinned: Arc<AtomicBool>,
    /// Janela que tinha o foco antes de abrirmos o painel.
    previous: Arc<Mutex<isize>>,
    pub config: Arc<Mutex<Config>>,
}

impl Panel {
    pub fn new(config: Config) -> Self {
        Self {
            open: Arc::new(AtomicBool::new(false)),
            pinned: Arc::new(AtomicBool::new(false)),
            previous: Arc::new(Mutex::new(0)),
            config: Arc::new(Mutex::new(config)),
        }
    }

    pub fn is_open(&self) -> bool {
        self.open.load(Ordering::Relaxed)
    }

    pub fn is_pinned(&self) -> bool {
        self.pinned.load(Ordering::Relaxed)
    }

    pub fn lock_config(&self) -> MutexGuard<'_, Config> {
        self.config
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn lock_previous(&self) -> MutexGuard<'_, isize> {
        self.previous
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn side(&self) -> Side {
        self.lock_config().side
    }

    pub fn monitor(&self) -> MonitorChoice {
        self.lock_config().monitor.clone()
    }

    pub fn config(&self) -> Config {
        self.lock_config().clone()
    }
}

#[derive(Clone, Serialize)]
pub struct PanelState {
    pub open: bool,
    pub side: Side,
}

/// (x, y, largura, altura, faixa sensível)
pub fn geometry(area: WorkArea, scale: f64, config: &Config) -> (i32, i32, u32, u32, i32) {
    let default_thickness = ((PANEL_WIDTH * scale).round() as i32).max(160);
    let min_h = ((MIN_HEIGHT * scale).round() as i32).max(120);
    let hot = ((HOT_STRIP * scale).round() as i32).max(2);

    if config.side.is_horizontal() {
        let area_w = (area.right - area.left).max(320);
        let area_h = (area.bottom - area.top).max(240);
        let min_w = ((MIN_WIDTH * scale).round() as i32).clamp(200, area_w);

        let w = match &config.width {
            PanelHeight::Pixels(pixels) => {
                ((pixels.max(MIN_WIDTH) * scale).round() as i32).clamp(min_w, area_w)
            }
            PanelHeight::Named(_) => area_w,
        };
        let h = match &config.height {
            PanelHeight::Pixels(pixels) => {
                ((pixels.max(MIN_HEIGHT) * scale).round() as i32).clamp(min_h, area_h)
            }
            PanelHeight::Named(_) => default_thickness.min(area_h),
        };

        let max_offset = (area_w - w).max(0);
        let offset = ((config.offset.max(0.0) * scale).round() as i32).clamp(0, max_offset);
        let x = area.left + offset;
        let y = match config.side {
            Side::Bottom => area.bottom - h,
            _ => area.top,
        };
        return (x, y, w as u32, h as u32, hot);
    }

    let full = (area.bottom - area.top).max(240);
    let area_w = (area.right - area.left).max(240);
    let thickness = match config.thickness {
        Some(pixels) => ((pixels.max(MIN_THICKNESS) * scale).round() as i32).clamp(200, area_w),
        None => default_thickness.min(area_w),
    };
    let h = match &config.height {
        PanelHeight::Pixels(pixels) => {
            ((pixels.max(MIN_HEIGHT) * scale).round() as i32).clamp(min_h, full)
        }
        PanelHeight::Named(_) => full,
    };
    let y = match config.align {
        Align::Bottom => area.bottom - h,
        Align::Top => area.top,
    };
    let x = match config.side {
        Side::Right => area.right - thickness,
        _ => area.left,
    };
    (x, y, thickness as u32, h as u32, hot)
}

pub fn place(window: &WebviewWindow, area: WorkArea, scale: f64, config: &Config) {
    let (x, y, w, h, _) = geometry(area, scale, config);
    apply_placement(PlaceTarget {
        window,
        position: (x, y),
        size: (w, h),
    });
}

pub fn emit_state(app: &AppHandle, panel: &Panel, open: bool) {
    let _ = app.emit(
        "panel:state",
        PanelState {
            open,
            side: panel.side(),
        },
    );
}

fn emit_handle_hover(app: &AppHandle, hovered: bool) {
    let _ = app.emit("panel:handle-hover", hovered);
}

/// Retorna `(x, y, largura, altura)` da alça centralizada onde o hover abre o painel.
pub fn handle_rect(area: WorkArea, scale: f64, config: &Config) -> (i32, i32, i32, i32) {
    let (px, py, pw, ph, hot) = geometry(area, scale, config);
    let pw = pw as i32;
    let ph = ph as i32;
    let len = ((HANDLE_LENGTH * scale).round() as i32).max(24);

    match config.side {
        Side::Right => {
            let h = len.min(ph);
            let y = py + (ph - h) / 2;
            (px + pw - hot, y, hot + 1, h)
        }
        Side::Left => {
            let h = len.min(ph);
            let y = py + (ph - h) / 2;
            (px - 1, y, hot + 1, h)
        }
        Side::Top => {
            let w = len.min(pw);
            let x = px + (pw - w) / 2;
            (x, py - 1, w, hot + 1)
        }
        Side::Bottom => {
            let w = len.min(pw);
            let x = px + (pw - w) / 2;
            (x, py + ph - hot, w, hot + 1)
        }
    }
}

pub fn is_on_handle(cx: i32, cy: i32, area: WorkArea, scale: f64, config: &Config) -> bool {
    let (hx, hy, hw, hh) = handle_rect(area, scale, config);
    cx >= hx && cx <= hx + hw && cy >= hy && cy <= hy + hh
}

fn expand(
    app: &AppHandle,
    window: &WebviewWindow,
    area: WorkArea,
    scale: f64,
    focus: bool,
    pinned: bool,
    panel: &Panel,
) {
    panel.open.store(true, Ordering::Release);
    panel.pinned.store(pinned, Ordering::Release);
    let config = panel.config();
    let _ = window.set_ignore_cursor_events(false);
    place(window, area, scale, &config);
    let _ = window.set_always_on_top(true);
    emit_state(app, panel, true);

    if focus {
        let previous = foreground_window();
        *panel.lock_previous() = previous;
        let _ = window.set_focus();
    }
}

pub fn collapse(app: &AppHandle, panel: &Panel) {
    if !panel.open.swap(false, Ordering::AcqRel) {
        return;
    }
    panel.pinned.store(false, Ordering::Release);
    emit_state(app, panel, false);

    // Devolve o foco para a janela que estava ativa antes de abrirmos.
    let previous = std::mem::replace(&mut *panel.lock_previous(), 0);
    if previous != 0 {
        restore_foreground(previous);
    }

    // Só devolve o "clique através" depois da animação, e se continuar fechado.
    let app = app.clone();
    let open = panel.open.clone();
    std::thread::spawn(move || {
        std::thread::sleep(CLOSE_ANIMATION);
        if !open.load(Ordering::Acquire)
            && let Some(window) = app.get_webview_window("main")
        {
            let _ = window.set_ignore_cursor_events(true);
        }
    });
}

pub fn open(app: &AppHandle, panel: &Panel) {
    if panel.is_open() {
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let (area, scale) = layout(app, &panel.monitor());
    expand(app, &window, area, scale, true, true, panel);
}

pub fn toggle(app: &AppHandle, panel: &Panel) {
    if panel.is_open() {
        collapse(app, panel);
        return;
    }
    open(app, panel);
}

pub fn spawn_poller(app: AppHandle, panel: Panel) {
    std::thread::spawn(move || {
        let mut left_at: Option<Instant> = None;
        let mut hover_since: Option<Instant> = None;
        let mut handle_hovered = false;
        let mut last_sync = Instant::now() - RESYNC_INTERVAL;
        let mut cached_layout: Option<(WorkArea, f64)> = None;
        let mut last_monitor: Option<MonitorChoice> = None;

        loop {
            std::thread::sleep(POLL_INTERVAL);

            let Some(window) = app.get_webview_window("main") else {
                continue;
            };
            let config = panel.config();

            if !panel.is_open() {
                let is_cursor =
                    matches!(&config.monitor, MonitorChoice::Named(name) if name == "cursor");
                let needs_resync = last_sync.elapsed() >= RESYNC_INTERVAL;
                let monitor_changed = last_monitor.as_ref() != Some(&config.monitor);

                let (area, scale) = match cached_layout {
                    Some(cached) if !is_cursor && !needs_resync && !monitor_changed => cached,
                    _ => {
                        let next = layout(&app, &config.monitor);
                        cached_layout = Some(next);
                        last_monitor = Some(config.monitor.clone());
                        next
                    }
                };

                if needs_resync {
                    place(&window, area, scale, &config);
                    last_sync = Instant::now();
                }

                let Some((cx, cy)) = cursor_position() else {
                    continue;
                };
                let on_handle = is_on_handle(cx, cy, area, scale, &config);
                if on_handle != handle_hovered {
                    handle_hovered = on_handle;
                    emit_handle_hover(&app, handle_hovered);
                }

                if on_handle {
                    let started = *hover_since.get_or_insert_with(Instant::now);
                    if started.elapsed() >= HANDLE_OPEN_DELAY {
                        hover_since = None;
                        handle_hovered = false;
                        emit_handle_hover(&app, false);
                        let (area, scale) = layout(&app, &config.monitor);
                        cached_layout = Some((area, scale));
                        last_sync = Instant::now() - RESYNC_INTERVAL;
                        expand(&app, &window, area, scale, false, false, &panel);
                    }
                } else {
                    hover_since = None;
                }
            } else if panel.is_pinned() {
                // Fixado pelo atalho: permanece aberto até novo Ctrl+Space / Esc.
                left_at = None;
                hover_since = None;
                if handle_hovered {
                    handle_hovered = false;
                    emit_handle_hover(&app, false);
                }
            } else {
                hover_since = None;
                if handle_hovered {
                    handle_hovered = false;
                    emit_handle_hover(&app, false);
                }
                let Some((cx, cy)) = cursor_position() else {
                    continue;
                };
                let inside = match (window.outer_position(), window.outer_size()) {
                    (Ok(pos), Ok(size)) => {
                        let right = pos.x + size.width as i32;
                        let bottom = pos.y + size.height as i32;
                        cx >= pos.x && cx < right && cy >= pos.y && cy < bottom
                    }
                    _ => true,
                };

                if inside {
                    left_at = None;
                } else {
                    let started = *left_at.get_or_insert_with(Instant::now);
                    if started.elapsed() >= COLLAPSE_DELAY {
                        left_at = None;
                        collapse(&app, &panel);
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn area() -> WorkArea {
        WorkArea {
            left: 0,
            top: 0,
            right: 1920,
            bottom: 1080,
        }
    }

    fn config(side: Side) -> Config {
        Config {
            side,
            ..Config::default()
        }
    }

    #[test]
    fn uses_default_thickness_for_vertical_sides() {
        let (x, _, w, h, _) = geometry(area(), 1.0, &config(Side::Right));
        assert_eq!(w, PANEL_WIDTH as u32);
        assert_eq!(h, 1080);
        assert_eq!(x, 1920 - PANEL_WIDTH as i32);
    }

    #[test]
    fn honors_custom_thickness_for_vertical_sides() {
        let mut cfg = config(Side::Left);
        cfg.thickness = Some(460.0);
        let (x, _, w, _, _) = geometry(area(), 1.0, &cfg);
        assert_eq!(w, 460);
        assert_eq!(x, 0);
    }

    #[test]
    fn clamps_thickness_to_the_screen_and_minimum() {
        let mut cfg = config(Side::Right);
        cfg.thickness = Some(10.0);
        let (_, _, w, _, _) = geometry(area(), 1.0, &cfg);
        assert_eq!(w, MIN_THICKNESS as u32);

        cfg.thickness = Some(5000.0);
        let (_, _, w, _, _) = geometry(area(), 1.0, &cfg);
        assert_eq!(w, 1920);
    }

    #[test]
    fn custom_thickness_does_not_change_horizontal_panels() {
        let mut cfg = config(Side::Top);
        cfg.thickness = Some(460.0);
        let (_, _, w, h, _) = geometry(area(), 1.0, &cfg);
        assert_eq!(w, 1920);
        assert_eq!(h, PANEL_WIDTH as u32);
    }

    #[test]
    fn triggers_only_on_the_centered_handle_not_the_whole_edge() {
        let right = config(Side::Right);
        // Centro vertical (y = 540) na borda direita (x = 1918) deve ativar.
        assert!(is_on_handle(1918, 540, area(), 1.0, &right));
        // Topo e base da mesma borda direita NÃO devem ativar.
        assert!(!is_on_handle(1918, 100, area(), 1.0, &right));
        assert!(!is_on_handle(1918, 980, area(), 1.0, &right));
        // Longe da borda NÃO deve ativar.
        assert!(!is_on_handle(1800, 540, area(), 1.0, &right));

        let bottom = config(Side::Bottom);
        // Centro horizontal (x = 960) na borda inferior (y = 1078) deve ativar.
        assert!(is_on_handle(960, 1078, area(), 1.0, &bottom));
        // Cantos da borda inferior NÃO devem ativar.
        assert!(!is_on_handle(200, 1078, area(), 1.0, &bottom));
        assert!(!is_on_handle(1720, 1078, area(), 1.0, &bottom));
    }
}
