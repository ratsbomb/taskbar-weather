# Weather Monitor

[English](README.md) · [한국어](README.ko.md) · 日本語

Windows 11 のタスクバーに、選んだ都市の天気と気温を表示します。アイコンを囲むリングは現在の時間帯の降水確率を示します。ウィジェットをクリックすると、24 時間予報、週間予報、大気質を確認できます。

<p><img src="docs/images/tokyo-taskbar.png" width="140" alt="東京の気温7°Cを表示するWindowsタスクバーウィジェット"><br><img src="docs/images/tokyo-forecast.png" width="430" alt="東京の天気、大気質、時間別予報"></p>

## インストールと都市の選択

1. [GitHub Releases](https://github.com/ratsbomb/taskbar-weather/releases/latest) を開き、**Assets** からファイル名が `_x64-setup.exe` で終わる Windows 11 x64 用インストーラーをダウンロードして実行します。
2. 初回起動時に「都市を選択」画面が自動で開きます。表示言語を選び、都市名を入力します。以下の英語表示の例では、`London` を検索し、**London · United Kingdom · England** を選びます。

   <img src="docs/images/first-launch.png" width="320" alt="表示言語のボタンと空の都市検索欄が並ぶ初回起動画面">

3. 都市を選ぶと、タスクバーに天気アイコンと気温が表示されます。以下は撮影時のロンドンの天気（曇り、**12°C**）です。ウィジェットをクリックすると予報が開きます。次回の起動時も同じ都市が表示されます。

   <img src="docs/images/london-taskbar.png" width="160" alt="雲のアイコン、12°C、笑顔の大気質アイコンを表示したロンドンのウィジェット">

「設定」では、都市や表示言語の変更、Windows サインイン時の自動起動を設定できます。表示言語は日本語、英語、韓国語に対応しています。初回はシステムの優先言語に従い、対応する言語がない場合は英語で表示します。

v0.3.12 以降では、設定で **更新を確認** を押し、新しいバージョンがあれば **インストールしてアプリを再起動** を選びます。アプリはファイルサイズと SHA-256 が GitHub の公開情報と一致することを確認してからインストーラーを実行します。以前のバージョンでは、初回のみ上記の手順で更新してください。

## 天気予報と大気質

「韓国国内」では韓国気象庁の行政区域を韓国語でオフライン検索できます。「海外」では Open-Meteo 経由で GeoNames のデータを使います。日本を含む韓国以外の都市では、個人用 API キーなしで天気と大気質を確認できます。予報時刻は選んだ都市の現地時間です。PM10 と PM2.5 の濃度は CAMS モデルによる推定値で、濃度に応じた等級には韓国の基準を使います。[都市検索](https://open-meteo.com/en/docs/geocoding-api) · [天気予報](https://open-meteo.com/en/docs) · [大気質](https://open-meteo.com/en/docs/air-quality-api)

### 韓国の都市で使う場合

韓国でもキーなしで Open-Meteo の天気と CAMS の大気質推定値を利用できます。韓国の地域検索は常にオフラインです。個人用キーを保存すると韓国の地域だけ韓国気象庁（KMA）の予報と AirKorea の観測値に切り替わります。設定で保存済みのキーを削除すると Open-Meteo に戻ります。韓国気象庁と AirKorea を利用する場合は、韓国の公共データポータルで次の 3 サービスの利用を申請してください。[短期予報](https://www.data.go.kr/data/15084084/openapi.do) · [中期予報](https://www.data.go.kr/data/15059468/openapi.do) · [AirKorea の大気汚染情報](https://www.data.go.kr/data/15073861/openapi.do)

「設定」の「個人用 API キー」にデコード済みのサービスキーを入力します。「接続を確認」を押すと、入力したキーで各サービスへの接続を確認できます。入力欄が空の場合は保存済みのキーを使います。「キーを保存」を押すと、現在の Windows ユーザーの設定に保存されます。HTTP 403 が表示された場合は、該当サービスの利用が承認され、キーが有効になっているかを確認してください。

キーの保存先は、インストール版では `%APPDATA%\local.weathermonitor.desktop\weather.local.json`、開発版では `config/weather.local.json` です。個人用キーはインストーラーの対象外です。

## ウィジェットの見方

- 気温の隣にある顔は、PM10 と PM2.5 で取得できた直近 1 時間の等級のうち、悪い方を示します。青は「良好」、緑は「普通」、オレンジは「悪い」、赤は「非常に悪い」です。取得に失敗した場合や両方の濃度が欠けている場合は、同じ地域で受信してから1時間未満の前回の値を表示し、ポップアップとツールチップにその旨を示します。該当するデータがない場合は灰色の疑問符が表示されます。ウィジェットにポインターを合わせると、それぞれの等級と観測時刻を確認できます。
- 韓国では、行政区域の代表地点から35 km以内で最も近い対象観測所から AirKorea の値を取得します。天気と大気質はどちらも 30 分間隔で自動更新し、時刻は韓国標準時で表示します。
- 予報を開くと、前回見ていた「時間別予報」または「週間予報」のタブが表示されます。Esc キーを押すか、ポップアップの外をクリックすると閉じます。タスクバーのアニメーションは、システムで動きを減らす設定に従います。
- 韓国気象庁のデータでは、現在の気温・湿度・風速に観測値を優先し、気温が低く風があるときは風冷指数から体感温度を推定します。午前・午後の降水確率には、短期予報では各時間帯の時間別降水確率の最大値、中期予報では気象庁が発表する時間帯別の値を使います。欠測値は「—」で表示します。

## 開発

Windows 11 x64、MSVC C++ Build Tools、Windows SDK、WebView2、Rust の MSVC ツールチェーン、Node.js 24 を使用します。タスクバーとの連携には [Deskband11Lib の Tauri プラグイン](https://github.com/airtaxi/Deskband11Lib) を使っています。

依存関係を準備して開発版を起動します。

```powershell
npm ci
npm run native
npm run tauri -- dev
```

テストを実行し、インストーラーをビルドします。

```powershell
npm test
cargo test --manifest-path src-tauri/Cargo.toml
node tests/motion.browser.mjs
npm run tauri -- build --bundles nsis
```

承認済みのキーを使って韓国気象庁の観測値と予報を実際に取得するには、`cargo test --manifest-path src-tauri/Cargo.toml live_bangbae -- --ignored --nocapture` を実行します。NSIS インストーラーの出力先は `src-tauri/target/release/bundle/nsis/` です。

© 2026 [FlowerBoy](https://www.xinu.pe.kr) · [MIT License](LICENSE).
