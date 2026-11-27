"""从运行中的站点接口抽取美术方向样稿所需的小数据，样稿里的每个数字都与站点一致。

用法（站点需先在 http://127.0.0.1:8000 运行）：
    python design/art-direction/extract_data.py
输出：design/art-direction/data/*.json（压缩 JSON，便于内联进样稿）
"""
import json
import urllib.request
from pathlib import Path

BASE = 'http://127.0.0.1:8000'
OUT = Path(__file__).resolve().parent / 'data'
OUT.mkdir(parents=True, exist_ok=True)

# 站点前端 medalRace.ts 里的特殊名称，保持一致
RACE_NAMES = {'ANZ': '澳新联合队', 'BUL': '保加利亚', 'MIX': '混合队', 'TCH': '捷克斯洛伐克', 'ROC': '俄奥委会'}
CITY_ZH = {
    'Athina': '雅典', 'Paris': '巴黎', 'St. Louis': '圣路易斯', 'London': '伦敦', 'Stockholm': '斯德哥尔摩', 'Antwerpen': '安特卫普',
    'Amsterdam': '阿姆斯特丹', 'Los Angeles': '洛杉矶', 'Berlin': '柏林', 'Helsinki': '赫尔辛基', 'Melbourne / Stockholm': '墨尔本',
    'Roma': '罗马', 'Tokyo': '东京', 'Mexico City': '墨西哥城', 'Munich': '慕尼黑', 'Montreal': '蒙特利尔', 'Moskva': '莫斯科',
    'Seoul': '首尔', 'Barcelona': '巴塞罗那', 'Atlanta': '亚特兰大', 'Sydney': '悉尼', 'Beijing': '北京', 'Rio de Janeiro': '里约热内卢',
}


def get(path):
    with urllib.request.urlopen(BASE + path, timeout=90) as response:
        return json.load(response)


def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{name}: {(OUT / name).stat().st_size} bytes')


atlas = get('/api/atlas')
journeys = get('/api/country-journeys')
meta = atlas['meta']
sports_zh = meta['sports']

# ---- 1. 时间线：年轮首屏与「她的奥运」章节页共用
timeline = []
for row in atlas['timeline']:
    timeline.append({
        'year': row['year'], 'city': CITY_ZH.get(row['cities'], row['cities']),
        'nocs': row['nocs'], 'winners': row['winnerNocs'],
        'records': row['records'], 'female': row['femaleRecords'],
    })
dump('timeline.json', timeline)

# ---- 2. 站点元信息
boycotts = {b['year']: {'participating': b['participating'], 'absent': b['absent']} for b in atlas['geopolitics']['boycotts']}
dump('meta.json', {
    'title': meta['title'], 'version': meta['version'], 'rows': meta['rows'], 'editions': len(meta['years']), 'teams': len(journeys['teams']),
    'first': meta['years'][0], 'last': meta['years'][-1], 'femaleBasis': meta['femaleBasis'], 'officialBasis': meta['officialBasis'],
    'boycotts': boycotts,
})

# ---- 3. 荷兰反转：2024 金牌，「条」（参赛记录）与「枚」（奖牌）两种口径的名次
def ranked(rows, key='gold'):
    rows = sorted([r for r in rows if r.get(key, 0) > 0], key=lambda r: -r[key])
    out, prev, rank = {}, None, 0
    for i, r in enumerate(rows):
        if r[key] != prev:
            rank, prev = i + 1, r[key]
        out[r['noc']] = {'v': r[key], 'rank': rank}
    return out


def zh(noc):
    return RACE_NAMES.get(noc) or next((t['name'] for t in journeys['teams'] if t['noc'] == noc), noc)


rec = ranked(get('/api/medal-ledger?year=2024&scope=edition&metric=gold&basis=records')['data'])
med = ranked(get('/api/medal-ledger?year=2024&scope=edition&metric=gold&basis=medals')['data'])
shown = [n for n in rec if rec[n]['rank'] <= 8] + [n for n in med if med[n]['rank'] <= 8 and n not in rec or (n in med and med[n]['rank'] <= 8 and rec.get(n, {}).get('rank', 99) > 8)]
shown = list(dict.fromkeys(shown + ['NED']))
teams = [{'noc': n, 'name': zh(n), 'rec': rec[n]['v'], 'recRank': rec[n]['rank'], 'med': med.get(n, {}).get('v', 0), 'medRank': med.get(n, {}).get('rank')} for n in shown]

groups = get('/api/paris-medal-groups?noc=NED')['data']
sports = [{'sport': g['sport'], 'name': sports_zh.get(g['sport'], g['sport']), 'records': g['records']['gold'], 'medals': g['medals']['gold']}
          for g in groups if g['records']['gold'] or g['medals']['gold']]
sports.sort(key=lambda g: (-g['records'], g['name']))
hockey = get('/api/records?year=2024&noc=NED&sport=Hockey&medal=Gold&limit=100')['data']
split = {'men': sum(1 for r in hockey if r['Sex'] == 'M'), 'women': sum(1 for r in hockey if r['Sex'] == 'F')}
assert sum(s['records'] for s in sports) == rec['NED']['v'] and sum(s['medals'] for s in sports) == med['NED']['v'], '拆解与总数不一致'
dump('bridge.json', {'year': 2024, 'focus': 'NED', 'teams': teams, 'sports': sports, 'hockeySplit': split})

# ---- 4. 百年追逐：与站点 medalRace.ts 同一算法（当届 edition 模式，同值保留上一届次序）
years = journeys['years']
codes = sorted(t['noc'] for t in journeys['teams'])
points = {t['noc']: t['points'] for t in journeys['teams']}
total = lambda p: sum(p['medals']) if p else 0
order = {n: i for i, n in enumerate(codes)}
pool, frames = set(), []
for i, year in enumerate(years):
    rows = sorted(({'noc': n, 'v': total(points[n][i])} for n in codes), key=lambda r: (-r['v'], order[r['noc']]))
    for k, r in enumerate(rows):
        order[r['noc']] = k
    winners = [r for r in rows if r['v'] > 0]
    cutoff = winners[min(9, len(winners) - 1)]['v']
    pool.update(r['noc'] for r in winners if r['v'] >= cutoff)
    frames.append({r['noc']: r['v'] for r in rows})
pool = sorted(pool)
race = {'years': years, 'teams': [{'noc': n, 'name': zh(n)} for n in pool],
        'frames': [[f[n] for n in pool] for f in frames]}
dump('race.json', race)

print('NED', rec['NED'], med['NED'], '| 曲棍球拆分', split)
print('1980 榜首', max(frames[years.index(1980)].items(), key=lambda kv: kv[1]), '| 1984 榜首', max(frames[years.index(1984)].items(), key=lambda kv: kv[1]))
print('追逐池', len(pool), '支代表团')
