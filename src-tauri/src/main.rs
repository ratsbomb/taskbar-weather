#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod air;
mod city;
mod input;
mod service;
mod weather;
mod updates;
use tauri::{Manager, PhysicalPosition};
use tauri_plugin_deskband11lib::{
    taskbar_window_builder, TaskbarContentHostOptions, TaskbarWindowController,
};
#[tauri::command]
fn toggle_details(
    app: tauri::AppHandle,
    widget: tauri::WebviewWindow,
    show_only: Option<bool>,
) -> tauri::Result<()> {
    let details = app.get_webview_window("details").unwrap();
    if details.is_visible()? && !show_only.unwrap_or(false) {
        return details.hide();
    }
    {
        let p = widget.outer_position()?;
        let size = details.outer_size()?;
        if let Some(monitor) = widget.current_monitor()? {
            let work = monitor.work_area();
            let x = p.x.clamp(
                work.position.x,
                (work.position.x + work.size.width as i32 - size.width as i32).max(work.position.x),
            );
            let y = (p.y - size.height as i32).clamp(
                work.position.y,
                (work.position.y + work.size.height as i32 - size.height as i32)
                    .max(work.position.y),
            );
            details.set_position(PhysicalPosition::new(x, y))?;
        }
    }
    details.show()?;
    details.set_focus()
}
#[tauri::command]
fn dismiss_details(window: tauri::WebviewWindow) -> tauri::Result<()> {
    if window.label() == "details" {
        window.hide()?;
    }
    Ok(())
}

#[tauri::command]
fn tooltip(window: tauri::WebviewWindow, text: String) -> Result<(), String> {
    use windows_sys::{
        core::w,
        Win32::UI::WindowsAndMessaging::{FindWindowExW, SetWindowTextW},
    };
    let parent = window.hwnd().map_err(|e| e.to_string())?.0;
    let title: Vec<u16> = text.encode_utf16().chain(Some(0)).collect();
    unsafe {
        let button = FindWindowExW(parent, std::ptr::null_mut(), w!("BUTTON"), std::ptr::null());
        if !button.is_null() {
            SetWindowTextW(button, title.as_ptr());
        }
    }
    Ok(())
}
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
#[tauri::command]
fn startup() -> bool {
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(RUN)
        .and_then(|k| k.get_value::<String, _>("Weather Monitor"))
        .is_ok()
}
#[tauri::command]
fn set_startup(enabled: bool) -> Result<(), String> {
    let (k, _) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .create_subkey(RUN)
        .map_err(|e| e.to_string())?;
    if enabled {
        k.set_value(
            "Weather Monitor",
            &format!(
                "\"{}\"",
                std::env::current_exe()
                    .map_err(|e| e.to_string())?
                    .display()
            ),
        )
        .map_err(|e| e.to_string())
    } else {
        match k.delete_value("Weather Monitor") {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
        .plugin(tauri_plugin_deskband11lib::init())
        .manage(service::Service::default())
        .invoke_handler(tauri::generate_handler![
            city::search_cities,
            service::forecast,
            service::air_quality,
            service::cached_forecast,
            service::has_key,
            service::save_key,
            service::remove_key,
            service::check_services,
            service::open_service,
            service::open_release,
            updates::check_update,
            updates::install_update,
            startup,
            set_startup,
            tooltip,
            toggle_details,
            dismiss_details
        ])
        .on_window_event(|w, e| {
            if w.label() == "details" {
                if matches!(e, tauri::WindowEvent::Focused(false)) {
                    let _ = w.hide();
                }
                if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                    api.prevent_close();
                    let _ = w.hide();
                }
            }
        })
        .setup(|app| {
            updates::clean_installers(app.handle());
            TaskbarWindowController::new(app.handle(), "widget", |app, label| {
                let widget =
                    taskbar_window_builder(app, label, tauri::WebviewUrl::App("index.html".into()))
                        .title("Weather Monitor Widget")
                        .transparent(true)
                        .build()?;
                input::attach(&widget).map_err(tauri::Error::Io)?;
                Ok(widget)
            })
            .options(TaskbarContentHostOptions {
                preferred_width: Some(124.0),
                ..Default::default()
            })
            .start()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Weather Monitor startup failed");
}
