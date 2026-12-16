mod commands;
mod config;
mod db;
mod error;
mod giveaways;
mod panel;
mod platform;
mod settings;
mod updates;

use std::sync::OnceLock;

use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tracing::{info, warn};
use tracing_appender::non_blocking::WorkerGuard;
use tracing_subscriber::EnvFilter;

use crate::config::load_config;
use crate::panel::{Panel, place, spawn_poller, toggle};
use crate::platform::layout;

static LOG_GUARD: OnceLock<WorkerGuard> = OnceLock::new();
const MAX_LOG_FILES: usize = 14;

/// Mantém apenas os arquivos de log diários mais recentes.
fn prune_logs(dir: &std::path::Path) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let mut logs = entries
        .filter_map(|entry| entry.ok())
        .filter(|entry| {
            entry
                .file_name()
                .to_string_lossy()
                .starts_with("informdock.log.")
        })
        .filter_map(|entry| {
            let modified = entry.metadata().ok()?.modified().ok()?;
            Some((modified, entry.path()))
        })
        .collect::<Vec<_>>();

    logs.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
    for (_, path) in logs.into_iter().skip(MAX_LOG_FILES) {
        let _ = std::fs::remove_file(path);
    }
}

fn init_logging() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("informdock_lib=info,warn"));

    let builder = tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .with_ansi(false);

    let log_dir = std::env::var_os("LOCALAPPDATA")
        .map(std::path::PathBuf::from)
        .map(|dir| dir.join("com.panic.informdock").join("logs"));

    if let Some(dir) = log_dir
        .as_ref()
        .filter(|dir| std::fs::create_dir_all(dir).is_ok())
    {
        prune_logs(dir);
        let appender = tracing_appender::rolling::daily(dir, "informdock.log");
        let (writer, guard) = tracing_appender::non_blocking(appender);
        let _ = LOG_GUARD.set(guard);
        let _ = builder.with_writer(writer).try_init();
    } else {
        let _ = builder.try_init();
    }
}

/// Ícone na bandeja do sistema: clique abre/fecha o painel; menu traz atalhos.
fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

    let open = MenuItem::with_id(app, "open", "Abrir painel", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Ajustes", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &open,
            &settings,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id("main")
        .tooltip("InformDock")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => {
                if let Some(panel) = app.try_state::<Panel>() {
                    toggle(app, panel.inner());
                }
            }
            "settings" => {
                if let Some(panel) = app.try_state::<Panel>()
                    && !panel.is_open()
                {
                    toggle(app, panel.inner());
                }
                let _ = app.emit("panel:open-settings", ());
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(panel) = app.try_state::<Panel>() {
                    toggle(app, panel.inner());
                }
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    init_logging();

    tauri::Builder::default()
        // Deve ser o primeiro plugin: a segunda instância apenas reabre o painel.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(panel) = app.try_state::<Panel>() {
                toggle(app, panel.inner());
            } else if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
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
            commands::panel_state,
            commands::panel_open,
            commands::panel_close,
            commands::panel_toggle,
            commands::get_settings,
            commands::set_settings,
            commands::set_panel_height,
            commands::set_panel_thickness,
            commands::set_panel_span,
            commands::set_panel_opacity,
            commands::set_theme,
            commands::set_shortcut,
            commands::set_module_enabled,
            giveaways::giveaways_fetch,
            commands::open_external,
            updates::set_update_repo,
            updates::check_update,
            updates::install_update,
            updates::dev_rebuild,
            commands::set_autostart,
            commands::app_quit,
            commands::storage_load,
            commands::storage_save,
            commands::giveaways_claimed_load,
            commands::giveaways_claimed_save,
            commands::storage_export,
            commands::storage_import,
            commands::storage_diagnostics,
            commands::storage_restore_latest,
            commands::storage_open_folder,
            commands::confirm_action
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let config = load_config(&handle);
            let panel = Panel::new(config);
            app.manage(panel.clone());

            if let Err(err) = setup_tray(app) {
                // Sem bandeja o app continua funcionando pelo atalho e pela borda.
                warn!(error = %err, "não foi possível criar o ícone da bandeja");
            }

            if let Some(shortcut) = panel.config().shortcut.to_shortcut()
                && let Err(err) = app.global_shortcut().register(shortcut)
            {
                // Um atalho já usado por outro app não pode impedir o InformDock de abrir.
                warn!(error = %err, "não foi possível registrar o atalho global; o app segue sem ele");
            }

            info!("informdock iniciado");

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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prunes_old_log_files() {
        let dir = tempfile::tempdir().expect("tempdir");
        for day in 1..=20 {
            std::fs::write(
                dir.path().join(format!("informdock.log.2026-01-{day:02}")),
                b"log",
            )
            .expect("write");
            std::thread::sleep(std::time::Duration::from_millis(5));
        }
        std::fs::write(dir.path().join("outro.txt"), b"nao e log").expect("write");

        prune_logs(dir.path());

        let remaining = std::fs::read_dir(dir.path())
            .expect("read")
            .filter_map(|entry| entry.ok())
            .filter(|entry| {
                entry
                    .file_name()
                    .to_string_lossy()
                    .starts_with("informdock.log.")
            })
            .count();
        assert_eq!(remaining, MAX_LOG_FILES);
        assert!(!dir.path().join("informdock.log.2026-01-01").exists());
        assert!(dir.path().join("informdock.log.2026-01-20").exists());
        assert!(dir.path().join("outro.txt").exists());
    }
}
