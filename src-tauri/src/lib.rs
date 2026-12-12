use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Position, Size, WebviewWindow,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_autostart::ManagerExt;
use windows_sys::Win32::Foundation::{HWND, POINT};
use windows_sys::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetCursorPos, GetForegroundWindow, SetForegroundWindow,
};

/// Espessura do painel (largura no modo lateral, altura no modo topo/base), em pixels lógicos.
const PANEL_WIDTH: f64 = 380.0;
/// Faixa (na borda da tela) que dispara a abertura no hover.
const HOT_STRIP: f64 = 8.0;
/// Altura mínima do painel quando customizada.
const MIN_HEIGHT: f64 = 220.0;
/// Largura mínima do painel quando está no topo/base.
const MIN_WIDTH: f64 = 320.0;
/// Opacidade padrão e limites do fundo do painel.
const DEFAULT_OPACITY: f64 = 0.94;
const MIN_OPACITY: f64 = 0.4;
const POLL_INTERVAL: Duration = Duration::from_millis(35);
const COLLAPSE_DELAY: Duration = Duration::from_millis(600);
const CLOSE_ANIMATION: Duration = Duration::from_millis(320);
const RESYNC_INTERVAL: Duration = Duration::from_secs(3);

// ---------------------------------------------------------------------------
// Configuração
// ---------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Side {
    Left,
    Right,
    Top,
    Bottom,
}

impl Side {
    /// Painéis em cima/embaixo deslizam na vertical e podem ter largura própria.
    fn is_horizontal(self) -> bool {
        matches!(self, Side::Top | Side::Bottom)
    }
}

impl Default for Side {
    fn default() -> Self {
        Side::Right
    }
}

/// "primary" | "rightmost" | "leftmost" | "cursor" | índice do monitor (0, 1, 2…)
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(untagged)]
enum MonitorChoice {
    Named(String),
    Index(usize),
}

impl Default for MonitorChoice {
    fn default() -> Self {
        MonitorChoice::Named("primary".into())
    }
}

/// `"full"` ou um número em pixels lógicos.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(untagged)]
enum PanelHeight {
    Pixels(f64),
    Named(String),
}

impl Default for PanelHeight {
    fn default() -> Self {
        PanelHeight::Named("full".into())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Align {
    Top,
    Bottom,
}

impl Default for Align {
    fn default() -> Self {
        Align::Top
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Theme {
    Editorial,
    Glass,
}

impl Default for Theme {
    fn default() -> Self {
        Theme::Editorial
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Config {
    #[serde(default)]
    side: Side,
    #[serde(default)]
    monitor: MonitorChoice,
    /// Altura (modo lateral) ou espessura (modo topo/base): `"full"` ou px lógicos.
    #[serde(default)]
    height: PanelHeight,
    #[serde(default)]
    align: Align,
    /// Largura no modo topo/base: `"full"` (largura toda) ou px lógicos.
    #[serde(default)]
    width: PanelHeight,
    /// Deslocamento horizontal no modo topo/base, em px lógicos a partir da esquerda.
    #[serde(default)]
    offset: f64,
    /// Opacidade do fundo do painel (0.4 a 1.0).
    #[serde(default = "default_opacity")]
    opacity: f64,
    /// Tema visual: editorial ou glass.
    #[serde(default)]
    theme: Theme,
}

fn default_opacity() -> f64 {
    DEFAULT_OPACITY
}

impl Default for Config {
    fn default() -> Self {
        Self {
            side: Side::default(),
            monitor: MonitorChoice::default(),
            height: PanelHeight::default(),
            align: Align::default(),
            width: PanelHeight::default(),
            offset: 0.0,
            opacity: DEFAULT_OPACITY,
            theme: Theme::default(),
        }
    }
}

fn config_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join("config.json"))
}

fn load_config(app: &AppHandle) -> Config {
    if let Some(path) = config_path(app) {
        if let Ok(text) = std::fs::read_to_string(&path) {
            if let Ok(config) = serde_json::from_str::<Config>(&text) {
                return config;
            }
        }
        let config = Config::default();
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        if let Ok(text) = serde_json::to_string_pretty(&config) {
            let _ = std::fs::write(&path, text);
        }
        return config;
    }
    Config::default()
}

fn save_config(app: &AppHandle, config: &Config) {
    if let Some(path) = config_path(app) {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        if let Ok(text) = serde_json::to_string_pretty(config) {
            let _ = std::fs::write(&path, text);
        }
    }
}

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

#[derive(Clone)]
struct Panel {
    open: Arc<AtomicBool>,
    /// Aberto pelo atalho: não fecha sozinho quando o mouse sai.
    pinned: Arc<AtomicBool>,
    /// Janela que tinha o foco antes de abrirmos o painel.
    previous: Arc<Mutex<isize>>,
    config: Arc<Mutex<Config>>,
}

impl Panel {
    fn new(config: Config) -> Self {
        Self {
            open: Arc::new(AtomicBool::new(false)),
            pinned: Arc::new(AtomicBool::new(false)),
            previous: Arc::new(Mutex::new(0)),
            config: Arc::new(Mutex::new(config)),
        }
    }

    fn is_open(&self) -> bool {
        self.open.load(Ordering::Relaxed)
    }

    fn is_pinned(&self) -> bool {
        self.pinned.load(Ordering::Relaxed)
    }

    fn side(&self) -> Side {
        self.config.lock().unwrap().side
    }

    fn monitor(&self) -> MonitorChoice {
        self.config.lock().unwrap().monitor.clone()
    }

    fn config(&self) -> Config {
        self.config.lock().unwrap().clone()
    }
}

#[derive(Clone, Serialize)]
struct PanelState {
    open: bool,
    side: Side,
}

#[derive(Clone, Copy, Debug)]
struct WorkArea {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[derive(Clone, Copy, Debug)]
struct Screen {
    x: i32,
    y: i32,
    width: i32,
    height: i32,
    scale: f64,
}

// ---------------------------------------------------------------------------
// Win32: cursor, monitores, foco
// ---------------------------------------------------------------------------

fn cursor_position() -> Option<(i32, i32)> {
    let mut point = POINT { x: 0, y: 0 };
    let ok = unsafe { GetCursorPos(&mut point) };
    if ok != 0 {
        Some((point.x, point.y))
    } else {
        None
    }
}

fn foreground_window() -> isize {
    unsafe { GetForegroundWindow() as isize }
}

fn restore_foreground(raw: isize) {
    if raw != 0 {
        unsafe {
            SetForegroundWindow(raw as HWND);
        }
    }
}

/// Área útil (desconta a barra de tarefas) do monitor que contém o ponto.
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

fn screens(app: &AppHandle) -> Vec<Screen> {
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

fn primary_screen(app: &AppHandle) -> Option<Screen> {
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

fn pick_screen(app: &AppHandle, choice: &MonitorChoice) -> Option<Screen> {
    let list = screens(app);
    if list.is_empty() {
        return None;
    }

    match choice {
        MonitorChoice::Index(index) => list.get(*index).copied(),
        MonitorChoice::Named(name) => match name.as_str() {
            "cursor" => {
                let (x, y) = cursor_position().unwrap_or((0, 0));
                list.iter().copied().find(|s| contains(s, x, y))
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

fn layout(app: &AppHandle, monitor: &MonitorChoice) -> (WorkArea, f64) {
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

// ---------------------------------------------------------------------------
// Geometria e janela
// ---------------------------------------------------------------------------

/// (x, y, largura, altura, faixa sensível)
fn geometry(area: WorkArea, scale: f64, config: &Config) -> (i32, i32, u32, u32, i32) {
    let thickness = ((PANEL_WIDTH * scale).round() as i32).max(160);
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
            PanelHeight::Named(_) => thickness.min(area_h),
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

fn place(window: &WebviewWindow, area: WorkArea, scale: f64, config: &Config) {
    let (x, y, w, h, _) = geometry(area, scale, config);
    let size_ok = window
        .outer_size()
        .map(|s| s.width == w && s.height == h)
        .unwrap_or(false);
    let pos_ok = window
        .outer_position()
        .map(|p| p.x == x && p.y == y)
        .unwrap_or(false);
    if !size_ok {
        let _ = window.set_size(Size::Physical(PhysicalSize::new(w, h)));
    }
    if !pos_ok {
        let _ = window.set_position(Position::Physical(PhysicalPosition::new(x, y)));
    }
}

fn emit_state(app: &AppHandle, panel: &Panel, open: bool) {
    let _ = app.emit(
        "panel:state",
        PanelState {
            open,
            side: panel.side(),
        },
    );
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
    panel.open.store(true, Ordering::Relaxed);
    panel.pinned.store(pinned, Ordering::Relaxed);
    let config = panel.config();
    let _ = window.set_ignore_cursor_events(false);
    place(window, area, scale, &config);
    let _ = window.set_always_on_top(true);
    emit_state(app, panel, true);

    if focus {
        let previous = foreground_window();
        *panel.previous.lock().unwrap() = previous;
        let _ = window.set_focus();
    }
}

fn collapse(app: &AppHandle, panel: &Panel) {
    if !panel.open.swap(false, Ordering::Relaxed) {
        return;
    }
    panel.pinned.store(false, Ordering::Relaxed);
    emit_state(app, panel, false);

    // Devolve o foco para a janela que estava ativa antes de abrirmos.
    let previous = std::mem::replace(&mut *panel.previous.lock().unwrap(), 0);
    if previous != 0 {
        restore_foreground(previous);
    }

    // Só devolve o "clique através" depois da animação, e se continuar fechado.
    let app = app.clone();
    let open = panel.open.clone();
    std::thread::spawn(move || {
        std::thread::sleep(CLOSE_ANIMATION);
        if !open.load(Ordering::Relaxed) {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_ignore_cursor_events(true);
            }
        }
    });
}

fn toggle(app: &AppHandle, panel: &Panel) {
    if panel.is_open() {
        collapse(app, panel);
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let (area, scale) = layout(app, &panel.monitor());
    expand(app, &window, area, scale, true, true, panel);
}

fn spawn_poller(app: AppHandle, panel: Panel) {
    std::thread::spawn(move || {
        let mut left_at: Option<Instant> = None;
        let mut last_sync = Instant::now() - RESYNC_INTERVAL;

        loop {
            std::thread::sleep(POLL_INTERVAL);

            let Some(window) = app.get_webview_window("main") else {
                continue;
            };
            let config = panel.config();
            let (area, scale) = layout(&app, &config.monitor);
            let (px, py, pw, ph, hot) = geometry(area, scale, &config);
            let pw = pw as i32;
            let ph = ph as i32;
            let side = config.side;

            if !panel.is_open() {
                if last_sync.elapsed() >= RESYNC_INTERVAL {
                    place(&window, area, scale, &config);
                    last_sync = Instant::now();
                }

                let Some((cx, cy)) = cursor_position() else {
                    continue;
                };
                let on_strip = match side {
                    Side::Right => {
                        cy >= py
                            && cy <= py + ph
                            && cx >= px + pw - hot
                            && cx <= px + pw + 1
                    }
                    Side::Left => cy >= py && cy <= py + ph && cx <= px + hot && cx >= px - 1,
                    Side::Top => {
                        cx >= px
                            && cx <= px + pw
                            && cy >= py - 1
                            && cy <= py + hot
                    }
                    Side::Bottom => {
                        cx >= px
                            && cx <= px + pw
                            && cy >= py + ph - hot
                            && cy <= py + ph + 1
                    }
                };
                if on_strip {
                    last_sync = Instant::now() - RESYNC_INTERVAL;
                    expand(&app, &window, area, scale, false, false, &panel);
                }
            } else if panel.is_pinned() {
                // Fixado pelo atalho: permanece aberto até novo Ctrl+Space / Esc.
                left_at = None;
            } else {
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

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------

#[derive(Serialize)]
struct MonitorInfo {
    index: usize,
    label: String,
    width: i32,
    height: i32,
    primary: bool,
}

#[derive(Serialize)]
struct Settings {
    side: Side,
    monitor: MonitorChoice,
    /// Índice do monitor em uso agora (resolvido a partir de `monitor`).
    active_index: Option<usize>,
    monitors: Vec<MonitorInfo>,
    height: PanelHeight,
    align: Align,
    /// Altura útil do monitor em pixels lógicos (limite máximo do arraste).
    available_height: f64,
    /// Espessura atual do painel em pixels lógicos.
    thickness: f64,
    width: PanelHeight,
    offset: f64,
    /// Largura útil do monitor em pixels lógicos.
    available_width: f64,
    /// Largura atual da janela em pixels lógicos.
    length: f64,
    /// Fator de escala do monitor em uso.
    scale: f64,
    /// Se o app está registrado para iniciar com o Windows.
    autostart: bool,
    /// Opacidade do fundo do painel (0.4 a 1.0).
    opacity: f64,
    /// Tema visual em uso.
    theme: Theme,
}

fn monitor_infos(app: &AppHandle) -> Vec<MonitorInfo> {
    let primary = primary_screen(app);
    screens(app)
        .iter()
        .enumerate()
        .map(|(index, screen)| MonitorInfo {
            index,
            label: format!("Monitor {}", index + 1),
            width: screen.width,
            height: screen.height,
            primary: primary
                .map(|p| p.x == screen.x && p.y == screen.y)
                .unwrap_or(false),
        })
        .collect()
}

// ---------------------------------------------------------------------------
// Comandos
// ---------------------------------------------------------------------------

#[tauri::command]
fn panel_state(panel: tauri::State<'_, Panel>) -> PanelState {
    PanelState {
        open: panel.is_open(),
        side: panel.side(),
    }
}

#[tauri::command]
fn panel_close(app: AppHandle, panel: tauri::State<'_, Panel>) {
    collapse(&app, &panel);
}

#[tauri::command]
fn panel_toggle(app: AppHandle, panel: tauri::State<'_, Panel>) {
    toggle(&app, &panel);
}

#[tauri::command]
fn get_settings(app: AppHandle, panel: tauri::State<'_, Panel>) -> Settings {
    let config = panel.config();
    let active_index = pick_screen(&app, &config.monitor).and_then(|active| {
        screens(&app)
            .iter()
            .position(|screen| screen.x == active.x && screen.y == active.y)
    });
    let (area, scale) = layout(&app, &config.monitor);
    let available_height = ((area.bottom - area.top) as f64 / scale).round();
    let available_width = ((area.right - area.left) as f64 / scale).round();
    let (_, _, w, h, _) = geometry(area, scale, &config);

    Settings {
        side: config.side,
        monitor: config.monitor,
        active_index,
        monitors: monitor_infos(&app),
        height: config.height,
        align: config.align,
        available_height,
        thickness: (h as f64 / scale).round(),
        width: config.width,
        offset: config.offset,
        available_width,
        length: (w as f64 / scale).round(),
        scale,
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        opacity: config.opacity,
        theme: config.theme,
    }
}

#[tauri::command]
fn set_panel_height(
    app: AppHandle,
    panel: tauri::State<'_, Panel>,
    height: Option<f64>,
    align: Option<Align>,
    persist: bool,
) {
    {
        let mut config = panel.config.lock().unwrap();
        config.height = match height {
            Some(pixels) => PanelHeight::Pixels(pixels.max(MIN_HEIGHT)),
            None => PanelHeight::Named("full".into()),
        };
        if let Some(value) = align {
            config.align = value;
        }
        if persist {
            save_config(&app, &config);
        }
    }

    let config = panel.config();
    let (area, scale) = layout(&app, &config.monitor);
    if let Some(window) = app.get_webview_window("main") {
        place(&window, area, scale, &config);
    }
}

/// Ajusta largura e/ou posição horizontal (modo topo/base).
/// `width: None` significa largura total; `offset: None` mantém a posição atual.
#[tauri::command]
fn set_panel_span(
    app: AppHandle,
    panel: tauri::State<'_, Panel>,
    width: Option<f64>,
    offset: Option<f64>,
    persist: bool,
) {
    {
        let mut config = panel.config.lock().unwrap();
        config.width = match width {
            Some(pixels) => PanelHeight::Pixels(pixels.max(MIN_WIDTH)),
            None => PanelHeight::Named("full".into()),
        };
        if let Some(value) = offset {
            config.offset = value.max(0.0);
        }
        if persist {
            save_config(&app, &config);
        }
    }

    let config = panel.config();
    let (area, scale) = layout(&app, &config.monitor);
    if let Some(window) = app.get_webview_window("main") {
        place(&window, area, scale, &config);
    }
}

#[tauri::command]
fn set_settings(app: AppHandle, panel: tauri::State<'_, Panel>, side: Side, monitor: MonitorChoice) {
    {
        let mut config = panel.config.lock().unwrap();
        config.side = side;
        config.monitor = monitor;
        save_config(&app, &config);
    }

    let config = panel.config();
    let (area, scale) = layout(&app, &config.monitor);
    if let Some(window) = app.get_webview_window("main") {
        place(&window, area, scale, &config);
    }
    emit_state(&app, &panel, panel.is_open());
}

/// `persist: false` aplica só na hora (durante o arraste do slider) e não grava o arquivo.
#[tauri::command]
fn set_panel_opacity(
    app: AppHandle,
    panel: tauri::State<'_, Panel>,
    opacity: f64,
    persist: bool,
) {
    let mut config = panel.config.lock().unwrap();
    config.opacity = opacity.clamp(MIN_OPACITY, 1.0);
    if persist {
        save_config(&app, &config);
    }
}

#[tauri::command]
fn set_theme(app: AppHandle, panel: tauri::State<'_, Panel>, theme: Theme) {
    let mut config = panel.config.lock().unwrap();
    config.theme = theme;
    save_config(&app, &config);
}

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let manager = app.autolaunch();
    if enabled {
        manager.enable().map_err(|err| err.to_string())?;
    } else {
        manager.disable().map_err(|err| err.to_string())?;
    }
    Ok(manager.is_enabled().unwrap_or(enabled))
}

#[tauri::command]
fn app_quit(app: AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        let panel = app.state::<Panel>().inner().clone();
                        toggle(app, &panel);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            panel_state,
            panel_close,
            panel_toggle,
            get_settings,
            set_settings,
            set_panel_height,
            set_panel_span,
            set_panel_opacity,
            set_theme,
            set_autostart,
            app_quit
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let config = load_config(&handle);
            let panel = Panel::new(config);
            app.manage(panel.clone());

            let shortcut = Shortcut::new(Some(Modifiers::CONTROL), Code::Space);
            app.global_shortcut()
                .register(shortcut)
                .map_err(|err| format!("nao foi possivel registrar Ctrl+Space: {err}"))?;

            let config = panel.config();
            let (area, scale) = layout(&handle, &config.monitor);
            if let Some(window) = app.get_webview_window("main") {
                place(&window, area, scale, &config);
                let _ = window.set_ignore_cursor_events(true);
                let _ = window.show();
            }

            spawn_poller(handle, panel.clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
