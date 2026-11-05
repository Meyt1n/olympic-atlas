"""为小项钻研和已核验的奥运故事提供独立数据。"""

from collections import defaultdict
from functools import lru_cache
import json
from pathlib import Path
import re

import duckdb

from backend.country_journeys import PARIS_SOURCE


ROOT = Path(__file__).resolve().parents[1]
FAMILIES = (
    ('track', '场地跑'),
    ('road', '公路跑与竞走'),
    ('jump', '跳跃'),
    ('throw', '投掷'),
    ('combined', '全能'),
)
FIELD_EVENTS = {
    'Marathon': ('road', '马拉松'),
    '20km Race Walk': ('road', '20 公里竞走'),
    'Marathon Race Walk Relay': ('road', '马拉松竞走接力'),
    'High Jump': ('jump', '跳高'),
    'Long Jump': ('jump', '跳远'),
    'Triple Jump': ('jump', '三级跳远'),
    'Pole Vault': ('jump', '撑杆跳高'),
    'Discus Throw': ('throw', '铁饼'),
    'Hammer Throw': ('throw', '链球'),
    'Javelin Throw': ('throw', '标枪'),
    'Shot Put': ('throw', '铅球'),
    'Decathlon': ('combined', '十项全能'),
    'Heptathlon': ('combined', '七项全能'),
}


def athletics_event(event: str) -> tuple[str, str]:
    if event.startswith("Men's "):
        gender, detail = '男子', event.removeprefix("Men's ")
    elif event.startswith("Women's "):
        gender, detail = '女子', event.removeprefix("Women's ")
    elif event.endswith(' Mixed'):
        gender, detail = '混合', event.removesuffix(' Mixed')
    else:
        raise ValueError(f'未知的田径小项名称：{event}')
    if detail in FIELD_EVENTS:
        family, label = FIELD_EVENTS[detail]
        return family, f'{gender}{label}'
    track = re.fullmatch(r'(4 x )?([\d,]+)m(?: (Relay|Hurdles|Steeplechase))?', detail)
    if not track:
        raise ValueError(f'未归类的田径小项：{event}')
    relay, distance, kind = track.groups()
    suffix = {None: '', 'Relay': '接力', 'Hurdles': '栏', 'Steeplechase': '障碍'}[kind]
    return 'track', f'{gender}{"4×" if relay else ""}{distance}米{suffix}'


@lru_cache(maxsize=1)
def paris_athletics() -> dict:
    records = json.loads((ROOT / 'data/external/paris2024_medals.json').read_text(encoding='utf-8'))
    podiums = defaultdict(list)
    for row in records:
        if row['discipline'] == 'Athletics':
            podiums[row['event']].append({
                'noc': row['country_code'],
                'medal': row['medal_code'],
                'name': row['name'],
            })
    events = []
    for event, podium in sorted(podiums.items()):
        family, label = athletics_event(event)
        events.append({
            'event': event,
            'label': label,
            'family': family,
            'podium': sorted(podium, key=lambda row: (row['medal'], row['noc'])),
        })
    return {
        'year': 2024,
        'source': PARIS_SOURCE,
        'families': [{'id': key, 'label': label} for key, label in FAMILIES],
        'events': events,
    }


@lru_cache(maxsize=1)
def olympic_stories() -> dict:
    stories = json.loads((ROOT / 'config/olympic_stories.json').read_text(encoding='utf-8'))
    with duckdb.connect(str(ROOT / 'data/processed/atlas.duckdb'), read_only=True) as connection:
        for venue in stories['venues']:
            records, teams = connection.execute(
                '''SELECT count(*), count(DISTINCT NOC) FROM records
                   WHERE Year=? AND sport_group=? AND City=?''',
                [venue['year'], venue['sport'], venue['recordCity']],
            ).fetchone()
            venue.update(records=records, teams=teams)
        records, teams = connection.execute(
            "SELECT count(*), count(DISTINCT NOC) FROM records WHERE Year=1900 AND sport_group='Cricket'"
        ).fetchone()
        stories['cricket'].update(records=records, teams=teams)
    return stories
