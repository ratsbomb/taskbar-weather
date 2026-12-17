use crate::weather::{Forecast, Kma, Provider};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;
use tokio::sync::Mutex;
#[derive(Default)]
pub struct Service(pub Mutex<HashMap<String, Entry>>);
#[derive(Default)]
pub struct Entry {
    data: Option<Forecast>,
    next: i64,
    attempt: i64,
    failures: u32,
    message: String,
    limited: bool,
}
#[derive(Serialize)]
pub struct Snapshot {
    data: Option<Forecast>,
    message: String,
    config: String,
}
#[derive(Deserialize)]
struct Key {
    #[serde(rename = "serviceKey")]
    key: String,
}
fn config(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = if cfg!(debug_assertions) {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../config")
    } else {
        app.path().app_config_dir().map_err(|e| e.to_string())?
    };
    fs::create_dir_all(&dir).map_err(|_| "설정 폴더 생성 실패")?;
    let path = dir.join("weather.local.json");
    match fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&path)
    {
        Ok(mut f) => {
            use std::io::Write;
            f.write_all(b"{\n  \"serviceKey\": \"\"\n}\n")
                .map_err(|_| "설정 파일 생성 실패")?
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
        Err(_) => return Err("설정 파일 생성 실패".into()),
    }
    Ok(path)
}
fn read_key(path: &Path) -> Option<String> {
    let s = fs::read_to_string(path).ok()?;
    let key = serde_json::from_str::<Key>(s.trim_start_matches('\u{feff}'))
        .ok()?
        .key;
    Some(key.trim().to_owned()).filter(|s| !s.is_empty())
}
// A key selects the Korean providers only for Korean locations.
fn korean_key(city: &crate::city::City, path: &Path) -> Option<String> {
    if city.country_code == "KR" {
        read_key(path)
    } else {
        None
    }
}
#[tauri::command]
pub async fn air_quality(
    app: tauri::AppHandle,
    region: String,
) -> Result<crate::air::Observation, String> {
    let city = crate::city::City::parse(&region)?;
    let key = korean_key(&city, &config(&app)?);
    tauri::async_runtime::spawn_blocking(move || fetch_air(&city, key.as_deref()))
        .await
        .map_err(|_| "대기질 조회 작업 실패")?
}
fn fetch_air(
    city: &crate::city::City,
    key: Option<&str>,
) -> Result<crate::air::Observation, String> {
    let Some(key) = key else {
        return crate::air::global(city);
    };
    let station = city.area().station;
    if station.is_empty() {
        return Err("가까운 측정소가 없습니다.".into());
    }
    crate::air::fetch(key, station)
}
fn fetch_weather(
    city: &crate::city::City,
    key: Option<&str>,
) -> Result<Forecast, crate::weather::Failure> {
    let Some(key) = key else {
        return crate::city::global(city);
    };
    let area = city.area();
    Kma(area).fetch(key, area.grid)
}
#[tauri::command]
pub fn has_key(app: tauri::AppHandle) -> Result<bool, String> {
    Ok(read_key(&config(&app)?).is_some())
}
fn persist_key(path: &Path, input: &str) -> Result<(), String> {
    let key = input.trim();
    if key.is_empty() || key.len() > 1024 || key.chars().any(char::is_whitespace) {
        return Err("invalidKey".into());
    }
    write_key(path, key)
}
fn write_key(path: &Path, key: &str) -> Result<(), String> {
    let mut pending = tempfile::NamedTempFile::new_in(path.parent().ok_or("saveFailed")?)
        .map_err(|_| "saveFailed")?;
    serde_json::to_writer_pretty(&mut pending, &serde_json::json!({"serviceKey":key}))
        .map_err(|_| "saveFailed")?;
    pending.as_file().sync_all().map_err(|_| "saveFailed")?;
    pending.persist(path).map_err(|_| "saveFailed")?;
    Ok(())
}
#[tauri::command]
pub async fn remove_key(app: tauri::AppHandle) -> Result<(), String> {
    let service = app.state::<Service>();
    let mut entries = service.0.lock().await;
    write_key(&config(&app)?, "")?;
    entries.retain(|name, _| !name.starts_with("KR-"));
    Ok(())
}
#[tauri::command]
pub async fn save_key(app: tauri::AppHandle, key: String) -> Result<(), String> {
    let service = app.state::<Service>();
    let mut entries = service.0.lock().await;
    persist_key(&config(&app)?, &key)?;
    entries.retain(|name, _| !name.starts_with("KR-"));
    Ok(())
}
#[tauri::command]
pub async fn check_services(
    app: tauri::AppHandle,
    key: Option<String>,
) -> Result<[Option<String>; 3], String> {
    let candidate = key.as_deref().unwrap_or("").trim();
    let key = if candidate.is_empty() {
        read_key(&config(&app)?).ok_or("missingKey")?
    } else {
        candidate.to_string()
    };
    tauri::async_runtime::spawn_blocking(move || {
        let [short, mid] = crate::weather::check_weather(&key);
        [short, mid, crate::air::fetch(&key, "서초구").err()]
    })
    .await
    .map_err(|_| "checkFailed".into())
}
#[tauri::command]
pub fn open_service(id: &str) -> Result<(), String> {
    if !matches!(id, "15084084" | "15059468" | "15073861") {
        return Err("linkFailed".into());
    }
    open_url(&format!("https://www.data.go.kr/data/{id}/openapi.do"))
}
#[tauri::command]
pub fn open_release() -> Result<(), String> {
    open_url("https://github.com/ratsbomb/taskbar-weather/releases/latest")
}
fn open_url(url: &str) -> Result<(), String> {
    let url: Vec<u16> = url.encode_utf16().chain(Some(0)).collect();
    use windows_sys::{core::w, Win32::UI::Shell::ShellExecuteW};
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            w!("open"),
            url.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            1,
        )
    };
    if result as isize <= 32 {
        return Err("linkFailed".into());
    }
    Ok(())
}
const FORECAST_INTERVAL_SECS: i64 = 30 * 60;

fn retry(failures: u32) -> i64 {
    (60i64 << failures.saturating_sub(1).min(4)).min(900)
}
impl Entry {
    fn due(&self, requested: i64, force: bool) -> bool {
        requested >= self.next || (force && !self.limited && requested > self.attempt)
    }
}
fn cache_id(city: &crate::city::City, use_kma: bool) -> String {
    if use_kma {
        format!("KR-{}", city.area().code)
    } else if city.country_code == "KR" {
        format!("KR-open-meteo-{:.6}-{:.6}", city.latitude, city.longitude)
    } else {
        format!(
            "{}-{:.5}-{:.5}",
            city.country_code, city.latitude, city.longitude
        )
    }
}
fn cache_file(app: &tauri::AppHandle, region: &str) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join(format!("{region}.json")))
}
#[tauri::command]
pub fn cached_forecast(app: tauri::AppHandle, region: String) -> Result<Option<Forecast>, String> {
    let city = crate::city::City::parse(&region)?;
    let id = cache_id(&city, korean_key(&city, &config(&app)?).is_some());
    Ok(fs::read(cache_file(&app, &id)?)
        .ok()
        .and_then(|s| serde_json::from_slice(&s).ok()))
}
#[tauri::command]
pub async fn forecast(
    app: tauri::AppHandle,
    region: String,
    force: bool,
) -> Result<Snapshot, String> {
    let city = crate::city::City::parse(&region)?;
    let path = config(&app)?;
    let now = || {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64
    };
    let requested = now();
    let service = app.state::<Service>();
    let mut entries = service.0.lock().await;
    let key = korean_key(&city, &path);
    let id = cache_id(&city, key.is_some());
    let cache = cache_file(&app, &id)?;
    let state = entries.entry(id).or_insert_with(|| {
        let data: Option<Forecast> = fs::read(&cache)
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok());
        Entry {
            next: data
                .as_ref()
                .map_or(0, |s| s.updated + FORECAST_INTERVAL_SECS),
            message: data
                .as_ref()
                .map_or_else(String::new, |s| s.warning.clone()),
            data,
            ..Entry::default()
        }
    });
    if state.due(requested, force) {
        match tauri::async_runtime::spawn_blocking(move || fetch_weather(&city, key.as_deref()))
            .await
            .map_err(|_| "조회 작업 실패")?
        {
            Ok(data) => {
                if let Some(dir) = cache.parent() {
                    let _ = fs::create_dir_all(dir);
                }
                let tmp = cache.with_extension("tmp");
                if let Ok(bytes) = serde_json::to_vec(&data) {
                    if fs::write(&tmp, bytes).is_ok() {
                        let _ = fs::rename(tmp, &cache);
                    }
                }
                state.message = if data.warning.is_empty() {
                    String::new()
                } else {
                    data.warning.clone()
                };
                state.data = Some(data);
                state.failures = 0;
                state.next = now() + FORECAST_INTERVAL_SECS;
                state.limited = false;
            }
            Err(e) => {
                state.failures += 1;
                state.message = e.0;
                state.limited = e.1 > 0;
                state.next = now() + retry(state.failures).max(e.1.min(i64::MAX as u64 / 2) as i64);
            }
        }
        state.attempt = now();
    }
    Ok(Snapshot {
        data: state.data.clone(),
        message: state.message.clone(),
        config: path.display().to_string(),
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn korean_providers_require_a_saved_key_and_separate_caches() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("weather.local.json");
        let kr = crate::city::City::parse("방배3동").unwrap();
        let jp = crate::city::City::parse(
            r#"{"name":"Tokyo","country_code":"JP","latitude":35.69,"longitude":139.69}"#,
        )
        .unwrap();
        assert!(korean_key(&kr, &path).is_none());
        let default = cache_id(&kr, false);
        assert!(default.starts_with("KR-open-meteo-"));
        persist_key(&path, "test-only").unwrap();
        assert!(korean_key(&kr, &path).is_some());
        assert_eq!(cache_id(&kr, true), "KR-1165062000");
        assert!(korean_key(&jp, &path).is_none());
        write_key(&path, "").unwrap();
        assert!(korean_key(&kr, &path).is_none());
    }
    #[test]
    #[ignore = "requires Open-Meteo network access"]
    fn live_korea_without_key() {
        let city = crate::city::City::parse("방배3동").unwrap();
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("weather.local.json");
        write_key(&path, "").unwrap();
        let key = korean_key(&city, &path);
        let forecast = fetch_weather(&city, key.as_deref())
            .unwrap()
            .global
            .unwrap();
        assert_eq!(forecast["timezone"], "Asia/Seoul");
        assert!(forecast["current"]["temperature_2m"].is_number());
        assert!(forecast["daily"]["time"].as_array().unwrap().len() >= 7);
        let air = serde_json::to_value(fetch_air(&city, key.as_deref()).unwrap()).unwrap();
        assert!(air["pm10"]["value"].is_number() && air["pm25"]["value"].is_number());
    }
    #[test]
    fn save_and_replace_local_key() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("weather.local.json");
        persist_key(&path, " old ").unwrap();
        persist_key(&path, "new").unwrap();
        assert!(persist_key(&path, " ").is_err());
        assert_eq!(read_key(&path).as_deref(), Some("new"));
    }
    #[test]
    fn automatic_refresh_after_thirty_minutes() {
        let entry = Entry {
            next: 1000 + FORECAST_INTERVAL_SECS,
            ..Entry::default()
        };
        assert!(!entry.due(2799, false));
        assert!(entry.due(2800, false));
        assert!(entry.due(1001, true));
    }
    #[test]
    fn capped_retry() {
        assert_eq!([1, 2, 4, 5, 8].map(retry), [60, 120, 480, 900, 900]);
    }
    #[test]
    fn default_grid() {
        assert_eq!(
            crate::city::legacy("방배3동").map(|a| a.grid),
            Some([60, 125])
        );
    }
    #[test]
    fn cache_expiry_and_coalescing() {
        let state = Entry {
            next: 1000,
            attempt: 100,
            ..Entry::default()
        };
        assert!(!state.due(999, false) && state.due(1000, false));
        assert!(!state.due(99, true) && state.due(101, true));
        let throttled = Entry {
            limited: true,
            ..state
        };
        assert!(!throttled.due(999, true) && throttled.due(1000, false));
    }
}
