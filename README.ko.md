# Weather Monitor

[English](README.md) · 한국어 · [日本語](README.ja.md)

Windows 11 작업 표시줄에서 선택한 도시의 현재 날씨와 기온을 확인하고 아이콘을 눌러 24시간·7일 예보를 연다. 원형 링은 현재 시간대의 강수 확률이다. 처음 실행하면 도시 선택 화면이 열리고, 다음 실행부터는 마지막으로 선택한 지역을 사용한다. 설정에서 국내외 도시를 검색해 선택하거나 로그인 시 실행을 켤 수 있다.

<p><img src="docs/images/tokyo-taskbar.png" width="140" alt="도쿄 기온 7°C를 표시하는 Windows 작업 표시줄 위젯"><br><img src="docs/images/tokyo-forecast.png" width="430" alt="도쿄의 현재 날씨, 대기질과 시간별 예보"></p>

## Windows 설치와 첫 도시 선택

1. [GitHub Releases](https://github.com/ratsbomb/taskbar-weather/releases/latest)의 **Assets**에서 이름이 `_x64-setup.exe`로 끝나는 Windows 11 x64 설치 파일을 내려받아 실행하세요.
2. 처음 실행하면 **도시 선택** 화면이 자동으로 열립니다. 언어를 고른 뒤 도시 이름을 입력하세요. 예를 들어 아래 영문 화면에서는 `London`을 검색하고 **London · United Kingdom · England**를 선택하면 됩니다.

   <img src="docs/images/first-launch.png" width="320" alt="언어 선택 버튼과 빈 도시 검색란이 있는 첫 실행 화면">

3. 도시를 선택하면 작업 표시줄에 날씨 아이콘과 기온이 나타납니다. 아래는 촬영 당시 런던의 **흐림 · 12°C**를 표시한 위젯입니다. 위젯을 클릭하면 예보가 열리고, 다음 실행부터는 마지막으로 선택한 도시가 표시됩니다.

   <img src="docs/images/london-taskbar.png" width="160" alt="구름 아이콘, 12°C, 웃는 대기질 아이콘이 표시된 런던 작업 표시줄 위젯">

v0.3.12부터 설정에서 **업데이트 확인**을 누른 뒤 새 버전이 있으면 **설치 후 앱 재시작**을 선택하세요. 앱이 GitHub에 게시된 파일 크기와 SHA-256을 확인한 후 설치 프로그램을 실행합니다. 이전 버전에서는 위 설치 방법으로 한 번 업데이트하세요.

## 도시 검색과 해외 예보

설정의 **국내**에서 기상청 행정구역을 읍·면·동까지 오프라인으로 검색한다. 예를 들어 `서울 서초구 방배동`을 입력하고 방배3동을 선택한다. [자료와 매핑 기준](docs/korea.md) **해외**에서는 도시 이름과 국가를 확인해 선택한다. 도쿄는 도쿄, Tokyo, 東京로 검색할 수 있다. 해외 검색은 Open-Meteo의 GeoNames 자료를 사용한다. 해외 날씨와 대기질은 개인 키 없이 Open-Meteo에서 조회한다. Open-Meteo의 PM10·PM2.5는 CAMS 모델 추정치이며 얼굴 등급은 한국의 농도 구간을 적용한다. [도시 검색](https://open-meteo.com/en/docs/geocoding-api) · [날씨](https://open-meteo.com/en/docs) · [대기질](https://open-meteo.com/en/docs/air-quality-api)

## 국내 데이터 제공자 선택

국내 지역도 개인 키 없이 Open-Meteo 날씨와 CAMS 대기질 모델 추정치를 볼 수 있다. 국내 검색은 항상 내장한 기상청 행정구역 자료를 사용한다. 설정에서 개인 키를 저장하면 국내만 기상청·에어코리아로 전환된다. 저장된 키 삭제를 누르고 확인하면 기본 제공자로 돌아간다. 키가 저장된 상태에서 연결 오류가 발생하면 해당 서비스의 오류를 표시한다.

에어코리아 관측값을 사용하려면 [한국환경공단 에어코리아 대기오염정보](https://www.data.go.kr/data/15073861/openapi.do) 활용 승인이 필요하다. 동일한 공공데이터포털 키로 행정구역 대표 좌표에서 35km 이내의 가장 가까운 대상 측정소에서 PM10·PM2.5 농도와 1시간 등급을 조회한다. 측정 시각은 한국 표준시이며, 날씨와 대기질은 모두 30분마다 자동 갱신한다.

공공데이터포털에서 [단기예보 조회서비스](https://www.data.go.kr/data/15084084/openapi.do)와 [중기예보 조회서비스](https://www.data.go.kr/data/15059468/openapi.do)의 활용 승인을 받은 서비스 키를 사용한다. HTTP 403이 표시되면 해당 서비스의 승인과 키 적용 상태를 확인한다. 키가 없는 첫 실행에서도 위젯과 팝업을 사용할 수 있다.

설정에서 한국어·English·日本語를 선택하면 팝업과 위젯 툴팁에 즉시 적용된다. 기본 언어는 시스템의 선호 언어에서 선택하며 지원 언어가 없으면 영어를 사용한다. 해외 도시의 시각은 해당 도시의 시간대로 표시한다.

설정의 개인 API 키 입력란에 원본(Decoding) 키를 입력한다. ‘연결 확인’은 현재 입력값을 검사하고, 입력란이 비어 있으면 저장된 키를 검사한다. ‘키 저장’은 현재 Windows 사용자 설정에 저장한다. 세 서비스는 각각 활용 신청해야 한다. 저장된 키는 화면에 다시 표시하지 않는다.

개발 설정은 `config/weather.local.json`, 설치본의 설정은 `%APPDATA%\local.weathermonitor.desktop\weather.local.json`이다. 기존 설정과 호환되며, 키 파일은 설치 패키지에서 제외한다.

## 개발 및 검증

Windows 11 x64, MSVC C++ Build Tools, Windows SDK, WebView2, Rust MSVC 도구 체인과 Node.js 24 환경을 사용한다. 작업 표시줄 통합은 [Deskband11Lib Tauri 플러그인](https://github.com/airtaxi/Deskband11Lib)을 사용한다.

```powershell
npm ci
npm run native
npm run tauri -- dev
```

```powershell
npm test
cargo test --manifest-path src-tauri/Cargo.toml
node tests/motion.browser.mjs
npm run tauri -- build --bundles nsis
```

실제 키로 실황·단기·중기 API를 함께 검사하려면 `cargo test --manifest-path src-tauri/Cargo.toml live_bangbae -- --ignored --nocapture`를 실행한다. 일부 서비스가 거부되면 이 검증은 실패하고 해당 서비스를 표시한다. 빌드된 설치 파일은 `src-tauri/target/release/bundle/nsis/`에 생성된다.

## 표시 기준

기온 옆 얼굴은 PM10과 PM2.5의 유효한 1시간 등급 중 더 나쁜 값을 표시한다. 좋음은 파란 웃는 얼굴, 보통은 초록 무표정, 나쁨은 주황 마스크, 매우 나쁨은 빨간 방독면이다. 툴팁에서 각각의 등급과 측정 시각을 확인할 수 있다. 조회에 실패하거나 두 농도가 모두 누락되면 같은 지역에서 마지막으로 정상 수신한 지 1시간 미만인 값을 표시한다. 팝업과 툴팁에는 이전 자료임을 안내한다. 이전 값이 없거나 수신 후 1시간 이상 지났으면 회색 물음표를 표시한다.

팝업에서 시간별 예보와 주간 날씨를 탭으로 전환한다. 처음에는 시간별 예보가 열리고, 이후에는 마지막으로 선택한 탭을 유지한다.

- 방배3동의 예보 격자는 (60, 125)이며 중기 날씨는 수도권, 중기 기온은 서울 예보를 사용한다. 국내 예보 시간은 한국 표준시 기준이다.
- 단기예보의 오전·오후 강수 확률은 해당 구간에 수신한 시간별 값의 최댓값이다. 중기예보에서는 기상청이 제공한 구간별 확률을 표시한다. 누락된 값은 대시로 표시한다.
- 현재 기온·습도·풍속은 실황을 우선한다. 체감 기온은 저온·유풍 조건에서 풍속 냉각 지수로 추정한다.
- 작업 표시줄의 빗방울·햇빛·눈송이·구름 움직임은 시스템의 동작 줄이기 설정을 따른다. 팝업은 Esc 또는 바깥 클릭으로 닫는다.

## 저작권 및 출처

© 2026 [FlowerBoy](https://www.xinu.pe.kr) · [MIT License](LICENSE). 국내 데이터는 기상청과 한국환경공단 에어코리아에서, 해외 데이터는 Open-Meteo에서 제공합니다. Windows 작업 표시줄 연동에는 [Deskband11Lib](https://github.com/airtaxi/Deskband11Lib)을 사용합니다.
