// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use tauri_plugin_sql::{Migration, MigrationKind};

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_schema",
        sql: "CREATE TABLE connection_types (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, color TEXT NOT NULL, compatible_with TEXT NOT NULL);\
               CREATE TABLE devices (id TEXT PRIMARY KEY, name TEXT NOT NULL, image_path TEXT, x REAL NOT NULL, y REAL NOT NULL, notes TEXT NOT NULL DEFAULT '');\
               CREATE TABLE ports (id TEXT PRIMARY KEY, device_id TEXT NOT NULL, label TEXT NOT NULL, connection_type_id TEXT NOT NULL, role TEXT NOT NULL);\
               CREATE TABLE connections (id TEXT PRIMARY KEY, from_port_id TEXT NOT NULL, to_port_id TEXT NOT NULL);",
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:desksetup.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
