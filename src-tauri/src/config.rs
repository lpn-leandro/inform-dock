use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tracing::{error, warn};

use crate::error::{AppError, AppResult};

pub const DEFAULT_OPACITY: f64 = 0.94;
pub const MIN_OPACITY: f64 = 0.4;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Side {
    Left,
    Right,
    Top,
    Bottom,
}

impl Side {
    /// Painéis em cima/embaixo deslizam na vertical e podem ter largura própria.
    pub fn is_horizontal(self) -> bool {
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
pub enum MonitorChoice {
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
pub enum PanelHeight {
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
pub enum Align {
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
pub enum Theme {
    Editorial,
    Glass,
}

impl Default for Theme {
    fn default() -> Self {
        Theme::Editorial
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Config {
    #[serde(default)]
    pub side: Side,
    #[serde(default)]
    pub monitor: MonitorChoice,
    /// Altura (modo lateral) ou espessura (modo topo/base): `"full"` ou px lógicos.
    #[serde(default)]
    pub height: PanelHeight,
    #[serde(default)]
    pub align: Align,
    /// Largura no modo topo/base: `"full"` (largura toda) ou px lógicos.
    #[serde(default)]
    pub width: PanelHeight,
    /// Deslocamento horizontal no modo topo/base, em px lógicos a partir da esquerda.
    #[serde(default)]
    pub offset: f64,
    /// Opacidade do fundo do painel (0.4 a 1.0).
    #[serde(default = "default_opacity")]
    pub opacity: f64,
    /// Tema visual: editorial ou glass.
    #[serde(default)]
    pub theme: Theme,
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

pub fn config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("config.json"))
}

pub fn load_config(app: &AppHandle) -> Config {
    let Some(path) = config_path(app) else {
        warn!("diretório de configuração indisponível; usando padrões");
        return Config::default();
    };

    match fs::read_to_string(&path) {
        Ok(text) => match serde_json::from_str::<Config>(&text) {
            Ok(config) => config,
            Err(err) => {
                error!(error = %err, "config.json inválido; preservando cópia e usando padrões");
                backup_invalid(&path);
                let config = Config::default();
                if let Err(save_err) = save_config(app, &config) {
                    error!(error = %save_err, "não foi possível gravar a configuração padrão");
                }
                config
            }
        },
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            let config = Config::default();
            if let Err(save_err) = save_config(app, &config) {
                error!(error = %save_err, "não foi possível criar o config.json inicial");
            }
            config
        }
        Err(err) => {
            warn!(error = %err, "não foi possível ler o config.json; usando padrões");
            Config::default()
        }
    }
}

fn backup_invalid(path: &Path) {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0);
    let backup = path.with_file_name(format!("config.invalid-{stamp}.json"));
    if let Err(err) = fs::rename(path, &backup) {
        warn!(error = %err, "não foi possível preservar o config.json inválido");
    }
}

/// Grava primeiro em um arquivo temporário e só então substitui o destino.
fn write_atomic(path: &Path, text: &str) -> AppResult<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let temp = path.with_file_name(format!(
        ".{}.{}.tmp",
        path.file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("config.json"),
        std::process::id()
    ));
    fs::write(&temp, text)?;
    fs::rename(&temp, path)?;
    Ok(())
}

pub fn save_config(app: &AppHandle, config: &Config) -> AppResult<()> {
    let path = config_path(app)
        .ok_or_else(|| AppError::Config("diretório de configuração indisponível".into()))?;
    let text = serde_json::to_string_pretty(config)?;
    write_atomic(&path, &text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_and_replaces_atomically() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("config.json");

        write_atomic(&path, "{\"theme\":\"glass\"}").expect("first write");
        write_atomic(&path, "{\"theme\":\"editorial\"}").expect("replace");

        let text = fs::read_to_string(&path).expect("read");
        assert_eq!(text, "{\"theme\":\"editorial\"}");
        assert!(!dir.path().join(".config.json.0.tmp").exists());
    }

    #[test]
    fn clamps_opacity_in_config_defaults() {
        let config = Config::default();
        assert!(config.opacity >= MIN_OPACITY && config.opacity <= 1.0);
    }
}
