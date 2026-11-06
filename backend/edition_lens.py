"""Derive the competition programme and two medal measures from local snapshots."""

from collections import defaultdict
from functools import lru_cache
import json
from pathlib import Path

import duckdb

from backend.country_journeys import ALIASES, HISTORICAL_SOURCE, PARIS_SOURCE
from backend.paris_medals import MEDAL_TYPES, paris_medal_index


ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / 'data/processed/atlas.duckdb'
EXTERNAL = ROOT / 'data/external'


def medal_index(atlas, journeys):
    """Index by measure and actual edition, keeping historical NOCs separate."""
    medals = defaultdict(dict)
    records = defaultdict(dict)
    for team in journeys['teams']:
        for year, point in zip(journeys['years'], team['points']):
            if point is not None:
                medals[year][team['noc']] = point['medals']
    for row in atlas['countryYears']:
        noc = ALIASES.get(row['noc'], row['noc'])
        counts = records[row['year']].setdefault(noc, [0, 0, 0])
        for i, kind in enumerate(MEDAL_TYPES):
            counts[i] += row[kind]
    return {'medals': dict(medals), 'records': dict(records)}


def rank_rows(rows, metric):
    def value(counts):
        return counts[0] if metric == 'gold' else sum(counts)

    ranked = []
    previous = None
    rank = None
    for i, (noc, counts) in enumerate(sorted(rows.items(), key=lambda item: (-value(item[1]), item[0])), 1):
        score = value(counts)
        if score != previous:
            rank = i if score else None
            previous = score
        ranked.append({'noc': noc, **dict(zip(MEDAL_TYPES, counts)), 'total': sum(counts), 'rank': rank})
    return ranked


def medal_ledger(index, year, scope, basis, metric):
    editions = index[basis]
    counts = editions[year]
    if scope == 'cumulative':
        counts = defaultdict(lambda: [0, 0, 0])
        for edition, entries in editions.items():
            if edition > year:
                continue
            for noc, medal_counts in entries.items():
                if sum(medal_counts):
                    for i, value in enumerate(medal_counts):
                        counts[noc][i] += value
    return {
        'year': year, 'scope': scope, 'basis': basis, 'metric': metric,
        'data': rank_rows(counts, metric),
        'sources': {'historical': HISTORICAL_SOURCE, 'paris': PARIS_SOURCE},
    }


def edition_lens(atlas, index, hosts):
    programme = json.loads((EXTERNAL / 'ioc_programme.json').read_text(encoding='utf-8'))
    with duckdb.connect(str(DB), read_only=True) as connection:
        events = {
            year: (distinct_events, generic)
            for year, distinct_events, generic in connection.execute(
                'SELECT Year, count(DISTINCT Event), count_if(generic_event) FROM records GROUP BY Year'
            ).fetchall()
        }

    timelines = {row['year']: row for row in atlas['timeline']}
    editions = []
    for row in programme['editions']:
        year = row['year']
        awarded = sorted((sum(counts) for counts in index['medals'][year].values() if sum(counts)), reverse=True)
        records = timelines[year]
        event_labels, generic_rows = events[year]
        editions.append({
            **row, 'medals': sum(awarded), 'winners': len(awarded),
            'top5Share': sum(awarded[:5]) / sum(awarded),
            'records': records['records'], 'femaleRecords': records['femaleRecords'],
            'medalRecords': records['medalRecords'],
            'eventLabels': event_labels, 'genericRows': generic_rows,
        })

    years = atlas['meta']['years']
    windows = []
    for host in [*hosts, {'noc': 'FRA', 'year': 2024}]:
        year, noc = host['year'], host['noc']
        i = years.index(year)
        points = []
        for j in (i - 1, i, i + 1):
            if not 0 <= j < len(years):
                points.append(None)
                continue
            edition = years[j]
            row = editions[j]
            records = sum(index['records'][edition].get(noc, [0, 0, 0]))
            medals = sum(index['medals'][edition].get(noc, [0, 0, 0]))
            points.append({
                'year': edition, 'records': records, 'medals': medals,
                'recordShare': records / row['medalRecords'],
                'medalShare': medals / row['medals'],
            })
        windows.append({'year': year, 'noc': noc, 'points': points})

    geo = json.loads((EXTERNAL / 'paris_noc_locations.json').read_text(encoding='utf-8'))
    totals = {noc: sum(counts) for noc, counts in index['medals'][2024].items()}
    medal_map = {
        'source': geo['source'],
        'points': [
            {'noc': noc, 'regionCode': code, 'lon': lon, 'lat': lat, 'medals': totals[noc]}
            for noc, code, lon, lat in geo['locations']
        ],
        'unmapped': [{'noc': noc, 'medals': totals[noc]} for noc in geo['unmapped']],
    }
    sprints = json.loads((EXTERNAL / 'women_100m_finals.json').read_text(encoding='utf-8'))

    return {
        'editions': editions, 'hosts': windows, 'parisText': programme['parisText'],
        'sources': {**programme['sources'], 'historical': HISTORICAL_SOURCE, 'paris': PARIS_SOURCE},
        'medalMap': medal_map, 'sprints': sprints,
    }


@lru_cache(maxsize=1)
def paris_record_groups():
    groups = defaultdict(dict)
    with duckdb.connect(str(DB), read_only=True) as connection:
        rows = connection.execute("""
            SELECT NOC, sport_group, count_if(Medal='Gold'), count_if(Medal='Silver'), count_if(Medal='Bronze')
            FROM records WHERE Year=2024 AND medalled GROUP BY NOC, sport_group
        """).fetchall()
    for noc, sport, *counts in rows:
        groups[noc][sport] = {**dict(zip(MEDAL_TYPES, counts)), 'total': sum(counts)}
    return groups


def paris_medal_groups(noc):
    teams, pool, _ = paris_medal_index()
    medals = teams.get(noc, {})
    records = paris_record_groups().get(noc, {})
    zero = dict.fromkeys((*MEDAL_TYPES, 'total'), 0)
    return [
        {'sport': sport, 'records': records.get(sport, zero), 'medals': medals.get(sport, zero), 'pool': pool.get(sport, zero)}
        for sport in sorted(records.keys() | medals.keys())
    ]
