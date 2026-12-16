use serde::Serialize;
use serde_json::Value;

// Every selectable neighborhood is currently in Seocho-gu. Use its urban background station.
const STATION: &str = "서초구";
#[derive(Serialize, Debug)]
pub struct Pollutant {
    value: Option<u32>,
    status: String,
}
#[derive(Serialize, Debug)]
pub struct Observation {
    station: &'static str,
    time: String,
    pm10: Pollutant,
    pm25: Pollutant,
}
fn pollutant(row: &Value, prefix: &str) -> Pollutant {
    let field = |suffix: &str| &row[format!("{prefix}{suffix}")];
    if let Some(flag) = field("Flag")
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty() && *v != "-")
    {
        return Pollutant {
            value: None,
            status: flag.into(),
        };
    }
    let number = |v: &Value| {
        v.as_str()
            .and_then(|s| s.trim().parse::<u32>().ok())
            .or_else(|| v.as_u64().and_then(|n| u32::try_from(n).ok()))
    };
    let value = number(field("Value"));
    let status = if value.is_none() {
        "측정값 없음"
    } else {
        match number(field("Grade1h")) {
            Some(1) => "좋음",
            Some(2) => "보통",
            Some(3) => "나쁨",
            Some(4) => "매우 나쁨",
            _ => "등급 미제공",
        }
    };
    Pollutant {
        value,
        status: status.into(),
    }
}
pub fn fetch(key: &str) -> Result<Observation, String> {
    let station: String = STATION.bytes().map(|b| format!("%{b:02X}")).collect();
    let response = crate::weather::portal_json(
        "B552584/ArpltnInforInqireSvc/getMsrstnAcctoRltmMesureDnsty",
        &format!(
            "returnType=json&stationName={station}&dataTerm=DAILY&pageNo=1&numOfRows=1&ver=1.3"
        ),
        key,
    )
    .map_err(|e| {
        if e.0 == "HTTP 403" {
            "접근 거부 (403) · 에어코리아 대기오염정보 활용 승인을 확인하세요.".into()
        } else {
            e.0
        }
    })?;
    if response
        .pointer("/response/header/resultCode")
        .and_then(Value::as_str)
        != Some("00")
    {
        return Err("대기질 조회 실패 · 에어코리아 서비스 승인 상태를 확인하세요.".into());
    }
    let row = response
        .pointer("/response/body/items/0")
        .ok_or("측정소 자료가 없습니다.")?;
    Ok(Observation {
        station: STATION,
        time: row["dataTime"]
            .as_str()
            .filter(|s| !s.is_empty())
            .ok_or("측정 시각이 없습니다.")?
            .into(),
        pm10: pollutant(row, "pm10"),
        pm25: pollutant(row, "pm25"),
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preserves_zero_and_uses_hourly_grade() {
        let p = pollutant(
            &serde_json::json!({"pm10Value":"0","pm10Grade":"3","pm10Grade1h":"1"}),
            "pm10",
        );
        assert_eq!(p.value, Some(0));
        assert_eq!(p.status, "좋음")
    }
    #[test]
    fn invalid_measurements_are_unavailable() {
        let p = pollutant(
            &serde_json::json!({"pm25Value":13,"pm25Flag":"장비점검"}),
            "pm25",
        );
        assert_eq!(p.value, None);
        assert_eq!(p.status, "장비점검");
        assert_eq!(
            pollutant(&serde_json::json!({"pm25Value":"-"}), "pm25").value,
            None
        )
    }
}
