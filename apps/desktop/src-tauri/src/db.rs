use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::error::{AppError, AppResult};

/// Versão atual do schema. Cada item de `MIGRATIONS` corresponde a uma versão.
const SCHEMA_VERSION: i64 = 1;

const MIGRATIONS: &[&str] = &["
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
"];

const BACKUP_VERSION: u32 = 1;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredNote {
    pub id: String,
    pub title: String,
    pub done: bool,
    pub created_at: i64,
    #[serde(default)]
    pub marker_id: Option<String>,
    #[serde(default)]
    pub archived: bool,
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

#[derive(Debug, Serialize)]
pub struct LoadedSnapshot {
    pub notes: Vec<StoredNote>,
    pub markers: Vec<StoredMarker>,
    pub initialized: bool,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct BackupSnapshot {
    #[serde(default = "backup_version")]
    pub version: u32,
    pub notes: Vec<StoredNote>,
    pub markers: Vec<StoredMarker>,
}

fn backup_version() -> u32 {
    BACKUP_VERSION
}

fn db_path(app: &AppHandle) -> AppResult<PathBuf> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| AppError::Storage(format!("diretório de dados indisponível: {err}")))?;
    std::fs::create_dir_all(&dir)?;
    Ok(dir.join("info-desk.sqlite"))
}

/// Copia o banco antes de aplicar uma migração. O backup fica ao lado do banco
/// com a versão de origem e o instante da cópia no nome.
fn backup_before_migration(path: &Path, from_version: i64) -> AppResult<()> {
    if !path.exists() {
        return Ok(());
    }
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0);
    let backup = path.with_file_name(format!("info-desk.backup-v{from_version}-{stamp}.sqlite"));
    std::fs::copy(path, backup)?;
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
        connection.execute_batch(sql)?;
        connection.pragma_update(None, "user_version", version)?;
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

pub fn load(app: &AppHandle) -> AppResult<LoadedSnapshot> {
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
        "SELECT id, title, done, created_at, marker_id, archived FROM notes ORDER BY created_at DESC",
    )?;
    let notes = note_stmt
        .query_map([], |row| {
            Ok(StoredNote {
                id: row.get(0)?,
                title: row.get(1)?,
                done: row.get::<_, i64>(2)? != 0,
                created_at: row.get(3)?,
                marker_id: row.get(4)?,
                archived: row.get::<_, i64>(5)? != 0,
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

    Ok(LoadedSnapshot {
        notes,
        markers,
        initialized,
    })
}

pub fn save(app: &AppHandle, snapshot: &StorageSnapshot) -> AppResult<()> {
    let mut connection = open(app)?;
    write_snapshot(&mut connection, snapshot)
}

fn write_snapshot(connection: &mut Connection, snapshot: &StorageSnapshot) -> AppResult<()> {
    let transaction = connection.transaction()?;
    transaction.execute("DELETE FROM notes", [])?;
    transaction.execute("DELETE FROM markers", [])?;

    {
        let mut note_stmt = transaction.prepare(
            "INSERT INTO notes (id, title, done, created_at, marker_id, archived) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        )?;
        for note in &snapshot.notes {
            note_stmt.execute(params![
                note.id,
                note.title,
                note.done as i64,
                note.created_at,
                note.marker_id,
                note.archived as i64,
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

    transaction.execute(
        "INSERT INTO meta (key, value) VALUES ('initialized', '1')
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [],
    )?;

    transaction.commit()?;
    Ok(())
}

fn is_hex_color(value: &str) -> bool {
    let len = value.len();
    value.starts_with('#')
        && (len == 4 || len == 7)
        && value[1..].bytes().all(|byte| byte.is_ascii_hexdigit())
}

/// Normaliza o backup antes de importar: falha em vez de descartar registros
/// silenciosamente e limpa referências a marcadores que não existem.
pub fn sanitize_backup(backup: BackupSnapshot) -> AppResult<StorageSnapshot> {
    if backup.version != BACKUP_VERSION {
        return Err(AppError::Storage(format!(
            "versão de backup não suportada: {}",
            backup.version
        )));
    }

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
        if note.created_at < 0 {
            return Err(AppError::Storage(format!(
                "backup contém nota com data inválida: {id}"
            )));
        }
        note.marker_id = note
            .marker_id
            .map(|marker| marker.trim().to_string())
            .filter(|marker| !marker.is_empty());
        if !note_ids.insert(id.clone()) {
            return Err(AppError::Storage(format!(
                "backup contém nota duplicada: {id}"
            )));
        }
        note.id = id;
        note.title = title;
        if note
            .marker_id
            .as_ref()
            .is_some_and(|marker| !marker_ids.contains(marker))
        {
            note.marker_id = None;
        }
        notes.push(note);
    }

    Ok(StorageSnapshot { notes, markers })
}

pub fn export_to(app: &AppHandle, target: &Path) -> AppResult<usize> {
    let snapshot = load(app)?;
    let backup = BackupSnapshot {
        version: BACKUP_VERSION,
        notes: snapshot.notes,
        markers: snapshot.markers,
    };
    let text = serde_json::to_string_pretty(&backup)?;
    if let Some(dir) = target.parent() {
        std::fs::create_dir_all(dir)?;
    }
    std::fs::write(target, text)?;
    Ok(backup.notes.len())
}

pub fn import_from(app: &AppHandle, source: &Path) -> AppResult<LoadedSnapshot> {
    let text = std::fs::read_to_string(source)?;
    let backup = serde_json::from_str::<BackupSnapshot>(&text)?;
    let snapshot = sanitize_backup(backup)?;
    save(app, &snapshot)?;
    load(app)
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
        let path = dir.path().join("info-desk.sqlite");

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

        let backups = std::fs::read_dir(dir.path())
            .expect("read dir")
            .filter_map(|entry| entry.ok())
            .filter(|entry| {
                entry
                    .file_name()
                    .to_string_lossy()
                    .starts_with("info-desk.backup-")
            })
            .count();
        assert_eq!(backups, 1);

        let count: i64 = connection
            .query_row("SELECT COUNT(*) FROM notes", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 1);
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
                    done: false,
                    created_at: 1,
                    marker_id: None,
                    archived: false,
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
                    done: true,
                    created_at: 2,
                    marker_id: None,
                    archived: true,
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
                done: false,
                created_at: 1,
                marker_id: Some("missing".into()),
                archived: false,
            }],
            markers: vec![],
        };
        let snapshot = sanitize_backup(backup).expect("sanitize");
        assert_eq!(snapshot.notes[0].title, "nota");
        assert_eq!(snapshot.notes[0].marker_id, None);

        let duplicate = BackupSnapshot {
            version: 1,
            notes: vec![
                StoredNote {
                    id: "n1".into(),
                    title: "a".into(),
                    done: false,
                    created_at: 1,
                    marker_id: None,
                    archived: false,
                },
                StoredNote {
                    id: "n1".into(),
                    title: "b".into(),
                    done: false,
                    created_at: 2,
                    marker_id: None,
                    archived: false,
                },
            ],
            markers: vec![],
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
        };
        assert!(sanitize_backup(backup).is_err());
    }

    #[test]
    fn rejects_unknown_backup_version() {
        let backup = BackupSnapshot {
            version: 99,
            notes: vec![],
            markers: vec![],
        };
        assert!(sanitize_backup(backup).is_err());
    }
}
