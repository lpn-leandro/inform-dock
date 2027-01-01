use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tracing::warn;

use crate::error::{AppError, AppResult};

/// Versão atual do schema. Cada item de `MIGRATIONS` corresponde a uma versão.
const SCHEMA_VERSION: i64 = 3;

const MIGRATIONS: &[&str] = &[
    "
CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    done INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    marker_id TEXT,
    archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS markers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL
);
",
    "
ALTER TABLE notes ADD COLUMN heading TEXT;
",
    "
ALTER TABLE notes ADD COLUMN position INTEGER;
",
];

const BACKUP_VERSION: u32 = 1;

/// Chave em `meta` que guarda as ofertas marcadas como resgatadas.
const CLAIMS_META_KEY: &str = "giveaways.claimed";
const MAX_CLAIMS: usize = 500;
const MAX_CLAIM_ID_CHARS: usize = 200;

/// Limites defensivos para arquivos de backup importados.
const MAX_IMPORT_BYTES: u64 = 16 * 1024 * 1024;
const MAX_IMPORT_NOTES: usize = 10_000;
const MAX_IMPORT_MARKERS: usize = 1_000;
const MAX_NOTE_TITLE_CHARS: usize = 10_000;
const MAX_NOTE_HEADING_CHARS: usize = 200;
const MAX_ID_CHARS: usize = 256;
/// Quantidade de backups automáticos mantidos na pasta de dados.
const MAX_BACKUPS: usize = 10;

/// Serializa leituras, gravações, importação e restauração do SQLite.
static DB_LOCK: Mutex<()> = Mutex::new(());

fn lock_db() -> MutexGuard<'static, ()> {
    DB_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredNote {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub heading: Option<String>,
    pub done: bool,
    pub created_at: i64,
    #[serde(default)]
    pub marker_id: Option<String>,
    #[serde(default)]
    pub archived: bool,
    #[serde(default)]
    pub position: Option<i64>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct StoredMarker {
    pub id: String,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct StorageSnapshot {
    pub notes: Vec<StoredNote>,
    pub markers: Vec<StoredMarker>,
}

/// Resultado da validação de um backup: dados de notas e marcações resgatadas.
struct SanitizedBackup {
    snapshot: StorageSnapshot,
    claims: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct LoadedSnapshot {
    pub notes: Vec<StoredNote>,
    pub markers: Vec<StoredMarker>,
    pub initialized: bool,
    /// Ofertas grátis marcadas como resgatadas.
    pub claims: Vec<String>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct BackupSnapshot {
    #[serde(default = "backup_version")]
    pub version: u32,
    pub notes: Vec<StoredNote>,
    pub markers: Vec<StoredMarker>,
    #[serde(default)]
    pub claims: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportOutcome {
    pub snapshot: LoadedSnapshot,
    pub backup: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub modified: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreOutcome {
    pub snapshot: LoadedSnapshot,
    pub restored_from: String,
    pub safety_backup: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageDiagnostics {
    pub path: String,
    pub exists: bool,
    pub size: u64,
    pub schema_version: Option<i64>,
    pub notes: Option<i64>,
    pub markers: Option<i64>,
    pub integrity: String,
    pub backups: Vec<BackupInfo>,
    pub error: Option<String>,
}

fn backup_version() -> u32 {
    BACKUP_VERSION
}

fn timestamp() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0)
}

pub fn data_dir(app: &AppHandle) -> AppResult<PathBuf> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| AppError::Storage(format!("diretório de dados indisponível: {err}")))?;
    fs::create_dir_all(&dir)?;
    Ok(dir)
}

fn db_path(app: &AppHandle) -> AppResult<PathBuf> {
    Ok(data_dir(app)?.join("informdock.sqlite"))
}

fn is_backup_name(name: &str) -> bool {
    (name.starts_with("informdock.backup-")
        || name.starts_with("informdock.pre-import-")
        || name.starts_with("informdock.before-restore-"))
        && name.ends_with(".sqlite")
}

fn modified_secs(metadata: &fs::Metadata) -> u64 {
    metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

fn list_backups(dir: &Path) -> Vec<BackupInfo> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };

    let mut backups = entries
        .filter_map(|entry| entry.ok())
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().to_string();
            if !is_backup_name(&name) {
                return None;
            }
            let metadata = entry.metadata().ok()?;
            Some(BackupInfo {
                name,
                path: entry.path().display().to_string(),
                size: metadata.len(),
                modified: modified_secs(&metadata),
            })
        })
        .collect::<Vec<_>>();

    backups.sort_by(|a, b| {
        b.modified
            .cmp(&a.modified)
            .then_with(|| b.name.cmp(&a.name))
    });
    backups
}

/// Mantém apenas os `keep` backups mais recentes. Erros individuais são
/// registrados e não impedem a operação principal.
fn prune_backups(dir: &Path, keep: usize) -> usize {
    let mut removed = 0;
    for backup in list_backups(dir).into_iter().skip(keep) {
        match fs::remove_file(&backup.path) {
            Ok(()) => removed += 1,
            Err(err) => warn!(error = %err, "falha ao remover backup antigo"),
        }
    }
    removed
}

/// Copia o banco atual para um backup nomeado, opcionalmente aplicando retenção.
fn copy_to_backup_with_prune(path: &Path, prefix: &str, prune: bool) -> AppResult<Option<PathBuf>> {
    if !path.exists() {
        return Ok(None);
    }
    let Some(dir) = path.parent() else {
        return Err(AppError::Storage("caminho do banco sem diretório".into()));
    };
    let backup = dir.join(format!("{prefix}-{}.sqlite", timestamp()));
    fs::copy(path, &backup)?;
    if prune {
        prune_backups(dir, MAX_BACKUPS);
    }
    Ok(Some(backup))
}

/// Copia o banco atual para um backup nomeado e aplica a retenção.
fn copy_to_backup(path: &Path, prefix: &str) -> AppResult<Option<PathBuf>> {
    copy_to_backup_with_prune(path, prefix, true)
}

/// Copia o banco antes de aplicar uma migração.
fn backup_before_migration(path: &Path, from_version: i64) -> AppResult<()> {
    copy_to_backup(path, &format!("informdock.backup-v{from_version}"))?;
    Ok(())
}

fn migrate(connection: &Connection, path: Option<&Path>) -> AppResult<()> {
    let current: i64 = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if current >= SCHEMA_VERSION {
        return Ok(());
    }

    if let Some(path) = path
        && path
            .metadata()
            .map(|metadata| metadata.len() > 0)
            .unwrap_or(false)
    {
        backup_before_migration(path, current)?;
    }

    for (index, sql) in MIGRATIONS.iter().enumerate() {
        let version = index as i64 + 1;
        if version <= current {
            continue;
        }
        let tx = connection.unchecked_transaction()?;
        tx.execute_batch(sql)?;
        tx.pragma_update(None, "user_version", version)?;
        tx.commit()?;
    }

    Ok(())
}

fn open(app: &AppHandle) -> AppResult<Connection> {
    let path = db_path(app)?;
    let connection = Connection::open(&path)?;
    connection.busy_timeout(Duration::from_secs(3))?;
    migrate(&connection, Some(&path))?;
    Ok(connection)
}

/// Normaliza a lista de ofertas resgatadas vinda do banco ou de um backup.
fn sanitize_claims(claims: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    claims
        .into_iter()
        .filter_map(|claim| {
            let id = claim.trim().to_string();
            if id.is_empty() || id.chars().count() > MAX_CLAIM_ID_CHARS {
                return None;
            }
            seen.insert(id.clone()).then_some(id)
        })
        .take(MAX_CLAIMS)
        .collect()
}

fn load_claims_from(connection: &Connection) -> AppResult<Vec<String>> {
    let raw = connection
        .query_row(
            "SELECT value FROM meta WHERE key = ?1",
            [CLAIMS_META_KEY],
            |row| row.get::<_, String>(0),
        )
        .optional()?;
    let Some(raw) = raw else {
        return Ok(Vec::new());
    };
    match serde_json::from_str::<Vec<String>>(&raw) {
        Ok(claims) => Ok(sanitize_claims(claims)),
        Err(err) => {
            warn!(error = %err, "lista de ofertas resgatadas inválida; ignorando");
            Ok(Vec::new())
        }
    }
}

fn write_claims(connection: &mut Connection, claims: &[String]) -> AppResult<()> {
    let text = serde_json::to_string(&sanitize_claims(claims.to_vec()))?;
    let transaction = connection.transaction()?;
    transaction.execute(
        "INSERT INTO meta (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![CLAIMS_META_KEY, text],
    )?;
    transaction.commit()?;
    Ok(())
}

/// Ofertas resgatadas guardadas no SQLite (entram no backup JSON).
pub fn load_claims(app: &AppHandle) -> AppResult<Vec<String>> {
    let _guard = lock_db();
    let connection = open(app)?;
    load_claims_from(&connection)
}

pub fn save_claims(app: &AppHandle, claims: &[String]) -> AppResult<()> {
    let _guard = lock_db();
    let mut connection = open(app)?;
    write_claims(&mut connection, claims)
}

fn load_inner(app: &AppHandle) -> AppResult<LoadedSnapshot> {
    let connection = open(app)?;
    let initialized = connection
        .query_row(
            "SELECT value FROM meta WHERE key = 'initialized'",
            [],
            |row| row.get::<_, String>(0),
        )
        .map(|value| value == "1")
        .unwrap_or(false);

    let mut note_stmt = connection.prepare(
        "SELECT id, title, heading, done, created_at, marker_id, archived, position FROM notes ORDER BY COALESCE(position, 9223372036854775807) ASC, created_at DESC",
    )?;
    let notes = note_stmt
        .query_map([], |row| {
            Ok(StoredNote {
                id: row.get(0)?,
                title: row.get(1)?,
                heading: row.get(2)?,
                done: row.get::<_, i64>(3)? != 0,
                created_at: row.get(4)?,
                marker_id: row.get(5)?,
                archived: row.get::<_, i64>(6)? != 0,
                position: row.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut marker_stmt =
        connection.prepare("SELECT id, name, color FROM markers ORDER BY name")?;
    let markers = marker_stmt
        .query_map([], |row| {
            Ok(StoredMarker {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let claims = load_claims_from(&connection).unwrap_or_else(|err| {
        warn!(error = %err, "não foi possível ler as ofertas resgatadas");
        Vec::new()
    });

    Ok(LoadedSnapshot {
        notes,
        markers,
        initialized,
        claims,
    })
}

pub fn load(app: &AppHandle) -> AppResult<LoadedSnapshot> {
    let _guard = lock_db();
    load_inner(app)
}

fn save_inner(app: &AppHandle, snapshot: &StorageSnapshot) -> AppResult<()> {
    let mut connection = open(app)?;
    write_snapshot(&mut connection, snapshot)
}

pub fn save(app: &AppHandle, snapshot: &StorageSnapshot) -> AppResult<()> {
    let _guard = lock_db();
    save_inner(app, snapshot)
}

fn write_snapshot_with_claims(
    connection: &mut Connection,
    snapshot: &StorageSnapshot,
    claims: Option<&[String]>,
) -> AppResult<()> {
    let transaction = connection.transaction()?;
    transaction.execute("DELETE FROM notes", [])?;
    transaction.execute("DELETE FROM markers", [])?;

    {
        let mut note_stmt = transaction.prepare(
            "INSERT INTO notes (id, title, heading, done, created_at, marker_id, archived, position) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        )?;
        for note in &snapshot.notes {
            note_stmt.execute(params![
                note.id,
                note.title,
                note.heading,
                note.done as i64,
                note.created_at,
                note.marker_id,
                note.archived as i64,
                note.position,
            ])?;
        }
    }

    {
        let mut marker_stmt =
            transaction.prepare("INSERT INTO markers (id, name, color) VALUES (?1, ?2, ?3)")?;
        for marker in &snapshot.markers {
            marker_stmt.execute(params![marker.id, marker.name, marker.color])?;
        }
    }

    if let Some(claims) = claims {
        let text = serde_json::to_string(&sanitize_claims(claims.to_vec()))?;
        transaction.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![CLAIMS_META_KEY, text],
        )?;
    }

    transaction.execute(
        "INSERT INTO meta (key, value) VALUES ('initialized', '1')
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [],
    )?;

    transaction.commit()?;
    Ok(())
}

fn write_snapshot(connection: &mut Connection, snapshot: &StorageSnapshot) -> AppResult<()> {
    write_snapshot_with_claims(connection, snapshot, None)
}

fn is_hex_color(value: &str) -> bool {
    let len = value.len();
    value.starts_with('#')
        && (len == 4 || len == 7)
        && value[1..].bytes().all(|byte| byte.is_ascii_hexdigit())
}

fn check_import_limits(notes: usize, markers: usize) -> AppResult<()> {
    if notes > MAX_IMPORT_NOTES {
        return Err(AppError::Storage(format!(
            "backup contém notas demais ({notes}; máximo {MAX_IMPORT_NOTES})"
        )));
    }
    if markers > MAX_IMPORT_MARKERS {
        return Err(AppError::Storage(format!(
            "backup contém marcadores demais ({markers}; máximo {MAX_IMPORT_MARKERS})"
        )));
    }
    Ok(())
}

fn check_import_size(size: u64) -> AppResult<()> {
    if size > MAX_IMPORT_BYTES {
        return Err(AppError::Storage(format!(
            "backup grande demais ({size} bytes; máximo {MAX_IMPORT_BYTES})"
        )));
    }
    Ok(())
}

/// Normaliza o backup antes de importar: falha em vez de descartar registros
/// silenciosamente e limpa referências a marcadores que não existem.
fn sanitize_backup(backup: BackupSnapshot) -> AppResult<SanitizedBackup> {
    if backup.version != BACKUP_VERSION {
        return Err(AppError::Storage(format!(
            "versão de backup não suportada: {}",
            backup.version
        )));
    }
    check_import_limits(backup.notes.len(), backup.markers.len())?;
    let claims = sanitize_claims(backup.claims);

    let mut marker_ids = HashSet::new();
    let mut markers = Vec::with_capacity(backup.markers.len());
    for mut marker in backup.markers {
        let id = marker.id.trim().to_string();
        let name = marker.name.trim().to_string();
        if id.is_empty() || name.is_empty() {
            return Err(AppError::Storage(
                "backup contém marcador sem id ou nome".into(),
            ));
        }
        if id.chars().count() > MAX_ID_CHARS {
            return Err(AppError::Storage(
                "backup contém marcador com id longo demais".into(),
            ));
        }
        if name.chars().count() > 40 {
            return Err(AppError::Storage(format!(
                "backup contém marcador com nome longo demais: {id}"
            )));
        }
        if !is_hex_color(&marker.color) {
            return Err(AppError::Storage(format!(
                "backup contém marcador com cor inválida: {id}"
            )));
        }
        if !marker_ids.insert(id.clone()) {
            return Err(AppError::Storage(format!(
                "backup contém marcador duplicado: {id}"
            )));
        }
        marker.id = id;
        marker.name = name;
        markers.push(marker);
    }

    let mut note_ids = HashSet::new();
    let mut notes = Vec::with_capacity(backup.notes.len());
    for mut note in backup.notes {
        let id = note.id.trim().to_string();
        let title = note.title.trim().to_string();
        if id.is_empty() || title.is_empty() {
            return Err(AppError::Storage(
                "backup contém nota sem id ou título".into(),
            ));
        }
        if id.chars().count() > MAX_ID_CHARS {
            return Err(AppError::Storage(
                "backup contém nota com id longo demais".into(),
            ));
        }
        if title.chars().count() > MAX_NOTE_TITLE_CHARS {
            return Err(AppError::Storage(format!(
                "backup contém nota com título longo demais: {id}"
            )));
        }
        if note.created_at < 0 {
            return Err(AppError::Storage(format!(
                "backup contém nota com data inválida: {id}"
            )));
        }
        if note.position.is_some_and(|pos| pos < 0) {
            return Err(AppError::Storage(format!(
                "backup contém nota com posição inválida: {id}"
            )));
        }
        note.marker_id = note
            .marker_id
            .map(|marker| marker.trim().to_string())
            .filter(|marker| !marker.is_empty());
        if note
            .marker_id
            .as_ref()
            .is_some_and(|marker| marker.chars().count() > MAX_ID_CHARS)
        {
            return Err(AppError::Storage(format!(
                "backup contém nota com marcador inválido: {id}"
            )));
        }
        if !note_ids.insert(id.clone()) {
            return Err(AppError::Storage(format!(
                "backup contém nota duplicada: {id}"
            )));
        }
        if note
            .marker_id
            .as_ref()
            .is_some_and(|marker| !marker_ids.contains(marker))
        {
            note.marker_id = None;
        }
        note.heading = note
            .heading
            .map(|heading| heading.trim().to_string())
            .filter(|heading| !heading.is_empty());
        if note
            .heading
            .as_ref()
            .is_some_and(|heading| heading.chars().count() > MAX_NOTE_HEADING_CHARS)
        {
            return Err(AppError::Storage(format!(
                "backup contém nota com título longo demais: {id}"
            )));
        }
        note.id = id;
        note.title = title;
        notes.push(note);
    }

    Ok(SanitizedBackup {
        snapshot: StorageSnapshot { notes, markers },
        claims,
    })
}

fn write_atomic(path: &Path, text: &str) -> AppResult<()> {
    if let Some(dir) = path.parent().filter(|dir| !dir.as_os_str().is_empty()) {
        fs::create_dir_all(dir)?;
    }
    let temp = path.with_file_name(format!(
        ".{}.{}.tmp",
        path.file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("backup.json"),
        std::process::id()
    ));
    let result = fs::write(&temp, text).and_then(|()| fs::rename(&temp, path));
    if let Err(err) = result {
        let _ = fs::remove_file(&temp);
        return Err(err.into());
    }
    Ok(())
}

pub fn export_to(app: &AppHandle, target: &Path) -> AppResult<usize> {
    let _guard = lock_db();
    let snapshot = load_inner(app)?;
    let backup = BackupSnapshot {
        version: BACKUP_VERSION,
        notes: snapshot.notes,
        markers: snapshot.markers,
        claims: snapshot.claims,
    };
    let text = serde_json::to_string_pretty(&backup)?;
    write_atomic(target, &text)?;
    Ok(backup.notes.len())
}

pub fn import_from(app: &AppHandle, source: &Path) -> AppResult<ImportOutcome> {
    let _guard = lock_db();
    let metadata = fs::metadata(source)?;
    check_import_size(metadata.len())?;
    let text = fs::read_to_string(source)?;
    check_import_size(text.len() as u64)?;
    let backup = serde_json::from_str::<BackupSnapshot>(&text)?;
    let sanitized = sanitize_backup(backup)?;

    let path = db_path(app)?;
    let pre_import = copy_to_backup(&path, "informdock.pre-import")?;
    {
        let mut connection = open(app)?;
        write_snapshot_with_claims(
            &mut connection,
            &sanitized.snapshot,
            Some(&sanitized.claims),
        )?;
    }
    let loaded = load_inner(app)?;

    Ok(ImportOutcome {
        snapshot: loaded,
        backup: pre_import.map(|path| path.display().to_string()),
    })
}

fn validate_sqlite(path: &Path) -> bool {
    let Ok(connection) = Connection::open(path) else {
        return false;
    };
    let Ok(integrity) =
        connection.query_row("PRAGMA integrity_check", [], |row| row.get::<_, String>(0))
    else {
        return false;
    };
    integrity == "ok"
        && connection
            .query_row("SELECT COUNT(*) FROM notes", [], |row| row.get::<_, i64>(0))
            .is_ok()
        && connection
            .query_row("SELECT COUNT(*) FROM markers", [], |row| {
                row.get::<_, i64>(0)
            })
            .is_ok()
}

pub fn restore_latest(app: &AppHandle) -> AppResult<Option<RestoreOutcome>> {
    let _guard = lock_db();
    let dir = data_dir(app)?;
    let backups = list_backups(&dir);
    let Some(chosen) = backups
        .into_iter()
        .find(|backup| validate_sqlite(Path::new(&backup.path)))
    else {
        return Ok(None);
    };

    let target = db_path(app)?;
    let safety = copy_to_backup_with_prune(&target, "informdock.before-restore", false)?;
    let temp = target.with_file_name(format!(
        ".{}.{}.tmp",
        target
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("informdock.sqlite"),
        std::process::id()
    ));
    if let Err(err) = fs::copy(&chosen.path, &temp).and_then(|_| fs::rename(&temp, &target)) {
        let _ = fs::remove_file(&temp);
        return Err(err.into());
    }
    let snapshot = load_inner(app)?;
    prune_backups(&dir, MAX_BACKUPS);

    Ok(Some(RestoreOutcome {
        snapshot,
        restored_from: chosen.name,
        safety_backup: safety.map(|path| path.display().to_string()),
    }))
}

fn inspect_database(path: &Path) -> AppResult<(i64, String, i64, i64)> {
    let connection = Connection::open(path)?;
    connection.busy_timeout(Duration::from_secs(3))?;
    let schema_version = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    let integrity = connection.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
    let notes = connection.query_row("SELECT COUNT(*) FROM notes", [], |row| row.get(0))?;
    let markers = connection.query_row("SELECT COUNT(*) FROM markers", [], |row| row.get(0))?;
    Ok((schema_version, integrity, notes, markers))
}

pub fn diagnostics(app: &AppHandle) -> AppResult<StorageDiagnostics> {
    let _guard = lock_db();
    let dir = data_dir(app)?;
    let path = dir.join("informdock.sqlite");
    let exists = path.exists();
    let mut result = StorageDiagnostics {
        path: path.display().to_string(),
        exists,
        size: 0,
        schema_version: None,
        notes: None,
        markers: None,
        integrity: "banco ainda não criado".into(),
        backups: list_backups(&dir),
        error: None,
    };

    if !exists {
        return Ok(result);
    }

    result.size = fs::metadata(&path)
        .map(|metadata| metadata.len())
        .unwrap_or(0);
    match inspect_database(&path) {
        Ok((schema_version, integrity, notes, markers)) => {
            result.schema_version = Some(schema_version);
            result.integrity = integrity;
            result.notes = Some(notes);
            result.markers = Some(markers);
        }
        Err(err) => {
            result.integrity = "falha ao inspecionar".into();
            result.error = Some(err.to_string());
        }
    }

    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn in_memory() -> Connection {
        let connection = Connection::open_in_memory().expect("open");
        migrate(&connection, None).expect("schema");
        connection
    }

    #[test]
    fn migrates_to_latest_version_once() {
        let connection = in_memory();
        let version: i64 = connection
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .expect("version");
        assert_eq!(version, SCHEMA_VERSION);

        migrate(&connection, None).expect("second migrate");
        let version: i64 = connection
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .expect("version");
        assert_eq!(version, SCHEMA_VERSION);
    }

    #[test]
    fn backs_up_before_migrating_an_existing_database() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("informdock.sqlite");

        {
            let connection = Connection::open(&path).expect("open");
            connection.execute_batch(MIGRATIONS[0]).expect("schema");
            connection
                .execute(
                    "INSERT INTO notes (id, title, done, created_at, marker_id, archived) VALUES ('1', 'legado', 0, 1, NULL, 0)",
                    [],
                )
                .expect("insert");
        }

        let connection = Connection::open(&path).expect("reopen");
        migrate(&connection, Some(&path)).expect("migrate");

        let backups = list_backups(dir.path());
        assert_eq!(backups.len(), 1);

        let count: i64 = connection
            .query_row("SELECT COUNT(*) FROM notes", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 1);
    }

    #[test]
    fn keeps_only_the_most_recent_backups() {
        let dir = tempfile::tempdir().expect("tempdir");
        for index in 0..5 {
            fs::write(
                dir.path()
                    .join(format!("informdock.pre-import-{index}.sqlite")),
                b"backup",
            )
            .expect("write");
            std::thread::sleep(Duration::from_millis(5));
        }
        fs::write(dir.path().join("outro.sqlite"), b"nao e backup").expect("write");

        let removed = prune_backups(dir.path(), 2);

        assert_eq!(removed, 3);
        assert_eq!(list_backups(dir.path()).len(), 2);
        assert!(dir.path().join("outro.sqlite").exists());
    }

    #[test]
    fn rejects_backups_over_the_size_limit() {
        assert!(check_import_size(MAX_IMPORT_BYTES).is_ok());
        assert!(check_import_size(MAX_IMPORT_BYTES + 1).is_err());
    }

    #[test]
    fn rejects_backups_over_the_count_limit() {
        assert!(check_import_limits(1, 1).is_ok());
        assert!(check_import_limits(MAX_IMPORT_NOTES + 1, 0).is_err());
        assert!(check_import_limits(0, MAX_IMPORT_MARKERS + 1).is_err());
    }

    #[test]
    fn writes_export_atomically() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("backup.json");

        write_atomic(&path, "{\"version\":1}").expect("first write");
        write_atomic(&path, "{\"version\":2}").expect("replace");

        assert_eq!(fs::read_to_string(&path).expect("read"), "{\"version\":2}");
        assert!(
            !dir.path()
                .join(format!(".backup.json.{}.tmp", std::process::id()))
                .exists()
        );
    }

    #[test]
    fn validates_sqlite_backups() {
        let dir = tempfile::tempdir().expect("tempdir");
        let valid = dir.path().join("valid.sqlite");
        {
            let connection = Connection::open(&valid).expect("open");
            connection.execute_batch(MIGRATIONS[0]).expect("schema");
        }
        let corrupt = dir.path().join("corrupt.sqlite");
        fs::write(&corrupt, b"nao e um banco").expect("write");

        assert!(validate_sqlite(&valid));
        assert!(!validate_sqlite(&corrupt));
    }

    #[test]
    fn replaces_snapshot_atomically() {
        let mut connection = in_memory();
        write_snapshot(
            &mut connection,
            &StorageSnapshot {
                notes: vec![StoredNote {
                    id: "1".into(),
                    title: "a".into(),
                    heading: Some("Cabeçalho".into()),
                    done: false,
                    created_at: 1,
                    marker_id: None,
                    archived: false,
                    position: Some(0),
                }],
                markers: vec![],
            },
        )
        .expect("first snapshot");

        write_snapshot(
            &mut connection,
            &StorageSnapshot {
                notes: vec![StoredNote {
                    id: "2".into(),
                    title: "b".into(),
                    heading: None,
                    done: true,
                    created_at: 2,
                    marker_id: None,
                    archived: true,
                    position: Some(1),
                }],
                markers: vec![],
            },
        )
        .expect("replace");

        let count: i64 = connection
            .query_row("SELECT COUNT(*) FROM notes", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 1);
        let id: String = connection
            .query_row("SELECT id FROM notes", [], |row| row.get(0))
            .expect("id");
        assert_eq!(id, "2");
    }

    #[test]
    fn sanitize_cleans_missing_marker_and_rejects_duplicates() {
        let backup = BackupSnapshot {
            version: 1,
            notes: vec![StoredNote {
                id: "n1".into(),
                title: " nota ".into(),
                heading: Some("  Título  ".into()),
                done: false,
                created_at: 1,
                marker_id: Some("missing".into()),
                archived: false,
                position: Some(2),
            }],
            markers: vec![],
            claims: vec![],
        };
        let snapshot = sanitize_backup(backup).expect("sanitize");
        assert_eq!(snapshot.snapshot.notes[0].title, "nota");
        assert_eq!(
            snapshot.snapshot.notes[0].heading.as_deref(),
            Some("Título")
        );
        assert_eq!(snapshot.snapshot.notes[0].marker_id, None);
        assert_eq!(snapshot.snapshot.notes[0].position, Some(2));

        let duplicate = BackupSnapshot {
            version: 1,
            notes: vec![
                StoredNote {
                    id: "n1".into(),
                    title: "a".into(),
                    heading: None,
                    done: false,
                    created_at: 1,
                    marker_id: None,
                    archived: false,
                    position: None,
                },
                StoredNote {
                    id: "n1".into(),
                    title: "b".into(),
                    heading: None,
                    done: false,
                    created_at: 2,
                    marker_id: None,
                    archived: false,
                    position: None,
                },
            ],
            markers: vec![],
            claims: vec![],
        };
        assert!(sanitize_backup(duplicate).is_err());
    }

    #[test]
    fn rejects_invalid_marker_color() {
        let backup = BackupSnapshot {
            version: 1,
            notes: vec![],
            markers: vec![StoredMarker {
                id: "m1".into(),
                name: "Casa".into(),
                color: "vermelho".into(),
            }],
            claims: vec![],
        };
        assert!(sanitize_backup(backup).is_err());
    }

    #[test]
    fn sanitizes_and_stores_claims() {
        let mut connection = in_memory();
        write_claims(
            &mut connection,
            &[
                " a ".into(),
                "a".into(),
                "".into(),
                "b".into(),
                "x".repeat(MAX_CLAIM_ID_CHARS + 1),
            ],
        )
        .expect("claims");

        assert_eq!(load_claims_from(&connection).expect("load"), vec!["a", "b"]);
    }

    #[test]
    fn sanitize_keeps_claims_from_backup() {
        let backup = BackupSnapshot {
            version: 1,
            notes: vec![],
            markers: vec![],
            claims: vec![" a ".into(), "a".into(), "b".into()],
        };
        let sanitized = sanitize_backup(backup).expect("sanitize");
        assert_eq!(sanitized.claims, vec!["a", "b"]);
    }

    #[test]
    fn rejects_unknown_backup_version() {
        let backup = BackupSnapshot {
            version: 99,
            notes: vec![],
            markers: vec![],
            claims: vec![],
        };
        assert!(sanitize_backup(backup).is_err());
    }

    #[test]
    fn rejects_negative_note_position() {
        let backup = BackupSnapshot {
            version: 1,
            notes: vec![StoredNote {
                id: "n1".into(),
                title: "nota".into(),
                heading: None,
                done: false,
                created_at: 1,
                marker_id: None,
                archived: false,
                position: Some(-1),
            }],
            markers: vec![],
            claims: vec![],
        };
        assert!(sanitize_backup(backup).is_err());
    }

    #[test]
    fn migrates_from_v2_and_persists_note_positions() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("informdock.sqlite");

        {
            let connection = Connection::open(&path).expect("open");
            connection.execute_batch(MIGRATIONS[0]).expect("v1");
            connection.execute_batch(MIGRATIONS[1]).expect("v2");
            connection
                .pragma_update(None, "user_version", 2_i64)
                .expect("set v2");
            connection
                .execute(
                    "INSERT INTO notes (id, title, heading, done, created_at, marker_id, archived) VALUES ('1', 'legado', NULL, 0, 1, NULL, 0)",
                    [],
                )
                .expect("insert");
        }

        let mut connection = Connection::open(&path).expect("reopen");
        migrate(&connection, Some(&path)).expect("migrate to v3");
        write_snapshot(
            &mut connection,
            &StorageSnapshot {
                notes: vec![
                    StoredNote {
                        id: "a".into(),
                        title: "primeira".into(),
                        heading: None,
                        done: false,
                        created_at: 1,
                        marker_id: None,
                        archived: false,
                        position: Some(1),
                    },
                    StoredNote {
                        id: "b".into(),
                        title: "segunda".into(),
                        heading: None,
                        done: false,
                        created_at: 2,
                        marker_id: None,
                        archived: false,
                        position: Some(0),
                    },
                ],
                markers: vec![],
            },
        )
        .expect("write snapshot");

        let mut stmt = connection
            .prepare("SELECT id FROM notes ORDER BY COALESCE(position, 9223372036854775807) ASC, created_at DESC")
            .expect("prepare");
        let ids: Vec<String> = stmt
            .query_map([], |row| row.get(0))
            .expect("query")
            .map(|r| r.expect("row"))
            .collect();
        assert_eq!(ids, vec!["b", "a"]);
    }
}
