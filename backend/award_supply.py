"""Explain Paris award counts from event-level results, retaining every podium."""
from collections import Counter, defaultdict
from functools import lru_cache

from backend.country_journeys import PARIS_SOURCE
from backend.paris_medals import MEDAL_TYPES, paris_rows
from backend.rules import SPORT_NAMES, group_sport

DOUBLE_BRONZE_DISCIPLINES = {'Boxing', 'Judo', 'Taekwondo', 'Wrestling'}


@lru_cache(maxsize=1)
def award_supply():
    events = defaultdict(list)
    for row in paris_rows():
        events[(row['discipline'], row['event'])].append(row)
    details = []
    for (discipline, event), rows in sorted(events.items()):
        counts = Counter(row['medal_code'] for row in rows)
        double_bronze = counts == {1: 1, 2: 1, 3: 2}
        category = ('double-bronze' if discipline in DOUBLE_BRONZE_DISCIPLINES else 'tied-bronze') if double_bronze else (
            'tied-silver' if counts == {1: 1, 2: 2} else 'standard' if counts == {1: 1, 2: 1, 3: 1} else 'other')
        sport = group_sport(discipline, event)
        details.append({
            'id': discipline + '|' + event, 'discipline': discipline, 'sport': sport,
            'label': SPORT_NAMES[sport], 'event': event, 'category': category,
            'counts': {kind: counts[i] for i, kind in enumerate(MEDAL_TYPES, 1)},
            'total': len(rows), 'extra': len(rows) - 3,
            'podium': [{'noc': row['country_code'], 'name': row['name'], 'medal': row['medal_code']} for row in rows],
        })
    categories = []
    for key, label in [('double-bronze', '双铜牌小项'), ('tied-bronze', '并列铜牌'), ('tied-silver', '并列银牌')]:
        subset = [row for row in details if row['category'] == key]
        categories.append({'id': key, 'label': label, 'events': len(subset), 'extra': sum(row['extra'] for row in subset)})
    total = sum(row['total'] for row in details)
    baseline = 3 * len(details)
    residual = total - baseline - sum(row['extra'] for row in categories)
    colors = Counter(row['medal_code'] for row in paris_rows())
    return {
        'year': 2024, 'eventCount': len(details), 'baseline': baseline, 'total': total,
        'categories': categories, 'residual': residual, 'events': details,
        'counts': {kind: colors[i] for i, kind in enumerate(MEDAL_TYPES, 1)},
        'source': PARIS_SOURCE,
        'definition': '同一discipline＋event为一个小项；团体结果计一枚，非实物奖牌块数。并列银牌无铜牌不增加结果总量。',
    }
