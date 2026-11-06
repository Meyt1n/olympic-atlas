"""把参赛届次与按届颁发的奖牌枚数对齐。"""

from collections import defaultdict
import csv
from pathlib import Path


HISTORICAL_TABLE = Path(__file__).resolve().parents[1] / 'data/external/historical_medal_table.csv'
HISTORICAL_SOURCE = 'https://moderndive.github.io/olympicAthletes/reference/medal_table.html'
PARIS_SOURCE = 'https://data.education.gouv.fr/explore/dataset/paris-2024-results-medals-oly-eng/'
MEDAL_TYPES = ('gold', 'silver', 'bronze')
# 仅合并明确是同一代表团的异写。历史代表团保留各自的代码。
ALIASES = {'LIB': 'LBN', 'ROT': 'EOR'}
NAMES = {'LBN': '黎巴嫩', 'SMR': '圣马力诺', 'MIX': '早期混合代表队', 'EOR': '难民奥运代表团'}
SPECIAL_TEAMS = {'AIN', 'EOR', 'IOA', 'IOP', 'MIX', 'ROC'}


def first_medal_followup(years, points, first_medal):
    """Follow two subsequent participations; absence is never a failed attempt."""
    if first_medal is None:
        return {'status': 'no-first-medal', 'participations': [], 'absentYears': [],
                'observed': 0, 'complete': False, 'awardedAgain': None}
    first_index = years.index(first_medal)
    following = []
    absent = []
    for year, point in zip(years[first_index + 1:], points[first_index + 1:]):
        if point is None:
            absent.append(year)
        else:
            following.append({'year': year, 'medals': point['medals'], 'total': sum(point['medals']),
                              'recordNoc': point['recordNoc']})
        if len(following) == 2:
            break
    complete = len(following) == 2
    return {'status': 'complete' if complete else 'incomplete', 'participations': following,
            'absentYears': absent, 'observed': len(following), 'complete': complete,
            'awardedAgain': any(row['total'] for row in following) if complete else None}


def build_country_journeys(atlas: dict) -> dict:
    years = atlas['meta']['years']
    cities = {row['year']: row['cities'] for row in atlas['timeline']}
    historical_years = set(years) - {2024}
    entries = defaultdict(dict)
    medals = defaultdict(dict)
    for row in atlas['countryYears']:
        code, year = row['noc'], row['year']
        noc = ALIASES.get(code, code)
        point = entries[noc].setdefault(year, {'records': 0, 'recordNoc': code})
        point['records'] += row['records']
        if code == noc:
            point['recordNoc'] = code

    with HISTORICAL_TABLE.open(encoding='utf-8-sig', newline='') as source:
        for row in csv.DictReader(source):
            year = int(row['year'])
            if row['season'] != 'Summer' or year not in historical_years:
                continue
            noc = ALIASES.get(row['noc'], row['noc'])
            counts = medals[noc].setdefault(year, [0, 0, 0])
            # 1956 年的墨尔本和斯德哥尔摩在原表分列，届次合计时相加。
            for index, kind in enumerate(MEDAL_TYPES):
                counts[index] += int(row[kind])

    for row in atlas['official']:
        medals[row['noc']][2024] = [row[kind] for kind in MEDAL_TYPES]

    teams = []
    for noc in sorted(entries.keys() | medals.keys()):
        points = []
        for year in years:
            entry = entries[noc].get(year)
            counts = medals[noc].get(year)
            points.append(None if entry is None and counts is None else {
                'medals': counts or [0, 0, 0],
                'records': entry['records'] if entry else None,
                'recordNoc': entry['recordNoc'] if entry else None,
            })

        starts = [year for year, point in zip(years, points) if point is not None]
        wins = [year for year, point in zip(years, points) if point and sum(point['medals']) > 0]
        first_win = wins[0] if wins else None
        teams.append({
            'noc': noc,
            'name': NAMES.get(noc, atlas['meta']['names'].get(noc, noc)),
            'special': noc in SPECIAL_TEAMS,
            'debut': starts[0],
            'firstMedal': first_win,
            'editions': len(starts),
            'firstMedalEdition': starts.index(first_win) + 1 if first_win is not None else None,
            'points': points,
            'followup': first_medal_followup(years, points, first_win),
        })

    return {
        'years': years,
        'cities': [cities[year] for year in years],
        'aliases': ALIASES,
        'teams': teams,
        'sources': {'historical': HISTORICAL_SOURCE, 'paris': PARIS_SOURCE},
    }
