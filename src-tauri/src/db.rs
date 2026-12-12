use std::path::PathBuf;

use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::error::{AppError, AppResult};

const SCHEMA: &str = "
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
";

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

fn db_path(app: &AppHandle) -> AppResult<PathBuf> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| AppError::Storage(format!("diretório de dados indisponível: {err}")))?;
    std::fs::create_dir_all(&dir)?;
    Ok(dir.join("info-desk.sqlite"))
}

fn open(app: &AppHandle) -> AppResult<Connection> {
    let connection = Connection::open(db_path(app)?)?;
    connection.execute_batch(SCHEMA)?;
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

#[cfg(test)]
mod tests {
    use super::*;

    fn in_memory() -> Connection {
        let connection = Connection::open_in_memory().expect("open");
        connection.execute_batch(SCHEMA).expect("schema");
        connection
    }

    #[test]
    fn replaces_snapshot_atomically() {
        let mut connection = in_memory();
        {
            let transaction = connection.transaction().expect("tx");
            transaction
                .execute(
                    "INSERT INTO notes (id, title, done, created_at, marker_id, archived) VALUES ('1', 'a', 0, 1, NULL, 0)",
                    [],
                )
                .expect("insert");
            transaction.commit().expect("commit");
        }

        {
            let transaction = connection.transaction().expect("tx");
            transaction.execute("DELETE FROM notes", []).expect("clear");
            transaction
                .execute(
                    "INSERT INTO notes (id, title, done, created_at, marker_id, archived) VALUES ('2', 'b', 1, 2, NULL, 1)",
                    [],
                )
                .expect("insert");
            transaction.commit().expect("commit");
        }

        let count: i64 = connection
            .query_row("SELECT COUNT(*) FROM notes", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 1);
        let id: String = connection
            .query_row("SELECT id FROM notes", [], |row| row.get(0))
            .expect("id");
        assert_eq!(id, "2");
    }
}
