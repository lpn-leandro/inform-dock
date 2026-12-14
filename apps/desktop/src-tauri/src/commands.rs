use std::path::Path;

use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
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

/// Habilita/desabilita um módulo de topo. Módulos desconhecidos são recusados
/// para que o `config.json` não acumule chaves inválidas.
#[tauri::command]
pub fn set_module_enabled(
    app: AppHandle,
    panel: State<'_, Panel>,
    module: String,
    enabled: bool,
) -> Result<(), String> {
    let mut config = panel.config.lock().unwrap();
    match module.as_str() {
        "notes" => config.modules.notes = enabled,
        "giveaways" => config.modules.giveaways = enabled,
        other => return Err(format!("módulo desconhecido: {other}")),
    }
    persist_config(&app, &config);
    Ok(())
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
pub async fn storage_load(app: AppHandle) -> Result<db::LoadedSnapshot, String> {
    tauri::async_runtime::spawn_blocking(move || db::load(&app).map_err(|err| err.to_string()))
        .await
        .map_err(|err| err.to_string())?
}

#[tauri::command]
pub async fn storage_save(app: AppHandle, snapshot: StorageSnapshot) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        db::save(&app, &snapshot).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())?
}

/// Abre o diálogo de salvar e grava um backup JSON das notas e marcadores.
/// Retorna `None` quando o usuário cancela.
#[tauri::command]
pub async fn storage_export(app: AppHandle) -> Result<Option<String>, String> {
    let dialog_app = app.clone();
    let selected = tauri::async_runtime::spawn_blocking(move || {
        dialog_app
            .dialog()
            .file()
            .add_filter("Backup do Info Desk", &["json"])
            .set_file_name("info-desk-backup.json")
            .blocking_save_file()
    })
    .await
    .map_err(|err| err.to_string())?;

    let Some(path) = selected else {
        return Ok(None);
    };
    let mut path = path.into_path().map_err(|err| err.to_string())?;
    if path.extension().is_none() {
        path.set_extension("json");
    }
    let display = path.display().to_string();

    tauri::async_runtime::spawn_blocking(move || {
        db::export_to(&app, &path).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())??;

    Ok(Some(display))
}

/// Abre o diálogo de abrir e substitui os dados atuais pelo backup escolhido.
/// Retorna `None` quando o usuário cancela.
#[tauri::command]
pub async fn storage_import(app: AppHandle) -> Result<Option<db::ImportOutcome>, String> {
    let dialog_app = app.clone();
    let selected = tauri::async_runtime::spawn_blocking(move || {
        dialog_app
            .dialog()
            .file()
            .add_filter("Backup do Info Desk", &["json"])
            .blocking_pick_file()
    })
    .await
    .map_err(|err| err.to_string())?;

    let Some(path) = selected else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|err| err.to_string())?;

    tauri::async_runtime::spawn_blocking(move || {
        db::import_from(&app, &path).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())?
    .map(Some)
}

#[tauri::command]
pub async fn storage_diagnostics(app: AppHandle) -> Result<db::StorageDiagnostics, String> {
    tauri::async_runtime::spawn_blocking(move || {
        db::diagnostics(&app).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
pub async fn storage_restore_latest(app: AppHandle) -> Result<Option<db::RestoreOutcome>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        db::restore_latest(&app).map_err(|err| err.to_string())
    })
    .await
    .map_err(|err| err.to_string())?
}

#[tauri::command]
pub fn storage_open_folder(app: AppHandle) -> Result<String, String> {
    let dir = db::data_dir(&app).map_err(|err| err.to_string())?;
    open_in_file_manager(&dir).map_err(|err| err.to_string())?;
    Ok(dir.display().to_string())
}

#[tauri::command]
pub async fn confirm_action(
    app: AppHandle,
    title: String,
    message: String,
) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .message(message)
            .title(title)
            .buttons(MessageDialogButtons::OkCancel)
            .blocking_show()
    })
    .await
    .map_err(|err| err.to_string())
}

/// Abre um link http(s) no navegador padrão, sem passar por um shell.
#[tauri::command]
pub fn open_external(url: String) -> Result<(), String> {
    let parsed = url::Url::parse(&url).map_err(|_| "link inválido".to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") || parsed.host().is_none() {
        return Err("apenas links http(s) são permitidos".to_string());
    }
    open_url(parsed.as_str()).map_err(|err| err.to_string())
}

fn open_url(url: &str) -> std::io::Result<()> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32")
            .arg("url.dll,FileProtocolHandler")
            .arg(url)
            .spawn()
            .map(|_| ())
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(url)
            .spawn()
            .map(|_| ())
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map(|_| ())
    }
}

fn open_in_file_manager(path: &Path) -> std::io::Result<()> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(path)
            .spawn()
            .map(|_| ())
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(path)
            .spawn()
            .map(|_| ())
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map(|_| ())
    }
}

pub(crate) fn persist_config(app: &AppHandle, config: &Config) {
    if let Err(err) = save_config(app, config) {
        error!(error = %err, "falha ao gravar config.json");
    }
}
