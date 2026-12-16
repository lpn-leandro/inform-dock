use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;
use url::Url;

use crate::commands::persist_config;
use crate::error::{AppError, AppResult};
use crate::panel::Panel;

/// Canal de atualização embutido: releases do GitHub.
const GITHUB_RELEASE_ENDPOINT: &str =
    "https://github.com/{repo}/releases/latest/download/latest.json";

#[derive(Serialize)]
pub struct AvailableUpdate {
    pub version: String,
    pub body: Option<String>,
    pub date: Option<String>,
}

#[derive(Serialize)]
pub struct UpdateCheck {
    /// `dev` em builds de desenvolvimento, `release` na versão instalada.
    pub mode: &'static str,
    pub current_version: String,
    pub available: Option<AvailableUpdate>,
    pub message: String,
    pub repo: String,
}

#[derive(Clone, Serialize)]
pub struct UpdateProgress {
    pub downloaded: usize,
    pub total: Option<u64>,
}

fn is_dev() -> bool {
    cfg!(debug_assertions)
}

/// Aceita `owner/repo` ou a URL do GitHub e devolve a forma canônica.
pub fn normalize_repo(raw: &str) -> Option<String> {
    let mut value = raw.trim();
    for prefix in ["https://github.com/", "http://github.com/"] {
        if let Some(rest) = value.strip_prefix(prefix) {
            value = rest;
            break;
        }
    }
    let value = value.strip_suffix(".git").unwrap_or(value);
    let value = value.trim_end_matches('/');
    let mut parts = value.split('/');
    let owner = parts.next()?;
    let repo = parts.next()?;
    if parts.next().is_some() || !valid_segment(owner) || !valid_segment(repo) {
        return None;
    }
    Some(format!("{owner}/{repo}"))
}

fn valid_segment(segment: &str) -> bool {
    !segment.is_empty()
        && segment
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.'))
}

pub fn github_endpoint(repo: &str) -> String {
    GITHUB_RELEASE_ENDPOINT.replace("{repo}", repo)
}

/// Sobe a partir do executável até a raiz do repositório (a pasta com o
/// `package.json` da raiz e o `Cargo.toml` do app).
pub fn find_repo_root(start: &Path) -> Option<PathBuf> {
    start
        .ancestors()
        .find(|dir| {
            dir.join("package.json").is_file()
                && dir
                    .join("apps")
                    .join("desktop")
                    .join("src-tauri")
                    .join("Cargo.toml")
                    .is_file()
        })
        .map(Path::to_path_buf)
}

fn release_repo(panel: &Panel) -> Option<String> {
    let config = panel.lock_config();
    normalize_repo(&config.updates.repo)
}

fn updater_for(app: &AppHandle, repo: &str) -> Result<tauri_plugin_updater::Updater, String> {
    let endpoint = github_endpoint(repo);
    let url =
        Url::parse(&endpoint).map_err(|err| format!("Endereço de atualização inválido: {err}"))?;
    app.updater_builder()
        .endpoints(vec![url])
        .map_err(|err| format!("Canal de atualização inválido: {err}"))?
        .build()
        .map_err(|err| format!("Atualizador indisponível: {err}"))
}

#[tauri::command]
pub async fn check_update(app: AppHandle, panel: State<'_, Panel>) -> AppResult<UpdateCheck> {
    let current_version = app.package_info().version.to_string();
    if is_dev() {
        return Ok(UpdateCheck {
            mode: "dev",
            current_version,
            available: None,
            message: "Desenvolvimento: recompila e reinicia.".into(),
            repo: String::new(),
        });
    }

    let repo = release_repo(&panel).ok_or_else(|| {
        AppError::Message("Configure o repositório GitHub em Ajustes → Atualizações.".into())
    })?;
    let updater = updater_for(&app, &repo).map_err(AppError::Message)?;
    let found = updater
        .check()
        .await
        .map_err(|err| AppError::Message(format!("Falha ao verificar atualizações: {err}")))?;

    let available = found.map(|update| AvailableUpdate {
        version: update.version,
        body: update.body,
        date: update.date.map(|date| date.to_string()),
    });
    let message = match &available {
        Some(update) => format!("Versão {} disponível.", update.version),
        None => format!("Você está na versão {current_version} mais recente."),
    };

    Ok(UpdateCheck {
        mode: "release",
        current_version,
        available,
        message,
        repo,
    })
}

#[tauri::command]
pub async fn install_update(app: AppHandle, panel: State<'_, Panel>) -> AppResult<()> {
    if is_dev() {
        return Err(AppError::Message(
            "A instalação de atualizações só existe na versão publicada.".into(),
        ));
    }
    let repo = release_repo(&panel).ok_or_else(|| {
        AppError::Message("Configure o repositório GitHub em Ajustes → Atualizações.".into())
    })?;
    let updater = updater_for(&app, &repo).map_err(AppError::Message)?;
    let update = updater
        .check()
        .await
        .map_err(|err| AppError::Message(format!("Falha ao verificar atualizações: {err}")))?
        .ok_or_else(|| AppError::Message("Nenhuma atualização disponível.".into()))?;

    let handle = app.clone();
    update
        .download_and_install(
            move |downloaded, total| {
                let _ = handle.emit("update://progress", UpdateProgress { downloaded, total });
            },
            || {},
        )
        .await
        .map_err(|err| AppError::Message(format!("Falha ao instalar atualização: {err}")))?;

    // No Windows o instalador encerra o app; nas demais plataformas reiniciamos.
    #[cfg(not(windows))]
    app.restart();

    Ok(())
}

/// Em desenvolvimento, recompila a partir do código e abre o build resultante.
#[tauri::command]
pub fn dev_rebuild(app: AppHandle) -> AppResult<()> {
    if !is_dev() {
        return Err(AppError::Message(
            "Disponível apenas em desenvolvimento.".into(),
        ));
    }

    let exe = std::env::current_exe().map_err(|err| {
        AppError::Message(format!("Não foi possível localizar o executável: {err}"))
    })?;
    let root = exe
        .parent()
        .and_then(find_repo_root)
        .ok_or_else(|| AppError::Message("Raiz do repositório não encontrada.".into()))?;
    let script = root.join("scripts").join("dev-rebuild.ps1");
    if !script.is_file() {
        return Err(AppError::Message(format!(
            "Script de build não encontrado: {}",
            script.display()
        )));
    }
    let release = root
        .join("apps")
        .join("desktop")
        .join("src-tauri")
        .join("target")
        .join("release")
        .join("informdock.exe");

    let mut command = Command::new("powershell");
    command
        .arg("-NoProfile")
        .arg("-ExecutionPolicy")
        .arg("Bypass")
        .arg("-WindowStyle")
        .arg("Hidden")
        .arg("-File")
        .arg(&script)
        .arg("-Root")
        .arg(&root)
        .arg("-WaitProcessId")
        .arg(std::process::id().to_string())
        .arg("-Release")
        .arg(&release)
        .current_dir(&root);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // Sem console e em um grupo próprio para sobreviver ao fechamento do app.
        command.creation_flags(0x0800_0000 | 0x0000_0200);
    }

    command
        .spawn()
        .map_err(|err| AppError::Message(format!("Falha ao iniciar a recompilação: {err}")))?;

    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(500));
        handle.exit(0);
    });

    Ok(())
}

#[tauri::command]
pub fn set_update_repo(app: AppHandle, panel: State<'_, Panel>, repo: String) -> AppResult<()> {
    let normalized = if repo.trim().is_empty() {
        String::new()
    } else {
        normalize_repo(&repo)
            .ok_or_else(|| AppError::Config("Use o formato usuario/repositorio.".into()))?
    };
    let mut config = panel.lock_config();
    config.updates.repo = normalized;
    persist_config(&app, &config);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_repository_input() {
        assert_eq!(
            normalize_repo(" panic/info-desk ").as_deref(),
            Some("panic/info-desk")
        );
        assert_eq!(
            normalize_repo("https://github.com/panic/info-desk").as_deref(),
            Some("panic/info-desk")
        );
        assert_eq!(
            normalize_repo("https://github.com/panic/info-desk.git").as_deref(),
            Some("panic/info-desk")
        );
        assert_eq!(
            normalize_repo("https://github.com/panic/info-desk/").as_deref(),
            Some("panic/info-desk")
        );
    }

    #[test]
    fn rejects_invalid_repository_input() {
        assert_eq!(normalize_repo(""), None);
        assert_eq!(normalize_repo("panic"), None);
        assert_eq!(normalize_repo("panic/info-desk/extra"), None);
        assert_eq!(normalize_repo("panic/info desk"), None);
        assert_eq!(normalize_repo("/info-desk"), None);
    }

    #[test]
    fn builds_github_release_endpoint() {
        assert_eq!(
            github_endpoint("panic/info-desk"),
            "https://github.com/panic/info-desk/releases/latest/download/latest.json"
        );
    }

    #[test]
    fn finds_repository_root_from_build_directory() {
        let temp = tempfile::tempdir().expect("tempdir");
        let root = temp.path();
        std::fs::write(root.join("package.json"), "{}").expect("package.json");
        let tauri = root.join("apps").join("desktop").join("src-tauri");
        std::fs::create_dir_all(&tauri).expect("src-tauri");
        std::fs::write(tauri.join("Cargo.toml"), "").expect("Cargo.toml");
        let nested = tauri.join("target").join("debug");
        std::fs::create_dir_all(&nested).expect("target");

        assert_eq!(find_repo_root(&nested), Some(root.to_path_buf()));
    }

    #[test]
    fn returns_none_without_repository_markers() {
        let temp = tempfile::tempdir().expect("tempdir");
        assert_eq!(find_repo_root(temp.path()), None);
    }
}
