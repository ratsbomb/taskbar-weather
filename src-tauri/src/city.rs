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
}

impl City {
    pub fn parse(region: &str) -> Result<Self, String> {
        if crate::service::grid(region).is_some() {
            return Ok(Self {
                name: region.into(),
                country_code: "KR".into(),
                latitude: 37.48,
                longitude: 126.99,
                admin1: String::new(),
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
    pub fn grid(&self) -> [u8; 2] {
        let rad = f64::to_radians;
        let tan = |lat: f64| (std::f64::consts::FRAC_PI_4 + rad(lat) / 2.).tan();
        let sn = (rad(30.).cos() / rad(60.).cos()).ln() / (tan(60.) / tan(30.)).ln();
        let factor = 6371.00877 / 5. * tan(30.).powf(sn) * rad(30.).cos() / sn;
        let rho = factor / tan(self.latitude).powf(sn);
        let theta = rad(self.longitude - 126.) * sn;
        [
            (43. + rho * theta.sin()).round() as u8,
            (136. + factor / tan(38.).powf(sn) - rho * theta.cos()).round() as u8,
        ]
    }
    pub fn area(&self) -> &'static Area {
        AREAS
            .iter()
            .min_by(|a, b| {
                let distance = |p: &Area| {
                    (self.latitude - p.0).powi(2)
                        + ((self.longitude - p.1) * self.latitude.to_radians().cos()).powi(2)
                };
                distance(a).total_cmp(&distance(b))
            })
            .unwrap()
    }
}
// Representative forecast points and named AirKorea stations, selected by distance.
pub struct Area(
    pub f64,
    pub f64,
    pub &'static str,
    pub &'static str,
    pub &'static str,
    pub &'static str,
);
const AREAS: &[Area] = &[
    Area(37.56, 126.98, "11B00000", "11B10101", "서울", "서초구"),
    Area(37.46, 126.70, "11B00000", "11B20201", "인천", "구월동"),
    Area(37.26, 127.03, "11B00000", "11B20601", "수원", "인계동"),
    Area(37.88, 127.73, "11D10000", "11D10301", "춘천", "중앙로"),
    Area(37.75, 128.88, "11D20000", "11D20501", "강릉", "옥천동"),
    Area(36.64, 127.49, "11C10000", "11C10301", "청주", "사천동"),
    Area(36.35, 127.38, "11C20000", "11C20401", "대전", "둔산동"),
    Area(
        35.82,
        127.15,
        "11F10000",
        "11F10201",
        "전주",
        "중앙동(전북)",
    ),
    Area(35.16, 126.85, "11F20000", "11F20501", "광주", "농성동"),
    Area(34.81, 126.39, "11F20000", "21F20801", "목포", "용당동"),
    Area(34.76, 127.66, "11F20000", "11F20401", "여수", "덕충동"),
    Area(36.57, 128.73, "11H10000", "11H10501", "안동", "명륜동"),
    Area(35.87, 128.60, "11H10000", "11H10701", "대구", "수창동"),
    Area(36.02, 129.34, "11H10000", "11H10201", "포항", "장흥동"),
    Area(35.54, 129.31, "11H20000", "11H20101", "울산", "신정동"),
    Area(35.18, 129.08, "11H20000", "11H20201", "부산", "연산동"),
    Area(35.23, 128.68, "11H20000", "11H20301", "창원", "명서동"),
    Area(33.50, 126.53, "11G00000", "11G00201", "제주", "이도동"),
    Area(33.25, 126.56, "11G00000", "11G00401", "서귀포", "동홍동"),
];
#[tauri::command]
pub async fn search_cities(name: String, language: String) -> Result<Vec<City>, String> {
    let name = match name.trim() {
        "도쿄" | "東京" => "Tokyo",
        "부산" => "Busan",
        "서울" => "Seoul",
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
    fn busan_grid() {
        let city = City::parse(
            r#"{"name":"Busan","country_code":"KR","latitude":35.18,"longitude":129.08}"#,
        )
        .unwrap();
        assert_eq!(city.grid(), [98, 76]);
        assert_eq!(city.area().4, "부산");
        assert!(City::parse("../foo").is_err());
    }
}
