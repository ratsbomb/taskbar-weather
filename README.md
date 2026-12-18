# Weather Monitor

English · [한국어](README.ko.md) · [日本語](README.ja.md)

See your city's weather and temperature in the Windows 11 taskbar. The ring shows the chance of precipitation for the current hour. Click the widget to open the 24-hour forecast, seven-day outlook and air quality report.

<p><img src="docs/images/tokyo-taskbar.png" width="140" alt="Windows taskbar widget showing 7°C in Tokyo"><br><img src="docs/images/tokyo-forecast.png" width="430" alt="Tokyo weather, air quality and hourly forecast"></p>

## Install and choose a city

1. Open [GitHub Releases](https://github.com/ratsbomb/taskbar-weather/releases/latest). Under **Assets**, download the Windows 11 x64 installer ending in `_x64-setup.exe` and run it.
2. The **Choose your city** screen opens automatically on first launch. Choose a language, then type a city name. For London in the UK, search for `London` and select **London · United Kingdom · England**.

   <img src="docs/images/first-launch.png" width="320" alt="First launch with language options and an empty city search field">

3. The taskbar widget shows the city's weather and temperature. In this London capture, the cloud icon and **12°C** show the conditions at the time. Click the widget to see the forecast. Your city is remembered on the next launch.

   <img src="docs/images/london-taskbar.png" width="160" alt="London taskbar widget with a cloud icon, 12°C and a smiling air-quality indicator">

Open **Settings** to change cities, switch languages or start the widget at Windows sign-in. The interface supports English, Korean and Japanese. It follows your system language preference and falls back to English.

Starting with v0.3.12, select **Check for updates** in Settings, then **Install and restart app** when a new version is available. The app checks the file size and SHA-256 against GitHub's release metadata before running the installer. For older versions, use the installer above once to upgrade.

## Forecasts and air quality

Choose **South Korea** to search the embedded KMA district list offline using Korean names. Choose **International** to search GeoNames through Open-Meteo. Outside South Korea, forecasts use the selected city's local time and require no personal API key. PM10 and PM2.5 concentrations are CAMS model estimates. The widget grades them using Korean concentration thresholds. [City search](https://open-meteo.com/en/docs/geocoding-api) · [Weather](https://open-meteo.com/en/docs) · [Air quality](https://open-meteo.com/en/docs/air-quality-api)

South Korea also defaults to Open-Meteo forecasts and CAMS air quality estimates without a key. Korean district search stays offline. Saving a personal key switches Korean locations to Korea Meteorological Administration (KMA) forecasts and AirKorea observations. Remove the saved key in Settings to return to Open-Meteo. For this optional integration, apply for all three services through the Public Data Portal. [Short-range forecast](https://www.data.go.kr/data/15084084/openapi.do) · [Medium-range forecast](https://www.data.go.kr/data/15059468/openapi.do) · [AirKorea observations](https://www.data.go.kr/data/15073861/openapi.do)

In **Settings**, enter your decoded service key under **Personal API key**. **Test connection** checks each service using the entered key, or the saved key if the field is empty. **Save key** stores it for the current Windows user. If a service returns HTTP 403, check its access approval and key activation status.

Installed builds store the key in `%APPDATA%\local.weathermonitor.desktop\weather.local.json`. Development builds use `config/weather.local.json`. The installer excludes personal keys.

## Reading the widget

- The face beside the temperature shows the worse available hourly grade for PM10 and PM2.5. Blue indicates good, green moderate, orange poor and red very poor. If a request fails or both readings are missing, the app shows the last readings received for that location less than an hour ago. The popup and tooltip label them as previous data. With no recent readings, a gray question mark appears. The tooltip gives both grades and the observation time.
- In South Korea, AirKorea readings come from the nearest eligible station within 35 km of the district reference point. Weather and air quality refresh automatically every 30 minutes. Domestic times use Korea Standard Time.
- The forecast popup remembers the last hourly or weekly tab you opened. Press Esc or click outside to close it. Taskbar animations respect the system's reduced-motion setting.
- For KMA forecasts, the app prefers current observations for temperature, humidity and wind, and estimates wind chill in cold, windy conditions. Morning and afternoon rain chances use the highest available hourly probability for short-range forecasts and the provider's period probability for medium-range forecasts. A dash indicates missing data.

## Development

Use Windows 11 x64, MSVC C++ Build Tools, the Windows SDK, WebView2, the Rust MSVC toolchain and Node.js 24. Taskbar integration uses the [Deskband11Lib Tauri plugin](https://github.com/airtaxi/Deskband11Lib).

```powershell
npm ci
npm run native
npm run tauri -- dev
```

Run tests and build the installer with the following commands.

```powershell
npm test
cargo test --manifest-path src-tauri/Cargo.toml
node tests/motion.browser.mjs
npm run tauri -- build --bundles nsis
```

To check live KMA observations and forecasts with an approved key, run `cargo test --manifest-path src-tauri/Cargo.toml live_bangbae -- --ignored --nocapture`. The NSIS installer is written to `src-tauri/target/release/bundle/nsis/`.

© 2026 [FlowerBoy](https://www.xinu.pe.kr) · [MIT License](LICENSE).
