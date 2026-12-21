use serde::Serialize;
use tauri::AppHandle;
use tauri_plugin_autostart::ManagerExt;

use crate::config::{Align, Modules, MonitorChoice, PanelHeight, ShortcutChoice, Side, Theme};
use crate::panel::{Panel, geometry};
use crate::platform::{layout, pick_screen, primary_screen, screens};

#[derive(Serialize)]
pub struct MonitorInfo {
    pub index: usize,
    pub label: String,
    pub width: i32,
    pub height: i32,
    pub primary: bool,
}

#[derive(Serialize)]
pub struct Settings {
    pub side: Side,
    pub monitor: MonitorChoice,
    /// Índice do monitor em uso agora (resolvido a partir de `monitor`).
    pub active_index: Option<usize>,
    pub monitors: Vec<MonitorInfo>,
    pub height: PanelHeight,
    pub align: Align,
    /// Altura útil do monitor em pixels lógicos (limite máximo do arraste).
    pub available_height: f64,
    /// Espessura atual do painel em pixels lógicos.
    pub thickness: f64,
    /// Espessura personalizada (esquerda/direita); `None` usa o padrão.
    pub custom_thickness: Option<f64>,
    pub width: PanelHeight,
    pub offset: f64,
    /// Largura útil do monitor em pixels lógicos.
    pub available_width: f64,
    /// Largura atual da janela em pixels lógicos.
    pub length: f64,
    /// Fator de escala do monitor em uso.
    pub scale: f64,
    /// Se o app está registrado para iniciar com o Windows.
    pub autostart: bool,
    /// Opacidade do fundo do painel (0.4 a 1.0).
    pub opacity: f64,
    /// Tema visual em uso.
    pub theme: Theme,
    /// Atalho global que alterna o painel.
    pub shortcut: ShortcutChoice,
    /// Módulos de topo habilitados.
    pub modules: Modules,
    /// Versão do app em execução.
    pub version: String,
    /// `dev` em builds de desenvolvimento, `release` na versão instalada.
    pub update_mode: &'static str,
    /// Repositório GitHub usado para atualizações (`owner/repo`).
    pub update_repo: String,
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

pub fn build_settings(app: &AppHandle, panel: &Panel) -> Settings {
    let config = panel.config();
    let active_index = pick_screen(app, &config.monitor).and_then(|active| {
        screens(app)
            .iter()
            .position(|screen| screen.x == active.x && screen.y == active.y)
    });
    let (area, scale) = layout(app, &config.monitor);
    let safe_scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    let available_height = ((area.bottom - area.top) as f64 / safe_scale).round();
    let available_width = ((area.right - area.left) as f64 / safe_scale).round();
    let (_, _, w, h, _) = geometry(area, safe_scale, &config);

    Settings {
        side: config.side,
        monitor: config.monitor,
        active_index,
        monitors: monitor_infos(app),
        height: config.height,
        align: config.align,
        available_height,
        thickness: (h as f64 / safe_scale).round(),
        custom_thickness: config.thickness,
        width: config.width,
        offset: config.offset,
        available_width,
        length: (w as f64 / safe_scale).round(),
        scale: safe_scale,
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        opacity: config.opacity,
        theme: config.theme,
        shortcut: config.shortcut,
        modules: config.modules,
        version: app.package_info().version.to_string(),
        update_mode: if cfg!(debug_assertions) {
            "dev"
        } else {
            "release"
        },
        update_repo: config.updates.repo.clone(),
    }
}
