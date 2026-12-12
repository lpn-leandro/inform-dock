use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt;
use tracing::error;

use crate::config::{
    Align, Config, MIN_OPACITY, MonitorChoice, PanelHeight, Side, Theme, save_config,
};
use crate::db::{self, StorageSnapshot};
use crate::panel::{MIN_HEIGHT, MIN_WIDTH, Panel, PanelState, collapse, emit_state, place, toggle};
use crate::platform::layout;
use crate::settings::{Settings, build_settings};

#[tauri::command]
pub fn panel_state(panel: State<'_, Panel>) -> PanelState {
    PanelState {
        open: panel.is_open(),
        side: panel.side(),
    }
}

#[tauri::command]
pub fn panel_close(app: AppHandle, panel: State<'_, Panel>) {
    collapse(&app, &panel);
}

#[tauri::command]
pub fn panel_toggle(app: AppHandle, panel: State<'_, Panel>) {
    toggle(&app, &panel);
}

#[tauri::command]
pub fn get_settings(app: AppHandle, panel: State<'_, Panel>) -> Settings {
    build_settings(&app, &panel)
}

#[tauri::command]
pub fn set_settings(app: AppHandle, panel: State<'_, Panel>, side: Side, monitor: MonitorChoice) {
    {
        let mut config = panel.config.lock().unwrap();
        config.side = side;
        config.monitor = monitor;
        persist_config(&app, &config);
    }

    let config = panel.config();
    let (area, scale) = layout(&app, &config.monitor);
    if let Some(window) = app.get_webview_window("main") {
        place(&window, area, scale, &config);
    }
    emit_state(&app, &panel, panel.is_open());
}

#[tauri::command]
pub fn set_panel_height(
    app: AppHandle,
    panel: State<'_, Panel>,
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
            persist_config(&app, &config);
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
pub fn set_panel_span(
    app: AppHandle,
    panel: State<'_, Panel>,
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
            persist_config(&app, &config);
        }
    }

    let config = panel.config();
    let (area, scale) = layout(&app, &config.monitor);
    if let Some(window) = app.get_webview_window("main") {
        place(&window, area, scale, &config);
    }
}

/// `persist: false` aplica só na hora (durante o arraste do slider) e não grava o arquivo.
#[tauri::command]
pub fn set_panel_opacity(app: AppHandle, panel: State<'_, Panel>, opacity: f64, persist: bool) {
    let mut config = panel.config.lock().unwrap();
    config.opacity = opacity.clamp(MIN_OPACITY, 1.0);
    if persist {
        persist_config(&app, &config);
    }
}

#[tauri::command]
pub fn set_theme(app: AppHandle, panel: State<'_, Panel>, theme: Theme) {
    let mut config = panel.config.lock().unwrap();
    config.theme = theme;
    persist_config(&app, &config);
}

#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let manager = app.autolaunch();
    if enabled {
        manager.enable().map_err(|err| err.to_string())?;
    } else {
        manager.disable().map_err(|err| err.to_string())?;
    }
    Ok(manager.is_enabled().unwrap_or(enabled))
}

#[tauri::command]
pub fn app_quit(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
pub fn storage_load(app: AppHandle) -> Result<db::LoadedSnapshot, String> {
    db::load(&app).map_err(|err| err.to_string())
}

#[tauri::command]
pub fn storage_save(app: AppHandle, snapshot: StorageSnapshot) -> Result<(), String> {
    db::save(&app, &snapshot).map_err(|err| err.to_string())
}
fn persist_config(app: &AppHandle, config: &Config) {
    if let Err(err) = save_config(app, config) {
        error!(error = %err, "falha ao gravar config.json");
    }
}
