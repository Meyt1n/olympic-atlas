"""获取官方公开数据，保留原始响应与校验哈希；默认复用已保存的快照。"""
from pathlib import Path
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import csv
import io
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'external'
SOURCES = [
    ('paris2024_medals', 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/paris-2024-results-medals-oly-eng/exports/json', '法国体育主管部门开放数据', 'Etalab Licence Ouverte 2.0（资源元数据）'),
    ('wb_countries', 'https://api.worldbank.org/v2/country?format=json&per_page=400', '世界银行', 'CC BY 4.0（WDI）'),
    ('wb_population', 'https://api.worldbank.org/v2/en/indicator/SP.POP.TOTL?downloadformat=csv', '世界银行 WDI 人口 SP.POP.TOTL', 'CC BY 4.0（WDI）'),
    ('wb_gdp', 'https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.KD?downloadformat=csv', '世界银行 WDI GDP NY.GDP.MKTP.KD，2015年不变价美元', 'CC BY 4.0（WDI）'),
]

def fetch(source):
    key, url, publisher, license_name = source
    path = OUT / f'{key}.json'
    if not path.exists():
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
    return {'id': key, 'url': url, 'publisher': publisher, 'license': license_name,
            'retrieved': '2026-11-02', 'file': path.name, 'sha256': hashlib.sha256(raw).hexdigest()}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as executor:
        results = list(executor.map(fetch, SOURCES))
    (OUT / 'manifest.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps([{'source': r['id'], 'saved': r['file']} for r in results], ensure_ascii=False))
