// Explorer hosts this window in a different process. Give pointer input a native
// button owned by our UI thread while the webview paints the ring beneath it.
use std::{
    cell::{Cell, UnsafeCell},
    mem::size_of,
    ptr::null_mut,
};
use tauri::{Emitter, Manager, WebviewWindow};
use windows_sys::{
    core::w,
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM},
        System::LibraryLoader::GetModuleHandleW,
        UI::{
            Controls::*,
            Input::KeyboardAndMouse::{TrackMouseEvent, TME_LEAVE, TRACKMOUSEEVENT},
            Shell::{DefSubclassProc, SetWindowSubclass},
            WindowsAndMessaging::*,
        },
    },
};

struct Input {
    widget: WebviewWindow,
    button: HWND,
    wheel_remainder: Cell<i32>,
    hovered: Cell<bool>,
    // The native tooltip borrows this buffer until the next text notification.
    tooltip_text: UnsafeCell<[u16; 512]>,
}

unsafe fn resize(parent: HWND, button: HWND) {
    let mut r = RECT::default();
    GetClientRect(parent, &mut r);
    SetWindowPos(button, HWND_TOP, 0, 0, r.right, r.bottom, SWP_NOACTIVATE);
}

// Child windows are destroyed before their parent's WM_NCDESTROY frees Input.
unsafe extern "system" fn button_messages(
    hwnd: HWND,
    msg: u32,
    wp: WPARAM,
    lp: LPARAM,
    _: usize,
    data: usize,
) -> LRESULT {
    let input = &*(data as *const Input);
    let hovered = match msg {
        WM_MOUSEMOVE if !input.hovered.get() => {
            let mut track = TRACKMOUSEEVENT {
                cbSize: size_of::<TRACKMOUSEEVENT>() as u32,
                dwFlags: TME_LEAVE,
                hwndTrack: hwnd,
                dwHoverTime: 0,
            };
            TrackMouseEvent(&mut track) != 0
        }
        WM_MOUSELEAVE => false,
        _ => return DefSubclassProc(hwnd, msg, wp, lp),
    };
    if input.hovered.replace(hovered) != hovered {
        let _ = input
            .widget
            .emit_to(input.widget.label(), "widget-hover", hovered);
    }
    DefSubclassProc(hwnd, msg, wp, lp)
}

unsafe extern "system" fn messages(
    hwnd: HWND,
    msg: u32,
    wp: WPARAM,
    lp: LPARAM,
    _: usize,
    data: usize,
) -> LRESULT {
    let input = &*(data as *const Input);
    match msg {
        // Keep the first press when the taskbar is inactive. The shell can
        // otherwise consume it while activating the reparented child window.
        WM_MOUSEACTIVATE => MA_NOACTIVATE as LRESULT,
        WM_MOUSEWHEEL => {
            let x = lp as i16 as i32;
            let y = (lp >> 16) as i16 as i32;
            let mut rect = RECT::default();
            if GetWindowRect(input.button, &mut rect) == 0
                || x < rect.left
                || x >= rect.right
                || y < rect.top
                || y >= rect.bottom
            {
                return DefSubclassProc(hwnd, msg, wp, lp);
            }
            let total = input.wheel_remainder.get() + (wp >> 16) as i16 as i32;
            input.wheel_remainder.set(total % 120);
            let steps = -(total / 120);
            if steps != 0 {
                let _ = input
                    .widget
                    .emit_to(input.widget.label(), "favorite-wheel", steps);
            }
            0
        }
        WM_NOTIFY if lp != 0 && (*(lp as *const NMHDR)).code == TTN_GETDISPINFOW => {
            let tip = &mut *(lp as *mut NMTTDISPINFOW);
            let buffer = input.tooltip_text.get().cast::<u16>();
            GetWindowTextW(input.button, buffer, 512);
            tip.lpszText = buffer;
            0
        }
        WM_SIZE => {
            let button = input.button;
            let result = DefSubclassProc(hwnd, msg, wp, lp);
            resize(hwnd, button);
            result
        }
        WM_COMMAND if lp as HWND == input.button && wp >> 16 == BN_CLICKED as usize => {
            let widget = input.widget.clone();
            tauri::async_runtime::spawn(async move {
                let _ = super::toggle_details(widget.app_handle().clone(), widget, None);
            });
            0
        }
        WM_NCDESTROY => {
            drop(Box::from_raw(data as *mut Input));
            DefSubclassProc(hwnd, msg, wp, lp)
        }
        _ => DefSubclassProc(hwnd, msg, wp, lp),
    }
}

pub fn attach(widget: &WebviewWindow) -> std::io::Result<()> {
    let parent = widget.hwnd().map_err(std::io::Error::other)?.0;
    unsafe {
        let instance = GetModuleHandleW(std::ptr::null());
        let button = CreateWindowExW(
            WS_EX_LAYERED,
            w!("BUTTON"),
            w!("Weather Monitor"),
            WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON as u32,
            0,
            0,
            1,
            1,
            parent,
            null_mut(),
            instance,
            std::ptr::null(),
        );
        if button.is_null() {
            return Err(std::io::Error::last_os_error());
        }
        // Alpha 1 keeps the child hit-testable. Alpha 0 would pass clicks through.
        if SetLayeredWindowAttributes(button, 0, 1, LWA_ALPHA) == 0 {
            return Err(std::io::Error::last_os_error());
        }
        let data = Box::into_raw(Box::new(Input {
            widget: widget.clone(),
            button,
            wheel_remainder: Cell::new(0),
            hovered: Cell::new(false),
            tooltip_text: UnsafeCell::new([0; 512]),
        }));
        if SetWindowSubclass(parent, Some(messages), 1, data as usize) == 0 {
            drop(Box::from_raw(data));
            return Err(std::io::Error::other("Cannot attach taskbar input"));
        }
        if SetWindowSubclass(button, Some(button_messages), 1, data as usize) == 0 {
            return Err(std::io::Error::other("Cannot attach taskbar hover"));
        }
        resize(parent, button);
        let tooltip = CreateWindowExW(
            WS_EX_TOPMOST,
            TOOLTIPS_CLASSW,
            std::ptr::null(),
            WS_POPUP | TTS_ALWAYSTIP,
            0,
            0,
            0,
            0,
            parent,
            null_mut(),
            instance,
            std::ptr::null(),
        );
        if !tooltip.is_null() {
            let tool = TTTOOLINFOW {
                cbSize: size_of::<TTTOOLINFOW>() as u32,
                uFlags: TTF_SUBCLASS | TTF_IDISHWND,
                hwnd: parent,
                uId: button as usize,
                lpszText: -1isize as *mut u16,
                ..Default::default()
            };
            SendMessageW(tooltip, TTM_ADDTOOLW, 0, &tool as *const _ as LPARAM);
        }
    }
    Ok(())
}
