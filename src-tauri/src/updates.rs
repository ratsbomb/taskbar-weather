use semver::Version;
use serde::Serialize;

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

fn latest_release(installed: &Version) -> Result<UpdateStatus, String> {
    let release = crate::weather::get_json(
        "https://api.github.com/repos/ratsbomb/taskbar-weather/releases/latest",
    )
    .map_err(|_| "updateCheckFailed")?;
    compare(
        installed,
        release["tag_name"].as_str().ok_or("updateCheckFailed")?,
    )
}

#[tauri::command]
pub async fn check_update(app: tauri::AppHandle) -> Result<UpdateStatus, String> {
    let installed = app.package_info().version.clone();
    tauri::async_runtime::spawn_blocking(move || latest_release(&installed))
        .await
        .map_err(|_| "updateCheckFailed")?
}

#[cfg(test)]
mod tests {
    use super::*;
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
        let result = latest_release(&Version::new(0, 0, 0)).unwrap();
        assert!(result.available);
        println!("Published release: {}", result.latest);
    }
}
