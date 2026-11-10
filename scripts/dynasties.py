"""在原课程连冠链上追加有限、可追溯的小项核验，不制造运动员记录。"""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]


def continue_dynasties(chains,years):
    evidence=json.loads((ROOT/'data/external/verified_event_continuations.json').read_text('utf-8'))
    paris=json.loads((ROOT/'data/external/paris2024_medals.json').read_text('utf-8'))
    result=[{**chain,'wins':list(chain['wins']),'verifiedThrough':2016,'continuations':[]} for chain in chains]
    for item in evidence['events']:
        chain=next(c for c in result if c['event']==item['event'] and c['noc']==item['noc'])
        gold={r['country_code'] for r in paris if r['discipline']==item['discipline'] and r['event']==item['parisEvent'] and r['medal_code']==1}
        if gold!={item['noc']}:raise ValueError(f"巴黎小项金牌核验失败：{item['event']} / {gold}")
        for update in item['updates']:
            year=update['year']
            if year in chain['wins']:continue
            if years.index(year)!=years.index(chain['wins'][-1])+1 or update['winner']!=chain['noc']:
                raise ValueError('只允许相邻实际届次且同队夺金的有据续接')
            chain['wins'].append(year)
        chain.update(end=chain['wins'][-1],editions=len(chain['wins']),verifiedThrough=2024,continuations=item['updates'])
    return sorted(result,key=lambda c:(-c['editions'],-c['end'],c['event']))[:12]
