import {ref,watch} from 'vue'
export type Locale='ko'|'en'|'ja'
export const languageKey='weather-language'
export const languages={ko:'한국어',en:'English',ja:'日本語'} as const
function supported(value:string|null):value is Locale{return value==='ko'||value==='en'||value==='ja'}
export function preferredLanguage():Locale{
  const saved=localStorage.getItem(languageKey)
  if(supported(saved))return saved
  for(const candidate of navigator.languages){const base=candidate.split('-')[0];if(supported(base))return base}
  return 'en'
}
export const locale=ref<Locale>(preferredLanguage())
watch(locale,value=>{document.documentElement.lang=value},{immediate:true})
export function setLanguage(value:Locale){locale.value=value;localStorage.setItem(languageKey,value)}
const dictionary:Record<string,[string,string]>={
  "보기 방식":["Layout","表示形式"],
  "세로":["Vertical","縦"],
  "가로":["Horizontal","横"],
  "대기질 얼굴 안내":["Air quality faces","空気質の顔アイコン"],
  "작업 표시줄에는 PM10과 PM2.5 중 더 나쁜 등급이 표시됩니다.":["The taskbar shows the worse of the PM10 and PM2.5 grades.","タスクバーには PM10 と PM2.5 のうち悪い方の等級が表示されます。"],
  "웃는 얼굴":["Smiling face","笑顔"],
  "무표정한 얼굴":["Neutral face","無表情"],
  "마스크를 쓴 얼굴":["Face with a mask","マスクを着けた顔"],
  "방독면을 쓴 얼굴":["Face with a gas mask","防毒マスクを着けた顔"],
  "물음표 · 현재 등급을 확인할 수 없음":["Question mark · current grade unavailable","疑問符 · 現在の等級は不明"],
  "업데이트 확인":["Check for updates","更新を確認"],
  "업데이트 확인 중…":["Checking for updates…","更新を確認中…"],
  "업데이트":["Updates","アップデート"],
  "설치 후 앱 재시작":["Install and restart app","インストールしてアプリを再起動"],
  "설치 파일 다운로드 및 검증 중…":["Downloading and verifying installer…","インストーラーをダウンロードして検証中…"],
  "업데이트에 실패했습니다. 다시 확인하거나 릴리스 페이지에서 설치하세요.":["Update failed. Check again or install from the release page.","更新に失敗しました。再確認するか、リリースページからインストールしてください。"],
  "최신 공개 버전":["Latest release","最新の公開版"],
  "새 버전이 있습니다.":["An update is available.","新しいバージョンがあります。"],
  "사용 가능한 업데이트가 없습니다.":["No update available.","利用可能な更新はありません。"],
  "릴리스 페이지 열기":["Open release page","リリースページを開く"],
  "업데이트를 확인할 수 없습니다. 잠시 후 다시 시도하세요.":["Could not check for updates. Try again later.","更新を確認できませんでした。しばらくしてからもう一度お試しください。"],
  "날씨로 돌아가기":["Back to weather","天気に戻る"],
  "도시 선택":["Choose your city","都市を選択"],
  "즐겨찾기":["Favorites","お気に入り"],
  "즐겨찾기 추가":["Add to favorites","お気に入りに追加"],
  "즐겨찾기 해제":["Remove from favorites","お気に入りから削除"],
  "도시 또는 동 이름":["City or neighborhood","都市名・町名"],
  "검색 중…":["Searching…","検索中…"],
  "국내":["South Korea","韓国国内"],
  "해외":["International","海外"],
  "더 보기":["Show more","もっと見る"],
  "기상청 행정구역 · 오프라인 검색":["KMA districts · Offline search","韓国気象庁の行政区域 · オフライン検索"],
  "가까운 측정소가 없습니다.":["No nearby monitoring station.","近くに測定局がありません。"],
  "도시 검색 연결 실패":["City search could not connect","都市検索に接続できません"],
  "중기예보 기준 도시":["Regional forecast city","中期予報の基準都市"],
  "뇌우":["Thunderstorm","雷雨"],
  "안개":["Fog","霧"],
  "모델 추정치 (한국 등급 기준)":["Model estimate (Korean grading scale)","モデル推定値（韓国の等級基準）"],
  "언어":["Language","言語"],
  "설정":["Settings","設定"],
  "닫기":["Close","閉じる"],
  "서울특별시 · 서초구":["Seoul · Seocho-gu","ソウル特別市 · 瑞草区"],
  "서초구":["Seocho-gu","瑞草区"],
  "지역 검색":["Search cities and neighborhoods","地域を検索"],
  "동 이름 입력":["Neighborhood name","町名を入力"],
  "일치하는 지역이 없습니다.":["No matching cities or neighborhoods.","一致する地域がありません。"],
  "Windows 로그인 시 시작":["Start at Windows sign-in","Windows ログイン時に起動"],
  "개인 API 키":["Personal API key","個人用 API キー"],
  "선택 사항":["Optional","任意"],
  "국내 날씨와 대기질은 기본으로 Open-Meteo를 사용합니다. 키를 저장하면 기상청과 에어코리아로 전환됩니다.":["South Korea uses Open-Meteo by default. Save a key to use KMA forecasts and AirKorea observations.","韓国の天気と大気質には標準で Open-Meteo を使います。キーを保存すると韓国気象庁と AirKorea に切り替わります。"],
  "저장된 키 삭제":["Remove saved key","保存済みのキーを削除"],
  "키 삭제 후 Open-Meteo 사용":["Delete key and use Open-Meteo","キーを削除して Open-Meteo を使用"],
  "취소":["Cancel","キャンセル"],
  "공공데이터포털에서 발급한 원본(Decoding) 키를 입력하세요.":["Enter your decoded key from Korea’s Public Data Portal.","韓国の公共データポータルで発行されたデコード済みのキーを入力してください。"],
  "저장된 키 있음":["A key is saved on this PC.","この PC にキーが保存されています。"],
  "키를 입력하세요":["Enter your key","キーを入力"],
  "키 저장":["Save key","キーを保存"],
  "저장 완료":["Key saved","保存しました"],
  "연결 확인":["Test connection","接続を確認"],
  "확인 중…":["Testing…","確認中…"],
  "연결됨":["Connected","接続成功"],
  "서비스 신청":["Apply for API access","サービス利用申請"],
  "기상청 단기예보":["KMA short-range forecast","韓国気象庁 短期予報"],
  "기상청 중기예보":["KMA medium-range forecast","韓国気象庁 中期予報"],
  "에어코리아 대기오염정보":["AirKorea air pollution data","エアコリア 大気汚染情報"],
  "올바른 키를 입력하세요.":["Enter a valid key.","有効なキーを入力してください。"],
  "키를 저장할 수 없습니다.":["Could not save the key.","キーを保存できません。"],
  "연결 확인 실패":["Connection test failed","接続確認に失敗しました"],
  "링크 열기 실패":["Could not open the link.","リンクを開けませんでした。"],
  "강수 확률":["Rain chance","降水確率"],
  "습도":["Humidity","湿度"],
  "바람":["Wind","風速"],
  "체감":["Feels like","体感温度"],
  "기온 정보 없음":["Temperature unavailable","気温データなし"],
  "저장된 예보 표시":["Showing saved forecast","保存済みの予報を表示中"],
  "예보 기간":["Forecast period","予報期間"],
  "시간별 예보":["Hourly","時間別予報"],
  "주간 날씨":["7-day forecast","週間予報"],
  "24시간 예보":["24-hour forecast","24時間予報"],
  "지금":["Now","現在"],
  "오늘":["Today","今日"],
  "날짜":["Date","日付"],
  "오전":["AM","午前"],
  "오후":["PM","午後"],
  "최저 · 최고":["Low · High","最低 · 最高"],
  "중기예보 권역 · 서울·인천·경기 / 기온 · 서울":["Regional outlook: Seoul, Incheon and Gyeonggi · Temperatures: Seoul","中期予報：ソウル・仁川・京畿道 ／ 気温：ソウル"],
  "기상청":["KMA","韓国気象庁"],
  "수신 대기":["Awaiting data","受信待ち"],
  "조회 중…":["Refreshing…","更新中…"],
  "새로고침":["Refresh","更新"],
  "대기질":["Air quality","大気質"],
  "측정소":["station","測定所"],
  "미세먼지 (PM10)":["Particulate matter (PM10)","浮遊粒子状物質 (PM10)"],
  "초미세먼지 (PM2.5)":["Fine particles (PM2.5)","微小粒子状物質 (PM2.5)"],
  "미세먼지":["Particles","粒子状物質"],
  "자료 없음":["No data","データなし"],
  "에어코리아":["AirKorea","エアコリア"],
  "마지막 수신 자료 표시":["Showing last received data","最後に受信したデータを表示中"],
  "좋음":["Good","良好"],
  "보통":["Moderate","普通"],
  "나쁨":["Poor","悪い"],
  "매우 나쁨":["Very poor","非常に悪い"],
  "미확인":["Unknown","不明"],
  "정보 없음":["Unavailable","情報なし"],
  "등급 미제공":["No grade","等級未提供"],
  "측정값 없음":["No reading","測定値なし"],
  "장비점검":["Maintenance","機器点検"],
  "점검및교정":["Inspection and calibration","点検・校正"],
  "자료이상":["Invalid reading","測定値異常"],
  "통신장애":["Communication error","通信障害"],
  "맑음":["Clear","晴れ"],
  "구름많음":["Mostly cloudy","曇りがち"],
  "흐림":["Overcast","曇り"],
  "비":["Rain","雨"],
  "눈":["Snow","雪"],
  "소나기":["Showers","にわか雨"],
  "비/눈":["Rain and snow","雨または雪"],
  "눈/비":["Snow and rain","雪または雨"],
  "빗방울":["Drizzle","小雨"],
  "눈날림":["Flurries","風花"],
  "빗방울/눈날림":["Drizzle and flurries","小雨または風花"],
  "설정 폴더 생성 실패":["Could not create the settings folder.","設定フォルダーを作成できません。"],
  "설정 파일 생성 실패":["Could not create the settings file.","設定ファイルを作成できません。"],
  "설정 파일에 serviceKey를 입력하세요.":["Enter your API key in Settings.","設定で API キーを入力してください。"],
  "설정 파일에 serviceKey를 입력한 뒤 새로고침하세요.":["Enter your API key in Settings, then refresh.","設定で API キーを入力して更新してください。"],
  "접근 거부 (403) · 에어코리아 대기오염정보 활용 승인을 확인하세요.":["Access denied (403). Check your AirKorea service approval.","アクセス拒否 (403)。エアコリアの利用承認を確認してください。"],
  "중기예보 접근 거부 (403) · 공공데이터포털에서 중기예보 활용 승인을 확인하세요.":["Access denied (403). Check your medium-range forecast approval.","アクセス拒否 (403)。中期予報の利用承認を確認してください。"],
  "대기질 조회 실패 · 에어코리아 서비스 승인 상태를 확인하세요.":["Air quality request failed. Check your AirKorea approval.","大気質を取得できません。エアコリアの利用承認を確認してください。"],
  "대기질 조회 작업 실패":["Could not retrieve air quality.","大気質の取得に失敗しました。"],
  "지원하지 않는 지역":["Unsupported region","未対応の地域"],
  "조회 작업 실패":["Request failed","取得に失敗しました"],
  "측정소 자료가 없습니다.":["No station data available.","測定所のデータがありません。"],
  "측정 시각이 없습니다.":["Measurement time unavailable.","測定時刻がありません。"],
  "Windows HTTPS 클라이언트를 시작할 수 없습니다.":["Could not start the Windows HTTPS client.","Windows HTTPS クライアントを起動できません。"],
  "요청 전송 실패":["Could not send request.","リクエストを送信できません。"],
  "공공데이터포털 연결 실패":["Could not connect to the Public Data Portal.","公共データポータルに接続できません。"],
  "네트워크 연결을 확인해 주세요.":["Check your network connection.","ネットワーク接続を確認してください。"],
  "잘못된 응답":["Invalid response","無効な応答"],
  "응답 형식 오류":["Unexpected response format","応答形式が正しくありません"],
  "응답 형식 오류 · 서비스 키와 활용 승인 상태를 확인하세요.":["Unexpected response. Check your key and service approval.","応答形式が正しくありません。キーと利用承認を確認してください。"],
  "기상청이 데이터를 제공하지 않았습니다. 키와 서비스 승인 상태를 확인해 주세요.":["KMA returned no data. Check your key and service approval.","気象庁からのデータがありません。キーと利用承認を確認してください。"],
  "발표 자료가 없습니다.":["No published data available.","発表資料がありません。"],
  "실황":["Current observations","実況"],
  "오늘 이전 발표 예보":["Earlier forecast for today","本日分の過去発表予報"],
  "중기 날씨":["Regional outlook","中期天気"],
  "중기 기온":["Medium-range temperatures","中期気温"],
  "방배3동":["Bangbae 3-dong","方背3洞"],
  "방배1동":["Bangbae 1-dong","方背1洞"],
  "방배2동":["Bangbae 2-dong","方背2洞"],
  "방배4동":["Bangbae 4-dong","方背4洞"],
  "반포4동":["Banpo 4-dong","盤浦4洞"],
  "서초2동":["Seocho 2-dong","瑞草2洞"],
}
export function t(key:string):string{
  if(locale.value==='ko')return key
  return dictionary[key]?.[locale.value==='en'?0:1] ?? key
}
export function conditionLabel(raw:string):string{
  if(locale.value==='ko'||dictionary[raw])return t(raw)
  const parts=raw.match(/^(구름많고|흐리고)\s*(.+)$/)
  if(parts)return t(parts[1]==='흐리고'?'흐림':'구름많음')+(locale.value==='en'?' · ':'・')+t(parts[2])
  return t('정보 없음')
}
export function messageLabel(raw:string):string{
  const errors:Record<string,string>={invalidKey:'올바른 키를 입력하세요.',missingKey:'설정 파일에 serviceKey를 입력하세요.',saveFailed:'키를 저장할 수 없습니다.',linkFailed:'링크 열기 실패',checkFailed:'연결 확인 실패'}
  if(locale.value==='ko' && (raw.includes('serviceKey')||raw==='missingKey'))return '설정에서 개인 API 키를 입력하고 저장하세요.'
  if(errors[raw])return t(errors[raw])
  if(locale.value==='ko'||dictionary[raw])return t(raw)
  // Compound provider warnings contain translated phrases inside parentheses.
  const phrases=Object.keys(dictionary).sort((a,b)=>b.length-a.length)
  let translated=raw
  for(const phrase of phrases)translated=translated.replaceAll(phrase,t(phrase))
  return translated
}
export function formatDay(date:string,options:Intl.DateTimeFormatOptions){
  const day=new Date(Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6,8)))
  return new Intl.DateTimeFormat(locale.value,{...options,timeZone:'UTC'}).format(day)
}
export function formatHour(hour:number){return locale.value==='ko'?hour+'시':locale.value==='ja'?hour+'時':String(hour).padStart(2,'0')+':00'}
export function updated(minutes:number){return locale.value==='ko'?minutes+'분 전 갱신':locale.value==='ja'?minutes+'分前に更新':'Updated '+minutes+' min ago'}
