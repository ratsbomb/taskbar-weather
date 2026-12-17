"""Regenerate the embedded catalog with uv run scripts/korea.py. See docs/korea.md."""
# /// script
# dependencies = ["openpyxl==3.1.5"]
# ///
import io
import json
import math
import re
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "src-tauri/target"
CACHE.mkdir(exist_ok=True)

def download(name, url):
    path = CACHE / name
    if not path.exists():
        with urlopen(url, timeout=40) as response:
            path.write_bytes(response.read())
    return path.read_bytes()

def workbook(number):
    url = f"https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_00000000{number}&fileDetailSn=1"
    with ZipFile(io.BytesIO(download(f"{number}.zip", url)), metadata_encoding="cp949") as z:
        sheet, = (n for n in z.namelist() if n.endswith(".xlsx"))
        return list(openpyxl.load_workbook(io.BytesIO(z.read(sheet)), read_only=True, data_only=True).active.values)[1:]

points = {(code[2], name): code for code, name, kind, *_ in workbook(7776938) if kind == 'C'}
# Province code -> forecast family, capital/reference point
provinces = dict(zip("11 12 26 27 28 30 31 36 41 43 44 47 48 50 51 52".split(),
                     "B서울 F목포 H부산 H대구 B인천 C대전 H울산 C세종 B수원 C청주 C홍성 H안동 H창원 G제주 D춘천 F전주".split(), strict=True))

def forecast(region, district, town):
    family, default = provinces[region][:1], provinces[region][1:]
    city = re.sub(r"시.+구$", "시", district).removesuffix("시").removesuffix("군")
    if region in ("11", "26", "27", "28", "30", "31", "36"):
        city = {"강화군":"강화", "군위군":"군위"}.get(district, default)
    elif region == "12" and district.endswith("구"):
        city = "광주"
    elif not city:
        city = default
    if district == "옹진군":
        if town in ("백령면", "대청면", "연평면"):
            return "", "11A00101", "백령도"
    if district == "울릉군":
        return "", * (("11E00102", "독도") if town == "독도" else ("11E00101", "울릉도"))
    special = {("평창군","대관령면"):"대관령", ("신안군","흑산면"):"흑산도",
               ("영동군","추풍령면"):"추풍령", ("제주시","추자면"):"추자도",
               ("서귀포시","성산읍"):"성산", ("제주시","한경면"):"고산"}
    city = special.get((district, town), city)
    code = points[family, city]
    land = "11" + family + ("00000" if family in "BG" else code[3]+"0000")
    return land, code, city

def stations(item):
    data = download(item+".json", "https://www.airkorea.or.kr/web/mRealAirInfoAjax?itemCode="+item)
    return {r['STATION_CODE']: r for r in json.loads(data)['list'] if r["MANG_CODE"] in ("1","2","3")}

pm10, pm25 = stations("10007"), stations("10008")
sites = []
for code in sorted(pm10.keys() & pm25.keys()):
    row = pm25[code]
    x, y = row["DM_X"], row["DM_Y"]
    if row['STATION_NAME'] == pm10[code]['STATION_NAME'] and 124 < x < 132 and 33 < y < 39:
        sites.append((x, y, row['STATION_NAME']))
assert len(sites) >= 500

def nearest(x, y):
    scale = math.cos(math.radians(y))
    def distance(site):
        return math.hypot((site[0]-x)*scale, site[1]-y)*111.195
    site = min(sites, key=distance)
    return site[2] if distance(site) <= 35 else "-"

lines = []
for r in workbook(7732424):
    code, province, district, town = (str(s or "").strip() for s in r[1:5])
    x,y = map(float, r[13:15])
    if province == "이어도" and x == y == 0:
        continue
    assert 124 < x < 132 and 33 < y < 39, (code, town, x, y)
    land, temp, point = forecast(code[:2], district, town)
    fields = [code, province, district, town, str(int(r[5])), str(int(r[6])), f"{y:.6f}", f"{x:.6f}", land, temp, point, nearest(x,y)]
    lines.append("\t".join(fields))
assert len(lines) == len(set(line.split("\t")[0] for line in lines)) >= 3800
(ROOT/"src/korea.tsv").write_text("\n".join(lines)+"\n", encoding="utf8", newline="\n")
print(len(lines), "regions,", len(sites), "stations")
