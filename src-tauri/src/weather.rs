use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    io::Write,
    os::windows::process::CommandExt,
    process::{Command, Stdio},
};
use time::{macros::format_description, Duration, OffsetDateTime};
const SHORT: &str = "VilageFcstInfoService_2.0";
const MID: &str = "MidFcstInfoService";
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Forecast {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub global: Option<Value>,
    pub observed: Vec<Value>,
    pub hourly: Vec<Value>,
    pub land: Value,
    pub temperature: Value,
    pub mid_date: String,
    pub basis: String,
    pub updated: i64,
    pub warning: String,
}
#[derive(Debug)]
pub struct Failure(pub String, pub u64);
fn error(msg: &str) -> Failure {
    Failure(msg.into(), 0)
}
pub fn date(t: OffsetDateTime) -> String {
    t.format(format_description!("[year][month][day]")).unwrap()
}
pub(crate) fn encode(key: &str) -> String {
    key.bytes()
        .map(|b| {
            if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
                (b as char).to_string()
            } else {
                format!("%{b:02X}")
            }
        })
        .collect()
}
pub(crate) fn portal_json(path: &str, query: &str, key: &str) -> Result<Value, Failure> {
    // Keep credentials out of the process command line, diagnostics, and redirect URLs.
    let url = format!(
        "https://apis.data.go.kr/{path}?serviceKey={}&{query}",
        encode(key)
    );
    get_json(&url)
}
pub(crate) fn get_json(url: &str) -> Result<Value, Failure> {
    let curl =
        std::path::PathBuf::from(std::env::var_os("SystemRoot").unwrap_or("C:\\Windows".into()))
            .join("System32/curl.exe");
    let mut child = Command::new(curl)
        .args([
            "--disable",
            "--silent",
            "--max-time",
            "18",
            "--max-filesize",
            "8388608",
            "--write-out",
            "\\n%{http_code}:%header{retry-after}",
            "--config",
            "-",
        ])
        .creation_flags(0x08000000)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| error("Windows HTTPS 클라이언트를 시작할 수 없습니다."))?;
    writeln!(child.stdin.take().unwrap(), "url = \"{url}\"")
        .map_err(|_| error("요청 전송 실패"))?;
    let output = child
        .wait_with_output()
        .map_err(|_| error("공공데이터포털 연결 실패"))?;
    if !output.status.success() {
        return Err(error("네트워크 연결을 확인해 주세요."));
    }
    let body = String::from_utf8(output.stdout).map_err(|_| error("잘못된 응답"))?;
    let (json, status) = body
        .rsplit_once('\n')
        .ok_or_else(|| error("응답 형식 오류"))?;
    let (code, retry) = status.split_once(':').unwrap_or((status, ""));
    if code != "200" {
        return Err(Failure(
            format!("HTTP {code}"),
            retry.trim().parse().unwrap_or(0),
        ));
    }
    serde_json::from_str(json)
        .map_err(|_| error("응답 형식 오류 · 서비스 키와 활용 승인 상태를 확인하세요."))
}
fn items(service: &str, route: &str, query: &str, key: &str) -> Result<Vec<Value>, Failure> {
    let parsed = portal_json(
        &format!("1360000/{service}/{route}"),
        &format!("dataType=JSON&pageNo=1&{query}"),
        key,
    )?;
    let code = parsed
        .pointer("/response/header/resultCode")
        .and_then(Value::as_str);
    if code == Some("03") {
        return Err(error("발표 자료가 없습니다."));
    }
    if code != Some("00") {
        return Err(error(
            "기상청이 데이터를 제공하지 않았습니다. 키와 서비스 승인 상태를 확인해 주세요.",
        ));
    }
    parsed
        .pointer("/response/body/items/item")
        .and_then(Value::as_array)
        .filter(|v| !v.is_empty())
        .cloned()
        .ok_or_else(|| error("발표 자료가 없습니다."))
}
pub fn issue_times(now: OffsetDateTime) -> (OffsetDateTime, OffsetDateTime, OffsetDateTime) {
    let obs = now - Duration::minutes(45);
    // Use a cycle whose first forecast hour is no later than the current hour.
    let available = now - Duration::minutes(60);
    let short = available - Duration::hours(((available.hour() as i64 + 1) % 3) as i64);
    let mid = if now.hour() < 18 {
        now - Duration::days(1)
    } else {
        now
    };
    (obs, short, mid)
}
pub trait Provider {
    fn fetch(&self, key: &str, grid: [u8; 2]) -> Result<Forecast, Failure>;
}
// A 23:00 issue from the previous KST date covers the whole local day.
// Insert older rows first: the UI indexes by date/time/category, latest row wins.
fn supplement_today(latest: &mut Vec<Value>, earlier: Vec<Value>, today: &str) {
    let mut merged: Vec<_> = earlier
        .into_iter()
        .filter(|row| {
            row["fcstDate"] == today
                && matches!(
                    row["category"].as_str(),
                    Some("SKY" | "PTY" | "POP" | "TMN" | "TMX")
                )
        })
        .collect();
    merged.append(latest);
    *latest = merged;
}
pub struct Kma(pub &'static crate::city::Area);
pub fn check_weather(key: &str) -> [Option<String>; 2] {
    let now = OffsetDateTime::now_utc().to_offset(time::UtcOffset::from_hms(9, 0, 0).unwrap());
    let (_, short, mid) = issue_times(now);
    let near = items(
        SHORT,
        "getVilageFcst",
        &format!(
            "base_date={}&base_time={:02}00&nx=60&ny=125&numOfRows=1",
            date(short),
            short.hour()
        ),
        key,
    );
    let medium = |route, region| {
        items(
            MID,
            route,
            &format!("tmFc={}1800&regId={region}&numOfRows=1", date(mid)),
            key,
        )
    };
    let extended =
        medium("getMidLandFcst", "11B00000").and_then(|_| medium("getMidTa", "11B10101"));
    [near.err().map(|e| e.0), extended.err().map(|e| e.0)]
}
impl Provider for Kma {
    fn fetch(&self, key: &str, grid: [u8; 2]) -> Result<Forecast, Failure> {
        let now = OffsetDateTime::now_utc().to_offset(time::UtcOffset::from_hms(9, 0, 0).unwrap());
        let (obs, short, mid) = issue_times(now);
        let grid_query = |t| {
            format!(
                "base_date={}&base_time={:02}00&nx={}&ny={}&numOfRows=1500",
                date(t),
                OffsetDateTime::hour(t),
                grid[0],
                grid[1]
            )
        };
        let mut hourly = items(SHORT, "getVilageFcst", &grid_query(short), key)?;
        let previous = (now - Duration::days(1)).replace_hour(23).unwrap();
        let mut history_error = None;
        if date(short) == date(now) {
            match items(SHORT, "getVilageFcst", &grid_query(previous), key) {
                Ok(earlier) => supplement_today(&mut hourly, earlier, &date(now)),
                Err(e) => history_error = Some(e),
            }
        }
        let observed = items(SHORT, "getUltraSrtNcst", &grid_query(obs), key);
        let medium = |route, region| {
            items(
                MID,
                route,
                &format!("tmFc={}1800&regId={region}&numOfRows=1", date(mid)),
                key,
            )
            .map(|mut v| v.remove(0))
        };
        let land = if self.0.land.is_empty() {
            Ok(Value::Null)
        } else {
            medium("getMidLandFcst", self.0.land)
        };
        let temperature = medium("getMidTa", self.0.temperature);
        let warning = if [&land, &temperature]
            .iter()
            .all(|v| v.as_ref().err().is_some_and(|e| e.0 == "HTTP 403"))
            && observed.is_ok()
            && history_error.is_none()
        {
            "중기예보 접근 거부 (403) · 공공데이터포털에서 중기예보 활용 승인을 확인하세요."
                .to_owned()
        } else {
            [
                ("실황", observed.as_ref().err()),
                ("오늘 이전 발표 예보", history_error.as_ref()),
                ("중기 날씨", land.as_ref().err()),
                ("중기 기온", temperature.as_ref().err()),
            ]
            .iter()
            .filter_map(|(name, e)| e.map(|failure| format!("{name} ({})", failure.0)))
            .collect::<Vec<_>>()
            .join(" · ")
        };
        Ok(Forecast {
            global: None,
            observed: observed.unwrap_or_default(),
            hourly,
            land: land.unwrap_or_default(),
            temperature: temperature.unwrap_or_default(),
            mid_date: date(mid),
            basis: format!(
                "{} {:02}:00 KST · {}",
                date(short),
                short.hour(),
                self.0.point
            ),
            updated: now.unix_timestamp(),
            warning,
        })
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn history_is_today_only_and_latest_overrides_shared_slots() {
        let row = |day, cat, v| serde_json::json!({"fcstDate":day,"fcstTime":"1500","category":cat,"fcstValue":v});
        let mut latest = vec![row("20261216", "POP", "0")];
        supplement_today(
            &mut latest,
            vec![
                row("20261216", "TMN", "-3"),
                row("20261216", "TMX", "7"),
                row("20261216", "POP", "60"),
                row("20261217", "TMN", "-5"),
            ],
            "20261216",
        );
        assert_eq!(latest.len(), 4);
        assert_eq!(latest[0]["fcstValue"], "-3");
        assert_eq!(latest[1]["fcstValue"], "7");
        assert_eq!(latest.last().unwrap()["fcstValue"], "0");
    }
    #[test]
    #[ignore = "requires an authorized KMA service key and network"]
    fn live_bangbae() {
        let path =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../config/weather.local.json");
        let cfg: Value = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        let area = crate::city::City::parse("방배3동").unwrap().area();
        let forecast = Kma(area)
            .fetch(cfg["serviceKey"].as_str().unwrap().trim(), area.grid)
            .unwrap();
        println!(
            "KST base {} · hourly records {} · mid issue {} · partial failures [{}]",
            forecast.basis,
            forecast.hourly.len(),
            forecast.mid_date,
            forecast.warning
        );
        for row in &forecast.observed {
            println!("{} {}", row["category"], row["obsrValue"]);
        }
        println!(
            "mid day 5 AM {:?}, min {:?}, max {:?}",
            forecast.land["wf5Am"], forecast.temperature["taMin5"], forecast.temperature["taMax5"]
        );
        assert!(!forecast.hourly.is_empty() && forecast.warning.is_empty());
    }
    #[test]
    fn evening_uses_new_mid_forecast_immediately() {
        let t = time::macros::datetime!(2026-12-17 18:00 +09:00);
        assert_eq!(date(issue_times(t - Duration::seconds(1)).2), "20261216");
        assert_eq!(date(issue_times(t).2), "20261217");
    }
    #[test]
    fn issuance_before_midnight_and_publication() {
        let t = time::macros::datetime!(2026-12-16 00:12 +09:00);
        let (o, s, m) = issue_times(t);
        assert_eq!((o.hour(), s.hour(), m.day()), (23, 23, 15));
        assert_eq!(date(s), "20261215");
    }
    #[test]
    fn raw_service_key_encoded_once() {
        assert_eq!(encode("a+b=/"), "a%2Bb%3D%2F");
    }
}
