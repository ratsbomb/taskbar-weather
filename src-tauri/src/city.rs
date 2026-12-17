use crate::weather::{encode, get_json, Failure, Forecast};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize, Clone)]
pub struct City {
    pub name: String,
    pub country_code: String,
    pub latitude: f64,
    pub longitude: f64,
    #[serde(default)]
    pub admin1: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
}

impl City {
    pub fn parse(region: &str) -> Result<Self, String> {
        if let Some(a) = legacy(region) {
            return Ok(Self {
                name: region.into(),
                country_code: "KR".into(),
                latitude: a.lat,
                longitude: a.lon,
                admin1: "서울특별시 서초구".into(),
                code: Some(a.code.into()),
            });
        }
        let city: Self = serde_json::from_str(region).map_err(|_| "지원하지 않는 지역")?;
        if !(-90.0..=90.0).contains(&city.latitude)
            || !(-180.0..=180.0).contains(&city.longitude)
            || city.country_code.len() != 2
            || !city.country_code.bytes().all(|c| c.is_ascii_uppercase())
        {
            return Err("지원하지 않는 지역".into());
        }
        Ok(city)
    }
    pub fn area(&self) -> &'static Area {
        if let Some(code) = &self.code {
            if let Some(a) = AREAS.iter().find(|a| a.code == code) {
                return a;
            }
        }
        // Previously saved Open-Meteo Korean cities have coordinates but no KMA ID.
        let scale = self.latitude.to_radians().cos();
        let distance =
            |a: &Area| (self.latitude - a.lat).powi(2) + ((self.longitude - a.lon) * scale).powi(2);
        AREAS
            .iter()
            .min_by(|a, b| distance(a).total_cmp(&distance(b)))
            .unwrap()
    }
}

pub struct Area {
    pub code: &'static str,
    pub grid: [u8; 2],
    lat: f64,
    lon: f64,
    pub land: &'static str,
    pub temperature: &'static str,
    pub point: &'static str,
    pub station: &'static str,
}

static AREAS: std::sync::LazyLock<Vec<Area>> = std::sync::LazyLock::new(|| {
    include_str!("../../src/korea.tsv")
        .lines()
        .map(|line| {
            let f: Vec<_> = line.split('\t').collect();
            Area {
                code: f[0],
                grid: [f[4].parse().unwrap(), f[5].parse().unwrap()],
                lat: f[6].parse().unwrap(),
                lon: f[7].parse().unwrap(),
                land: f[8],
                temperature: f[9],
                point: f[10],
                station: if f[11] == "-" { "" } else { f[11] },
            }
        })
        .collect()
});

pub fn legacy(name: &str) -> Option<&'static Area> {
    let code = match name {
        "방배1동" => "1165060000",
        "방배2동" => "1165061000",
        "방배3동" => "1165062000",
        "방배4동" => "1165062100",
        "반포4동" => "1165058100",
        "서초2동" => "1165052000",
        _ => return None,
    };
    AREAS.iter().find(|a| a.code == code)
}
#[tauri::command]
pub async fn search_cities(name: String, language: String) -> Result<Vec<City>, String> {
    let name = match name.trim() {
        "도쿄" | "東京" => "Tokyo",
        other => other,
    };
    if name.chars().count() < 2 || name.len() > 250 {
        return Ok(vec![]);
    }
    let lang = match language.as_str() {
        "ko" => "ko",
        "ja" => "ja",
        _ => "en",
    };
    let url = format!(
        "https://geocoding-api.open-meteo.com/v1/search?name={}&count=20&language={lang}",
        encode(name)
    );
    tauri::async_runtime::spawn_blocking(move || {
        let data = get_json(&url).map_err(|e| e.0)?;
        Ok(data["results"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|r| serde_json::from_value(r.clone()).ok())
            .filter(|city: &City| city.country_code != "KR")
            .collect())
    })
    .await
    .map_err(|_| "조회 작업 실패")?
}
pub fn global(city: &City) -> Result<Forecast, Failure> {
    let url=format!("https://api.open-meteo.com/v1/forecast?latitude={}&longitude={}&timezone=auto&timeformat=unixtime&forecast_days=8&wind_speed_unit=ms&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code,precipitation_probability&daily=temperature_2m_min,temperature_2m_max",city.latitude,city.longitude);
    let data = get_json(&url)?;
    let tz = data["timezone"]
        .as_str()
        .ok_or_else(|| Failure("Open-Meteo 응답 오류".into(), 0))?
        .to_owned();
    if !data["current"].is_object()
        || !data["hourly"]["time"].is_array()
        || !data["daily"]["time"].is_array()
    {
        return Err(Failure("Open-Meteo 응답 오류".into(), 0));
    }
    Ok(Forecast {
        global: Some(data),
        basis: tz,
        updated: time::OffsetDateTime::now_utc().unix_timestamp(),
        ..Forecast::default()
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn catalog_and_boundaries() {
        assert_eq!(AREAS.len(), 3837);
        assert!(AREAS.iter().all(|a| a.grid[0] > 0
            && a.grid[1] > 0
            && a.temperature.len() == 8
            && (a.land.len() == 8
                || a.temperature.starts_with("11A")
                || a.temperature.starts_with("11E"))));
        for (code, land, temp, station) in [
            ("1165062000", "11B00000", "11B10101", "동작구"),
            ("5176038000", "11D20000", "11D20201", "옥천동"),
            ("2635051000", "11H20000", "11H20201", "좌동"),
            ("5011025300", "11G00000", "11G00201", "애월읍"),
            ("2872033000", "", "11A00101", "백령도"),
            ("4794033000", "", "11E00102", ""),
        ] {
            let a = AREAS.iter().find(|a| a.code == code).unwrap();
            assert_eq!((a.land, a.temperature, a.station), (land, temp, station));
        }
    }
    #[test]
    fn busan_grid() {
        let city = City::parse(
            r#"{"name":"Busan","country_code":"KR","latitude":35.18,"longitude":129.08}"#,
        )
        .unwrap();
        assert_eq!(city.area().grid, [98, 76]);
        assert_eq!(city.area().point, "부산");
        assert!(City::parse("../foo").is_err());
    }
}
