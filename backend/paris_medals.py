"""Index the existing Paris results snapshot by research group and NOC."""

from collections import defaultdict
from functools import lru_cache
import json
from pathlib import Path

from backend.rules import group_sport


MEDAL_TYPES = ('gold', 'silver', 'bronze')
SNAPSHOT = Path(__file__).resolve().parents[1] / 'data/external/paris2024_medals.json'


@lru_cache(maxsize=1)
def paris_rows():
    return json.loads(SNAPSHOT.read_text(encoding='utf-8'))


@lru_cache(maxsize=1)
def paris_medal_index():
    def counts():
        return dict.fromkeys((*MEDAL_TYPES, 'total'), 0)

    by_team = defaultdict(lambda: defaultdict(counts))
    pool = defaultdict(counts)
    podiums = defaultdict(list)
    for row in paris_rows():
        sport = group_sport(row['discipline'], row['event'])
        medal = MEDAL_TYPES[row['medal_code'] - 1]
        noc = row['country_code']
        for tally in (by_team[noc][sport], pool[sport]):
            tally[medal] += 1
            tally['total'] += 1
        podiums[sport].append({
            'event': row['event'], 'discipline': row['discipline'],
            'noc': noc, 'medal': row['medal_code'], 'name': row['name'],
        })

    return by_team, dict(pool), podiums
