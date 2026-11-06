"""获取官方公开数据，保留原始响应与校验哈希；默认复用已保存的快照。"""
from pathlib import Path
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import csv
import io
import zipfile
from datetime import date

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'external'
SOURCES = [
    ('paris2024_medals', 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/paris-2024-results-medals-oly-eng/exports/json', '法国体育主管部门开放数据', 'Etalab Licence Ouverte 2.0（资源元数据）'),
    ('wb_countries', 'https://api.worldbank.org/v2/country?format=json&per_page=400', '世界银行', 'CC BY 4.0（WDI）'),
    ('wb_population', 'https://api.worldbank.org/v2/en/indicator/SP.POP.TOTL?downloadformat=csv', '世界银行 WDI 人口 SP.POP.TOTL', 'CC BY 4.0（WDI）'),
    ('wb_gdp', 'https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.KD?downloadformat=csv', '世界银行 WDI GDP NY.GDP.MKTP.KD，2015年不变价美元', 'CC BY 4.0（WDI）'),
]
# 运动员人口学快照：Kaggle 120年数据集（heesoo37）的公开镜像，仅保留夏季奖牌行用于年龄对照。
ATHLETE_MIRRORS = [
    'https://raw.githubusercontent.com/plotly/datasets/master/athlete_events.csv',
    'https://cdn.jsdelivr.net/gh/plotly/datasets@master/athlete_events.csv',
    'https://ghproxy.net/https://raw.githubusercontent.com/plotly/datasets/master/athlete_events.csv',
]
ATHLETE_PUBLISHER = 'Kaggle 120 years of Olympic history (heesoo37)，经 plotly/datasets 镜像'
ATHLETE_LICENSE = '公开教学数据集；年龄字段来自该数据集，覆盖1896–2016夏季，不含2020/2024'


def fetch_athlete_events():
    path = OUT / 'athlete_events.json'
    manifest_path = OUT / 'manifest.json'
    saved = {row['id']: row for row in json.loads(manifest_path.read_text('utf-8'))} if manifest_path.exists() else {}
    if path.exists():
        raw = path.read_bytes()
        return {'id': 'athlete_events', 'url': saved.get('athlete_events', {}).get('url', ATHLETE_MIRRORS[0]),
                'publisher': ATHLETE_PUBLISHER, 'license': ATHLETE_LICENSE,
                'retrieved': saved.get('athlete_events', {}).get('retrieved', '待核验'),
                'file': path.name, 'sha256': hashlib.sha256(raw).hexdigest()}
    last_error = None
    for url in ATHLETE_MIRRORS:
        try:
            request = Request(url, headers={'User-Agent': 'OlympicAtlas-Educational/1.0'})
            data = urlopen(request, timeout=120).read()
            lines = data.decode('utf-8-sig').splitlines()
            reader = csv.DictReader(lines)
            selected = [[r['Name'], r['Sex'], float(r['Age']) if r.get('Age') else None, r['NOC'],
                         int(r['Year']), r['Sport'], r['Event'], r['Medal']]
                        for r in reader
                        if r.get('Season') == 'Summer' and r.get('Medal') in {'Gold', 'Silver', 'Bronze'}]
            if len(selected) < 10000:
                raise ValueError(f'奖牌行数量异常：{len(selected)}')
            payload = {'url': url, 'columns': ['name', 'sex', 'age', 'noc', 'year', 'sport', 'event', 'medal'], 'rows': selected}
            path.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            break
        except Exception as error:  # 镜像依次回退，全部失败时报告最后一个错误。
            last_error = error
    else:
        raise RuntimeError(f'athlete_events 全部镜像下载失败：{last_error}')
    raw = path.read_bytes()
    return {'id': 'athlete_events', 'url': url, 'publisher': ATHLETE_PUBLISHER, 'license': ATHLETE_LICENSE,
            'retrieved': date.today().isoformat(), 'file': path.name, 'sha256': hashlib.sha256(raw).hexdigest()}

def fetch(source):
    key, url, publisher, license_name = source
    path = OUT / f'{key}.json'
    downloaded = not path.exists()
    if downloaded:
        request = Request(url, headers={'User-Agent': 'OlympicAtlas-Educational/1.0'})
        data = urlopen(request, timeout=45).read()
        if 'downloadformat=csv' in url:
            archive = zipfile.ZipFile(io.BytesIO(data))
            name = next(n for n in archive.namelist() if n.startswith('API_') and n.endswith('.csv'))
            lines = archive.read(name).decode('utf-8-sig').splitlines()
            header = next(i for i,line in enumerate(lines) if line.startswith('"Country Name"'))
            rows = csv.DictReader(lines[header:])
            selected = [{'countryiso3code':r['Country Code'], 'value':float(r['2024']) if r.get('2024') else None} for r in rows]
            path.write_text(json.dumps([{'url':url,'year':2024},selected]), encoding='utf-8')
        else:
            json.loads(data)
            path.write_bytes(data)
    raw = path.read_bytes()
    manifest_path=OUT/'manifest.json'
    saved={row['id']:row for row in json.loads(manifest_path.read_text('utf-8'))} if manifest_path.exists() else {}
    retrieved=date.today().isoformat() if downloaded else saved.get(key,{}).get('retrieved','待核验')
    return {'id': key, 'url': url, 'publisher': publisher, 'license': license_name,
            'retrieved': retrieved, 'file': path.name, 'sha256': hashlib.sha256(raw).hexdigest()}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as executor:
        results = list(executor.map(fetch, SOURCES))
    results.append(fetch_athlete_events())
    manifest_path=OUT/'manifest.json'
    if not manifest_path.exists() or json.loads(manifest_path.read_text('utf-8'))!=results:
        manifest_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8',newline='\n')
    print(json.dumps([{'source': r['id'], 'saved': r['file']} for r in results], ensure_ascii=False))
