use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

static ID_SEQ: AtomicU64 = AtomicU64::new(1);

const CONFIG_FILE: &str = "settings.json";
const DB_FILE: &str = "database.sqlite";
const ARCHIVE_SUBDIRS: &[(&str, &str)] = &[
    ("docs", "01_单证文件"),
    ("contract", "02_客户合同"),
    ("customs", "03_报关资料"),
    ("other", "04_其他附件"),
];

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
    #[serde(default)]
    data_root: String,
    #[serde(default)]
    last_export_dir: String,
    #[serde(default)]
    auto_archive_on_export: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppStatus {
    configured: bool,
    data_root: String,
    db_path: String,
    last_export_dir: String,
    auto_archive_on_export: bool,
    os: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AttachmentItem {
    id: String,
    order_id: String,
    category: String,
    name: String,
    #[serde(rename = "type")]
    mime_type: String,
    size: u64,
    uploaded_at: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AttachmentData {
    id: String,
    order_id: String,
    category: String,
    name: String,
    mime_type: String,
    size: u64,
    uploaded_at: String,
    content_base64: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveDialogResult {
    cancelled: bool,
    path: String,
    parent_dir: String,
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("创建配置目录失败: {e}"))?;
    Ok(dir.join(CONFIG_FILE))
}

fn read_config(app: &AppHandle) -> AppConfig {
    let Ok(p) = config_path(app) else {
        return AppConfig::default();
    };
    fs::read_to_string(p)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_config(app: &AppHandle, cfg: &AppConfig) -> Result<(), String> {
    let p = config_path(app)?;
    let txt = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    fs::write(p, txt).map_err(|e| format!("保存设置失败: {e}"))
}

fn build_status(cfg: &AppConfig) -> AppStatus {
    let root_ok = !cfg.data_root.trim().is_empty() && Path::new(&cfg.data_root).is_dir();
    let db_path = if root_ok {
        Path::new(&cfg.data_root)
            .join(DB_FILE)
            .to_string_lossy()
            .to_string()
    } else {
        String::new()
    };
    AppStatus {
        configured: root_ok,
        data_root: cfg.data_root.clone(),
        db_path,
        last_export_dir: cfg.last_export_dir.clone(),
        auto_archive_on_export: cfg.auto_archive_on_export,
        os: std::env::consts::OS.to_string(),
    }
}

fn open_db(data_root: &str) -> Result<Connection, String> {
    if data_root.trim().is_empty() {
        return Err("尚未配置数据目录".to_string());
    }
    let root = Path::new(data_root);
    fs::create_dir_all(root).map_err(|e| format!("无法创建数据目录: {e}"))?;
    fs::create_dir_all(root.join("assets")).map_err(|e| format!("无法创建 assets 目录: {e}"))?;
    let conn = Connection::open(root.join(DB_FILE))
        .map_err(|e| format!("无法打开 SQLite 数据库: {e}"))?;
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS workspace_kv (
           key TEXT PRIMARY KEY,
           value TEXT NOT NULL,
           updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%S', 'now', 'localtime'))
         );
         CREATE TABLE IF NOT EXISTS orders_index (
           id TEXT PRIMARY KEY,
           contract_no TEXT NOT NULL DEFAULT '',
           customer_name TEXT NOT NULL DEFAULT '',
           firm_name TEXT NOT NULL DEFAULT '',
           status TEXT NOT NULL DEFAULT 'quoting',
           year TEXT NOT NULL DEFAULT '',
           folder_name TEXT NOT NULL DEFAULT '',
           updated_at TEXT NOT NULL DEFAULT ''
         );
         CREATE TABLE IF NOT EXISTS attachments (
           id TEXT PRIMARY KEY,
           order_id TEXT NOT NULL,
           category TEXT NOT NULL,
           file_name TEXT NOT NULL,
           rel_path TEXT NOT NULL,
           mime_type TEXT NOT NULL,
           size INTEGER NOT NULL,
           uploaded_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_attachments_order ON attachments(order_id);",
    )
    .map_err(|e| format!("初始化数据库表失败: {e}"))?;
    Ok(conn)
}

fn sanitize_segment(s: &str, fallback: &str) -> String {
    let cleaned: String = s
        .trim()
        .chars()
        .map(|c| match c {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' | '\r' | '\n' | '\0' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.').trim_matches('_');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.chars().take(80).collect()
    }
}

fn safe_year(s: &str) -> String {
    let y: String = s.chars().filter(|c| c.is_ascii_digit()).take(4).collect();
    if y.len() == 4 {
        y
    } else {
        "2026".to_string()
    }
}

fn category_subdir(cat: &str) -> &'static str {
    ARCHIVE_SUBDIRS
        .iter()
        .find(|(id, _)| *id == cat)
        .map(|(_, dir)| *dir)
        .unwrap_or("04_其他附件")
}

fn ensure_order_dirs(data_root: &str, year: &str, folder_name: &str) -> Result<PathBuf, String> {
    let yr = safe_year(year);
    let fld = sanitize_segment(folder_name, "DRAFT");
    let order_dir = Path::new(data_root).join(&yr).join(&fld);
    fs::create_dir_all(&order_dir).map_err(|e| format!("创建订单目录失败: {e}"))?;
    for (_, sub) in ARCHIVE_SUBDIRS {
        fs::create_dir_all(order_dir.join(sub)).map_err(|e| format!("创建分类目录失败: {e}"))?;
    }
    Ok(order_dir)
}

fn unique_file_path(dir: &Path, raw_name: &str) -> (PathBuf, String) {
    let clean_name = sanitize_segment(raw_name, "attachment");
    let p = dir.join(&clean_name);
    if !p.exists() {
        return (p, clean_name);
    }
    let path_obj = Path::new(&clean_name);
    let stem = path_obj
        .file_stem()
        .map(|x| x.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".to_string());
    let ext = path_obj
        .extension()
        .map(|x| format!(".{}", x.to_string_lossy()))
        .unwrap_or_default();
    for i in 1..1000 {
        let candidate = format!("{stem}({i}){ext}");
        let cp = dir.join(&candidate);
        if !cp.exists() {
            return (cp, candidate);
        }
    }
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let candidate = format!("{stem}_{nanos}{ext}");
    (dir.join(&candidate), candidate)
}

fn safe_join_relative(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let rel_path = Path::new(rel);
    if rel_path.is_absolute() {
        return Err("非法文件路径".to_string());
    }
    for comp in rel_path.components() {
        match comp {
            Component::Normal(_) => {}
            _ => return Err("检测到非法路径组件".to_string()),
        }
    }
    Ok(root.join(rel_path))
}

fn open_path_in_os(target: &Path) -> Result<(), String> {
    if !target.exists() {
        return Err("目标目录不存在".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(target)
            .spawn()
            .map_err(|e| format!("无法打开资源管理器: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(target)
            .spawn()
            .map_err(|e| format!("无法打开访达: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| format!("无法打开文件管理器: {e}"))?;
    }
    Ok(())
}

fn gen_id(prefix: &str) -> String {
    let ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let seq = ID_SEQ.fetch_add(1, Ordering::Relaxed);
    format!("{prefix}_{ms:x}_{seq:x}")
}

#[tauri::command]
fn get_app_status(app: AppHandle) -> Result<AppStatus, String> {
    let cfg = read_config(&app);
    Ok(build_status(&cfg))
}

// Native dialogs need the main event loop to deliver their result. Keep both
// blocking dialog calls on worker threads, including the file I/O that follows.
#[tauri::command]
async fn pick_and_set_data_root(app: AppHandle) -> Result<Option<AppStatus>, String> {
    tauri::async_runtime::spawn_blocking(move || pick_data_root(&app))
        .await
        .map_err(|e| format!("选择目录任务失败: {e}"))?
}

fn pick_data_root(app: &AppHandle) -> Result<Option<AppStatus>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("选择外贸单证工作台的数据与档案总目录")
        .blocking_pick_folder();
    let Some(folder) = picked else {
        return Ok(None);
    };
    let path = folder
        .into_path()
        .map_err(|e| format!("无法解析所选目录: {e}"))?;
    let path_str = path.to_string_lossy().to_string();
    let _conn = open_db(&path_str)?;
    let mut cfg = read_config(app);
    cfg.data_root = path_str;
    write_config(app, &cfg)?;
    Ok(Some(build_status(&cfg)))
}

#[tauri::command]
fn use_default_data_root(app: AppHandle) -> Result<AppStatus, String> {
    let mut cfg = read_config(&app);
    let base = app
        .path()
        .document_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("无法获取文档目录: {e}"))?;
    let target = base.join("外贸订单档案");
    let path_str = target.to_string_lossy().to_string();
    let _conn = open_db(&path_str)?;
    cfg.data_root = path_str;
    write_config(&app, &cfg)?;
    Ok(build_status(&cfg))
}

#[tauri::command]
fn set_export_prefs(
    app: AppHandle,
    last_export_dir: Option<String>,
    auto_archive_on_export: bool,
) -> Result<(), String> {
    let mut cfg = read_config(&app);
    if let Some(dir) = last_export_dir {
        cfg.last_export_dir = dir;
    }
    cfg.auto_archive_on_export = auto_archive_on_export;
    write_config(&app, &cfg)
}

#[tauri::command]
fn load_workspace_state(app: AppHandle) -> Result<Option<String>, String> {
    let cfg = read_config(&app);
    if cfg.data_root.trim().is_empty() {
        return Ok(None);
    }
    let conn = open_db(&cfg.data_root)?;
    let mut stmt = conn
        .prepare("SELECT value FROM workspace_kv WHERE key = 'workspace_state'")
        .map_err(|e| e.to_string())?;
    let res = stmt.query_row([], |row| row.get::<_, String>(0));
    match res {
        Ok(val) => Ok(Some(val)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(format!("读取数据库状态失败: {e}")),
    }
}

#[tauri::command]
fn save_workspace_state(app: AppHandle, json: String) -> Result<(), String> {
    let cfg = read_config(&app);
    let conn = open_db(&cfg.data_root)?;
    conn.execute(
        "INSERT INTO workspace_kv (key, value, updated_at)
         VALUES ('workspace_state', ?1, strftime('%Y-%m-%d %H:%M:%S', 'now', 'localtime'))
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = excluded.updated_at",
        params![json],
    )
    .map_err(|e| format!("写入数据库失败: {e}"))?;

    // Sync lightweight searchable orders_index table
    if let Ok(val) = serde_json::from_str::<serde_json::Value>(&json) {
        if let Some(orders) = val.get("orders").and_then(|x| x.as_array()) {
            let mut stmt = conn
                .prepare(
                    "INSERT INTO orders_index (id, contract_no, customer_name, firm_name, status, year, folder_name, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                     ON CONFLICT(id) DO UPDATE SET
                       contract_no = excluded.contract_no,
                       customer_name = excluded.customer_name,
                       firm_name = excluded.firm_name,
                       status = excluded.status,
                       year = excluded.year,
                       updated_at = excluded.updated_at",
                )
                .map_err(|e| e.to_string())?;
            for o in orders {
                let id = o.get("id").and_then(|v| v.as_str()).unwrap_or("");
                if id.is_empty() {
                    continue;
                }
                let contract_no = o.get("contractNo").and_then(|v| v.as_str()).unwrap_or("");
                let customer_name = o.get("customerName").and_then(|v| v.as_str()).unwrap_or("");
                let firm_name = o.get("firmName").and_then(|v| v.as_str()).unwrap_or("");
                let status = o.get("status").and_then(|v| v.as_str()).unwrap_or("quoting");
                let created_at = o.get("createdAt").and_then(|v| v.as_str()).unwrap_or("");
                let year = safe_year(created_at);
                let saved_at = o.get("savedAt").and_then(|v| v.as_str()).unwrap_or("");
                let _ = stmt.execute(params![
                    id,
                    contract_no,
                    customer_name,
                    firm_name,
                    status,
                    year,
                    "",
                    saved_at
                ]);
            }
        }
    }
    Ok(())
}

#[tauri::command]
fn sync_order_folder(
    app: AppHandle,
    order_id: String,
    year: String,
    folder_name: String,
    order_json: String,
) -> Result<String, String> {
    let cfg = read_config(&app);
    let conn = open_db(&cfg.data_root)?;
    let order_dir = ensure_order_dirs(&cfg.data_root, &year, &folder_name)?;
    fs::write(order_dir.join("order.json"), order_json)
        .map_err(|e| format!("写入 order.json 失败: {e}"))?;
    let yr = safe_year(&year);
    let fld = sanitize_segment(&folder_name, "DRAFT");
    conn.execute(
        "UPDATE orders_index SET year = ?1, folder_name = ?2 WHERE id = ?3",
        params![yr, fld, order_id],
    )
    .ok();
    Ok(order_dir.to_string_lossy().to_string())
}

#[tauri::command]
fn delete_order_record(app: AppHandle, order_id: String) -> Result<(), String> {
    let cfg = read_config(&app);
    if cfg.data_root.trim().is_empty() {
        return Ok(());
    }
    let conn = open_db(&cfg.data_root)?;
    conn.execute("DELETE FROM attachments WHERE order_id = ?1", params![order_id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM orders_index WHERE id = ?1", params![order_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn list_order_files(app: AppHandle, order_id: String) -> Result<Vec<AttachmentItem>, String> {
    let cfg = read_config(&app);
    if cfg.data_root.trim().is_empty() {
        return Ok(vec![]);
    }
    let conn = open_db(&cfg.data_root)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, order_id, category, file_name, mime_type, size, uploaded_at
             FROM attachments
             WHERE order_id = ?1
             ORDER BY uploaded_at DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![order_id], |row| {
            Ok(AttachmentItem {
                id: row.get(0)?,
                order_id: row.get(1)?,
                category: row.get(2)?,
                name: row.get(3)?,
                mime_type: row.get(4)?,
                size: row.get::<_, i64>(5)? as u64,
                uploaded_at: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for item in rows {
        out.push(item.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
fn count_all_order_files(app: AppHandle) -> Result<HashMap<String, u64>, String> {
    let cfg = read_config(&app);
    if cfg.data_root.trim().is_empty() {
        return Ok(HashMap::new());
    }
    let conn = open_db(&cfg.data_root)?;
    let mut stmt = conn
        .prepare("SELECT order_id, COUNT(*) FROM attachments GROUP BY order_id")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)? as u64)))
        .map_err(|e| e.to_string())?;
    let mut map = HashMap::new();
    for row in rows {
        let (oid, cnt) = row.map_err(|e| e.to_string())?;
        map.insert(oid, cnt);
    }
    Ok(map)
}

#[tauri::command]
fn save_order_file(
    app: AppHandle,
    order_id: String,
    year: String,
    folder_name: String,
    category: String,
    file_name: String,
    mime_type: String,
    content_base64: String,
) -> Result<AttachmentItem, String> {
    let cfg = read_config(&app);
    let conn = open_db(&cfg.data_root)?;
    let bytes = B64
        .decode(content_base64.trim())
        .map_err(|e| format!("文件内容解码失败: {e}"))?;
    let order_dir = ensure_order_dirs(&cfg.data_root, &year, &folder_name)?;
    let sub = category_subdir(&category);
    let target_dir = order_dir.join(sub);
    let (full_path, final_name) = unique_file_path(&target_dir, &file_name);
    fs::write(&full_path, &bytes).map_err(|e| format!("写入附件失败: {e}"))?;

    let yr = safe_year(&year);
    let fld = sanitize_segment(&folder_name, "DRAFT");
    let rel_path = format!("{yr}/{fld}/{sub}/{final_name}");
    let id = gen_id("f");
    let size = bytes.len() as u64;
    let uploaded_at: String = conn
        .query_row(
            "SELECT strftime('%Y-%m-%d %H:%M', 'now', 'localtime')",
            [],
            |r| r.get(0),
        )
        .unwrap_or_default();

    conn.execute(
        "INSERT INTO attachments (id, order_id, category, file_name, rel_path, mime_type, size, uploaded_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![id, order_id, category, final_name, rel_path, mime_type, size as i64, uploaded_at],
    )
    .map_err(|e| format!("登记附件索引失败: {e}"))?;

    Ok(AttachmentItem {
        id,
        order_id,
        category,
        name: final_name,
        mime_type,
        size,
        uploaded_at,
    })
}

#[tauri::command]
fn read_order_file(app: AppHandle, file_id: String) -> Result<Option<AttachmentData>, String> {
    let cfg = read_config(&app);
    let conn = open_db(&cfg.data_root)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, order_id, category, file_name, rel_path, mime_type, size, uploaded_at
             FROM attachments WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;
    let row = stmt.query_row(params![file_id], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, String>(2)?,
            r.get::<_, String>(3)?,
            r.get::<_, String>(4)?,
            r.get::<_, String>(5)?,
            r.get::<_, i64>(6)? as u64,
            r.get::<_, String>(7)?,
        ))
    });
    match row {
        Ok((id, order_id, category, name, rel_path, mime_type, size, uploaded_at)) => {
            let full = safe_join_relative(Path::new(&cfg.data_root), &rel_path)?;
            let bytes = fs::read(&full).map_err(|e| format!("读取附件文件失败: {e}"))?;
            Ok(Some(AttachmentData {
                id,
                order_id,
                category,
                name,
                mime_type,
                size,
                uploaded_at,
                content_base64: B64.encode(bytes),
            }))
        }
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn delete_order_file(app: AppHandle, file_id: String) -> Result<(), String> {
    let cfg = read_config(&app);
    let conn = open_db(&cfg.data_root)?;
    let rel: Result<String, _> = conn.query_row(
        "SELECT rel_path FROM attachments WHERE id = ?1",
        params![file_id],
        |r| r.get(0),
    );
    if let Ok(rel_path) = rel {
        if let Ok(full) = safe_join_relative(Path::new(&cfg.data_root), &rel_path) {
            if full.exists() {
                let _ = fs::remove_file(full);
            }
        }
    }
    conn.execute("DELETE FROM attachments WHERE id = ?1", params![file_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn open_order_folder(app: AppHandle, year: String, folder_name: String) -> Result<(), String> {
    let cfg = read_config(&app);
    let dir = ensure_order_dirs(&cfg.data_root, &year, &folder_name)?;
    open_path_in_os(&dir)
}

#[tauri::command]
fn open_data_root(app: AppHandle) -> Result<(), String> {
    let cfg = read_config(&app);
    if cfg.data_root.trim().is_empty() {
        return Err("尚未配置数据目录".to_string());
    }
    let dir = Path::new(&cfg.data_root);
    fs::create_dir_all(dir).map_err(|e| format!("无法创建目录: {e}"))?;
    open_path_in_os(dir)
}

#[tauri::command]
async fn save_file_dialog(
    app: AppHandle,
    default_name: String,
    filter_name: String,
    extensions: Vec<String>,
    content_base64: String,
) -> Result<SaveDialogResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        save_file_with_picker(&app, default_name, filter_name, extensions, content_base64)
    })
    .await
    .map_err(|e| format!("另存为任务失败: {e}"))?
}

fn save_file_with_picker(
    app: &AppHandle,
    default_name: String,
    filter_name: String,
    extensions: Vec<String>,
    content_base64: String,
) -> Result<SaveDialogResult, String> {
    let last_dir = read_config(app).last_export_dir;
    let bytes = B64
        .decode(content_base64.trim())
        .map_err(|e| format!("导出内容解码失败: {e}"))?;
    let mut builder = app
        .dialog()
        .file()
        .set_title("选择保存位置")
        .set_file_name(&default_name);
    if !last_dir.trim().is_empty() && Path::new(&last_dir).is_dir() {
        builder = builder.set_directory(&last_dir);
    }
    let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
    if !ext_refs.is_empty() {
        builder = builder.add_filter(&filter_name, &ext_refs);
    }
    let picked = builder.blocking_save_file();
    let Some(file_path) = picked else {
        return Ok(SaveDialogResult {
            cancelled: true,
            path: String::new(),
            parent_dir: String::new(),
        });
    };
    let path = file_path
        .into_path()
        .map_err(|e| format!("无法解析保存路径: {e}"))?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("无法创建目标文件夹: {e}"))?;
    }
    fs::write(&path, bytes).map_err(|e| format!("保存文件失败: {e}"))?;
    let mut cfg = read_config(app);
    if let Some(parent) = path.parent() {
        cfg.last_export_dir = parent.to_string_lossy().to_string();
        let _ = write_config(app, &cfg);
    }
    Ok(SaveDialogResult {
        cancelled: false,
        path: path.to_string_lossy().to_string(),
        parent_dir: cfg.last_export_dir,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_app_status,
            pick_and_set_data_root,
            use_default_data_root,
            set_export_prefs,
            load_workspace_state,
            save_workspace_state,
            sync_order_folder,
            delete_order_record,
            list_order_files,
            count_all_order_files,
            save_order_file,
            read_order_file,
            delete_order_file,
            open_order_folder,
            open_data_root,
            save_file_dialog,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Export Doc Studio");
}
