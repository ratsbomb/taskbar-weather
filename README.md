# Weather Monitor

Windows 11 작업 표시줄에서 방배3동의 현재 날씨와 기온을 확인하고 아이콘을 눌러 24시간·7일 예보를 연다. 원형 링은 현재 시간대의 강수 확률이다. 설정에서 서초구 내 지원 지역을 변경하거나 로그인 시 실행을 켤 수 있다.

## 기상청 연결

팝업의 대기질은 [한국환경공단 에어코리아 대기오염정보](https://www.data.go.kr/data/15073861/openapi.do) 활용 승인이 필요하다. 동일한 공공데이터포털 키로 서초구 도시대기 측정소의 PM10·PM2.5 농도와 1시간 등급을 조회한다. 측정 시각은 한국 표준시이며, 날씨와 독립적으로 15분마다 갱신한다.

공공데이터포털에서 [단기예보 조회서비스](https://www.data.go.kr/data/15084084/openapi.do)와 [중기예보 조회서비스](https://www.data.go.kr/data/15059468/openapi.do)의 활용 승인을 받은 서비스 키를 사용한다. HTTP 403이 표시되면 해당 서비스의 승인과 키 적용 상태를 확인한다. 키가 없는 첫 실행에서도 위젯과 팝업을 사용할 수 있다.

개발 실행은 `config/weather.local.json`, 설치본은 `%APPDATA%\local.weathermonitor.desktop\weather.local.json`을 읽는다. 최초 실행 시 빈 설정 파일이 생성된다. `serviceKey`에 원본(Decoding) 키를 입력하고 팝업에서 새로고침한다. 키는 Rust 백엔드에서만 읽으며 설치 파일에 포함되지 않는다.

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

기온 옆 얼굴은 PM10과 PM2.5의 유효한 1시간 등급 중 더 나쁜 값을 표시한다. 좋음은 파란 웃는 얼굴, 보통은 초록 무표정, 나쁨은 주황 마스크, 매우 나쁨은 빨간 방독면이다. 툴팁에서 각각의 등급과 측정 시각을 확인할 수 있다. 조회 실패 또는 사용 가능한 등급이 없으면 회색 물음표를 표시한다.

팝업에서 시간별 예보와 주간 날씨를 탭으로 전환한다. 처음에는 시간별 예보가 열리고, 이후에는 마지막으로 선택한 탭을 유지한다.

- 기본 격자는 방배3동 (60, 125)이며 중기 날씨는 수도권, 중기 기온은 서울 예보를 사용한다. 시간은 한국 표준시 기준이다.
- 단기예보의 오전·오후 강수 확률은 해당 구간에 수신한 시간별 값의 최댓값이다. 중기예보에서는 기상청이 제공한 구간별 확률을 표시한다. 누락된 값은 대시로 표시한다.
- 현재 기온·습도·풍속은 실황을 우선한다. 체감 기온은 저온·유풍 조건에서 풍속 냉각 지수로 추정한다.
- 작업 표시줄의 빗방울·햇빛·눈송이·구름 움직임은 시스템의 동작 줄이기 설정을 따른다. 팝업은 Esc 또는 바깥 클릭으로 닫는다.
