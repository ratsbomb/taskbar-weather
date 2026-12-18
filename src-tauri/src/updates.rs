use semver::Version;
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{fs, os::windows::process::CommandExt, path::Path, process::Command};
use tauri::Manager;

const FAILED: &str = "updateInstallFailed";
const MAX_SIZE: u64 = 64 * 1024 * 1024;
static INSTALLING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[derive(Serialize)]
pub struct UpdateStatus {
    installed: String,
    latest: String,
    available: bool,
}

fn compare(installed: &Version, tag: &str) -> Result<UpdateStatus, String> {
    let latest = Version::parse(tag.strip_prefix('v').unwrap_or(tag))
        .map_err(|_| "updateCheckFailed".to_owned())?;
    Ok(UpdateStatus {
        available: latest.cmp_precedence(installed).is_gt(),
        installed: installed.to_string(),
        latest: latest.to_string(),
    })
}

fn latest_release(installed: &Version) -> Result<(UpdateStatus, Value), String> {
    let release = crate::weather::get_json(
        "https://api.github.com/repos/ratsbomb/taskbar-weather/releases/latest",
    )
    .map_err(|_| "updateCheckFailed")?;
    let status = compare(
        installed,
        release["tag_name"].as_str().ok_or("updateCheckFailed")?,
    )?;
    Ok((status, release))
}

#[tauri::command]
pub async fn check_update(app: tauri::AppHandle) -> Result<UpdateStatus, String> {
    let installed = app.package_info().version.clone();
    tauri::async_runtime::spawn_blocking(move || {
        latest_release(&installed).map(|(status, _)| status)
    })
    .await
    .map_err(|_| "updateCheckFailed")?
}

struct Installer {
    url: String,
    size: u64,
    hash: String,
}

fn installer(release: &Value, installed: &Version, expected: &str) -> Result<Installer, String> {
    let tag = release["tag_name"].as_str().ok_or(FAILED)?;
    let status = compare(installed, tag)?;
    if !status.available
        || status.latest != expected
        || release["draft"] != false
        || release["prerelease"] != false
    {
        return Err(FAILED.into());
    }
    let name = format!("Weather-Monitor_{expected}_x64-setup.exe");
    let url = format!("https://github.com/ratsbomb/taskbar-weather/releases/download/{tag}/{name}");
    let asset = release["assets"]
        .as_array()
        .ok_or(FAILED)?
        .iter()
        .find(|a| a["name"] == name && a["browser_download_url"] == url)
        .ok_or(FAILED)?;
    let size = asset["size"]
        .as_u64()
        .filter(|n| (1..=MAX_SIZE).contains(n))
        .ok_or(FAILED)?;
    let hash = asset["digest"]
        .as_str()
        .and_then(|s| s.strip_prefix("sha256:"))
        .filter(|h| h.len() == 64 && h.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or(FAILED)?;
    Ok(Installer {
        url,
        size,
        hash: hash.to_ascii_lowercase(),
    })
}

fn download(asset: &Installer, dir: &Path) -> Result<tempfile::TempPath, String> {
    fs::create_dir_all(dir).map_err(|_| FAILED)?;
    let path = tempfile::Builder::new()
        .suffix(".exe")
        .tempfile_in(dir)
        .map_err(|_| FAILED)?
        .into_temp_path();
    let curl =
        std::path::PathBuf::from(std::env::var_os("SystemRoot").unwrap_or("C:\\Windows".into()))
            .join("System32/curl.exe");
    let status = Command::new(curl)
        .args([
            "--disable",
            "--silent",
            "--fail",
            "--location",
            "--proto",
            "=https",
            "--max-time",
            "180",
            "--max-filesize",
        ])
        .arg(asset.size.to_string())
        .arg("--output")
        .arg(&path)
        .arg(&asset.url)
        .creation_flags(0x08000000)
        .status()
        .map_err(|_| FAILED)?;
    if !status.success() || fs::metadata(&path).map_err(|_| FAILED)?.len() != asset.size {
        return Err(FAILED.into());
    }
    let bytes = fs::read(&path).map_err(|_| FAILED)?;
    if Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>()
        != asset.hash
    {
        return Err(FAILED.into());
    }
    Ok(path)
}

pub fn clean_installers(app: &tauri::AppHandle) {
    if let Ok(cache) = app.path().app_cache_dir() {
        if let Ok(files) = fs::read_dir(cache.join("updates")) {
            for file in files.flatten() {
                if file.path().extension().is_some_and(|ext| ext == "exe") {
                    let _ = fs::remove_file(file.path());
                }
            }
        }
    }
}

#[tauri::command]
pub async fn install_update(app: tauri::AppHandle, version: String) -> Result<(), String> {
    let _guard = INSTALLING.try_lock().map_err(|_| FAILED)?;
    let installed = app.package_info().version.clone();
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|_| FAILED)?
        .join("updates");
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let (_, release) = latest_release(&installed)?;
        let asset = installer(&release, &installed, &version)?;
        let path = download(&asset, &dir)?;
        Command::new(&path)
            .args(["/P", "/UPDATE", "/R"])
            .spawn()
            .map_err(|_| FAILED)?;
        // Windows locks the running installer. Clean it up on a later launch.
        drop(path);
        Ok(())
    })
    .await
    .map_err(|_| FAILED)??;
    app.exit(0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_expected_newer_release_can_install() {
        let installed = Version::new(1, 0, 0);
        let mut release = serde_json::json!({
            "tag_name":"v1.0.1","draft":false,"prerelease":false,
            "assets":[{"name":"Weather-Monitor_1.0.1_x64-setup.exe",
            "browser_download_url":"https://github.com/ratsbomb/taskbar-weather/releases/download/v1.0.1/Weather-Monitor_1.0.1_x64-setup.exe",
            "digest":format!("sha256:{}", "a".repeat(64)), "size":123}]
        });
        assert!(installer(&release, &installed, "1.0.1").is_ok());
        assert!(installer(&release, &installed, "1.0.2").is_err());
        assert!(installer(&release, &Version::new(1, 0, 1), "1.0.1").is_err());
        for (field, value) in [
            ("digest", "invalid".into()),
            ("size", 0.into()),
            ("browser_download_url", "https://example.org".into()),
        ] {
            let original = release["assets"][0][field].take();
            release["assets"][0][field] = value;
            assert!(installer(&release, &installed, "1.0.1").is_err());
            release["assets"][0][field] = original;
        }
    }
    #[test]
    fn compare_release_tags() {
        let installed = Version::parse("0.3.9").unwrap();
        assert!(compare(&installed, "v0.3.10").unwrap().available);
        for tag in ["v0.3.8", "0.3.9", "v0.3.9+build.2", "v0.3.9-beta.1"] {
            assert!(!compare(&installed, tag).unwrap().available);
        }
        assert!(compare(&installed, "invalid").is_err());
    }
    #[test]
    #[ignore = "requires network access to GitHub Releases"]
    fn public_release_check() {
        let installed = Version::new(0, 0, 0);
        let (result, release) = latest_release(&installed).unwrap();
        let asset = installer(&release, &installed, &result.latest).unwrap();
        let dir = tempfile::tempdir().unwrap();
        download(&asset, dir.path()).unwrap();
        assert!(result.available);
        println!("Published release: {}", result.latest);
    }
}
