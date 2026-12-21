use std::path::Path;

use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_global_shortcut::GlobalShortcutExt;
use tracing::error;

use crate::config::{
    Align, Config, MIN_OPACITY, MonitorChoice, PanelHeight, ShortcutChoice, Side, Theme,
    save_config,
};
use crate::db::{self, StorageSnapshot};
use crate::error::{AppError, AppResult};
use crate::panel::{
    MIN_HEIGHT, MIN_THICKNESS, MIN_WIDTH, Panel, PanelState, collapse, emit_state, open, place,
    toggle,
};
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
pub fn panel_open(app: AppHandle, panel: State<'_, Panel>) {
    open(&app, &panel);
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
        let mut config = panel.lock_config();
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
        let mut config = panel.lock_config();
        config.height = match height {
            Some(pixels) if pixels.is_finite() => PanelHeight::Pixels(pixels.max(MIN_HEIGHT)),
            Some(_) => return,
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

/// Ajusta a espessura do painel nos modos esquerda/direita.
/// `thickness: None` volta ao padrão.
#[tauri::command]
pub fn set_panel_thickness(
    app: AppHandle,
    panel: State<'_, Panel>,
    thickness: Option<f64>,
    persist: bool,
) {
    {
        let mut config = panel.lock_config();
        config.thickness = match thickness {
            Some(pixels) if pixels.is_finite() => Some(pixels.max(MIN_THICKNESS)),
            Some(_) => return,
            None => None,
        };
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
        let mut config = panel.lock_config();
        config.width = match width {
            Some(pixels) if pixels.is_finite() => PanelHeight::Pixels(pixels.max(MIN_WIDTH)),
            Some(_) => return,
            None => PanelHeight::Named("full".into()),
        };
        if let Some(value) = offset {
            if !value.is_finite() {
                return;
            }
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
    if !opacity.is_finite() {
        return;
    }
    let mut config = panel.lock_config();
    config.opacity = opacity.clamp(MIN_OPACITY, 1.0);
    if persist {
        persist_config(&app, &config);
    }
}

#[tauri::command]
pub fn set_theme(app: AppHandle, panel: State<'_, Panel>, theme: Theme) {
    let mut config = panel.lock_config();
    config.theme = theme;
    persist_config(&app, &config);
}

/// Troca o atalho global. Se o novo atalho estiver ocupado, o anterior é
/// restaurado e o erro chega à interface.
#[tauri::command]
pub fn set_shortcut(
    app: AppHandle,
    panel: State<'_, Panel>,
    shortcut: ShortcutChoice,
) -> AppResult<()> {
    let previous = panel.config().shortcut;
    if previous == shortcut {
        return Ok(());
    }
    let manager = app.global_shortcut();

    if let Some(old) = previous.to_shortcut() {
        let _ = manager.unregister(old);
    }
    if let Some(next) = shortcut.to_shortcut()
        && let Err(err) = manager.register(next)
    {
        if let Some(old) = previous.to_shortcut()
            && let Err(rollback_err) = manager.register(old)
        {
            tracing::warn!(error = %rollback_err, "falha ao restaurar o atalho anterior");
        }
        return Err(AppError::Message(format!(
            "Não foi possível registrar o atalho: {err}"
        )));
    }

    let mut config = panel.lock_config();
    config.shortcut = shortcut;
    persist_config(&app, &config);
    Ok(())
}

/// Habilita/desabilita um módulo de topo. Módulos desconhecidos são recusados
/// para que o `config.json` não acumule chaves inválidas.
#[tauri::command]
pub fn set_module_enabled(
    app: AppHandle,
    panel: State<'_, Panel>,
    module: String,
    enabled: bool,
) -> AppResult<()> {
    let mut config = panel.lock_config();
    match module.as_str() {
        "notes" => config.modules.notes = enabled,
        "giveaways" => config.modules.giveaways = enabled,
        "focus" => config.modules.focus = enabled,
        other => return Err(AppError::Config(format!("módulo desconhecido: {other}"))),
    }
    persist_config(&app, &config);
    Ok(())
}

#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> AppResult<bool> {
    let manager = app.autolaunch();
    if enabled {
        manager
            .enable()
            .map_err(|err| AppError::Message(err.to_string()))?;
    } else {
        manager
            .disable()
            .map_err(|err| AppError::Message(err.to_string()))?;
    }
    Ok(manager.is_enabled().unwrap_or(enabled))
}

#[tauri::command]
pub fn app_quit(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
pub async fn storage_load(app: AppHandle) -> AppResult<db::LoadedSnapshot> {
    tauri::async_runtime::spawn_blocking(move || db::load(&app))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
}

#[tauri::command]
pub async fn storage_save(app: AppHandle, snapshot: StorageSnapshot) -> AppResult<()> {
    tauri::async_runtime::spawn_blocking(move || db::save(&app, &snapshot))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
}

#[tauri::command]
pub async fn giveaways_claimed_load(app: AppHandle) -> AppResult<Vec<String>> {
    tauri::async_runtime::spawn_blocking(move || db::load_claims(&app))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
}

#[tauri::command]
pub async fn giveaways_claimed_save(app: AppHandle, claimed: Vec<String>) -> AppResult<()> {
    tauri::async_runtime::spawn_blocking(move || db::save_claims(&app, &claimed))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
}

/// Abre o diálogo de salvar e grava um backup JSON das notas e marcadores.
/// Retorna `None` quando o usuário cancela.
#[tauri::command]
pub async fn storage_export(app: AppHandle) -> AppResult<Option<String>> {
    let dialog_app = app.clone();
    let selected = tauri::async_runtime::spawn_blocking(move || {
        dialog_app
            .dialog()
            .file()
            .add_filter("Backup do InformDock", &["json"])
            .set_file_name("informdock-backup.json")
            .blocking_save_file()
    })
    .await
    .map_err(|err| AppError::Storage(err.to_string()))?;

    let Some(path) = selected else {
        return Ok(None);
    };
    let mut path = path
        .into_path()
        .map_err(|err| AppError::Storage(err.to_string()))?;
    if path.extension().is_none() {
        path.set_extension("json");
    }
    let display = path.display().to_string();

    tauri::async_runtime::spawn_blocking(move || db::export_to(&app, &path))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))??;

    Ok(Some(display))
}

/// Abre o diálogo de abrir e substitui os dados atuais pelo backup escolhido.
/// Retorna `None` quando o usuário cancela.
#[tauri::command]
pub async fn storage_import(app: AppHandle) -> AppResult<Option<db::ImportOutcome>> {
    let dialog_app = app.clone();
    let selected = tauri::async_runtime::spawn_blocking(move || {
        dialog_app
            .dialog()
            .file()
            .add_filter("Backup do InformDock", &["json"])
            .blocking_pick_file()
    })
    .await
    .map_err(|err| AppError::Storage(err.to_string()))?;

    let Some(path) = selected else {
        return Ok(None);
    };
    let path = path
        .into_path()
        .map_err(|err| AppError::Storage(err.to_string()))?;

    tauri::async_runtime::spawn_blocking(move || db::import_from(&app, &path))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
        .map(Some)
}

#[tauri::command]
pub async fn storage_diagnostics(app: AppHandle) -> AppResult<db::StorageDiagnostics> {
    tauri::async_runtime::spawn_blocking(move || db::diagnostics(&app))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
}

#[tauri::command]
pub async fn storage_restore_latest(app: AppHandle) -> AppResult<Option<db::RestoreOutcome>> {
    tauri::async_runtime::spawn_blocking(move || db::restore_latest(&app))
        .await
        .map_err(|err| AppError::Storage(err.to_string()))?
}

#[tauri::command]
pub fn storage_open_folder(app: AppHandle) -> AppResult<String> {
    let dir = db::data_dir(&app)?;
    open_in_file_manager(&dir)?;
    Ok(dir.display().to_string())
}

#[tauri::command]
pub async fn confirm_action(app: AppHandle, title: String, message: String) -> AppResult<bool> {
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .message(message)
            .title(title)
            .buttons(MessageDialogButtons::OkCancel)
            .blocking_show()
    })
    .await
    .map_err(|err| AppError::Message(err.to_string()))
}

/// Abre um link http(s) no navegador padrão, sem passar por um shell.
#[tauri::command]
pub fn open_external(url: String) -> AppResult<()> {
    let parsed = url::Url::parse(&url).map_err(|_| AppError::Message("link inválido".into()))?;
    if !matches!(parsed.scheme(), "http" | "https") || parsed.host().is_none() {
        return Err(AppError::Message(
            "apenas links http(s) são permitidos".into(),
        ));
    }
    open_url(parsed.as_str())?;
    Ok(())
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
