"""拓展角度：项目构成重叠、跨届延续、未获奖群体、主场三届窗口。"""
from pathlib import Path
import json
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]

def overlap(a:dict,b:dict)->float:
    if not sum(a.values()) or not sum(b.values()):return 0.0
    sa,sb=sum(a.values()),sum(b.values())
    return float(sum(min(a.get(k,0)/sa,b.get(k,0)/sb) for k in a.keys()|b.keys()))

def build_deep_analysis(verbose=True):
    out=ROOT/'data/processed'
    base=json.loads((out/'atlas.json').read_text(encoding='utf-8'))
    frame=pd.read_parquet(out/'records.parquet')
    focus=base['meta']['focus']
    official={noc:{r['sport']:r['count'] for r in base['officialCompositions'] if r['noc']==noc} for noc in focus}
    similarity=[{'a':a,'b':b,'overlap':overlap(official[a],official[b])} for a in focus for b in focus]
    retention=[]
    for first,last in [(2012,2016),(2016,2024)]:
        for noc in focus:
            frames=[frame[frame.Year.eq(y)&frame.NOC.eq(noc)&frame.medalled] for y in [first,last]]
            counts=[b.groupby('sport_group').size().to_dict() for b in frames]
            retention.append({'noc':noc,'first':first,'last':last,'overlap':overlap(*counts),'before':len(frames[0]),'after':len(frames[1]),'smallSample':min(map(len,frames))<20})
    medaltable={r['noc']:r for r in base['official']}
    award_breadth={r['noc']:r['breadth'] for r in base['officialStructures']}
    entries=frame[frame.Year.eq(2024)].groupby('NOC').sport_group.nunique().to_dict()
    all_entries=[]
    for r in base['countryYears']:
        if r['year']!=2024:continue
        all_entries.append({'noc':r['noc'],'records':r['records'],'medals':medaltable.get(r['noc'],{}).get('total',0),'participationBreadth':int(entries[r['noc']]),'awardBreadth':award_breadth.get(r['noc'],0)})
    hosts=[]
    for y,noc in [(1988,'KOR'),(1992,'ESP'),(1996,'USA'),(2000,'AUS'),(2004,'GRE'),(2008,'CHN'),(2012,'GBR'),(2016,'BRA'),(2020,'JPN')]:
        rows=[next(r for r in base['countryYears'] if r['year']==year and r['noc']==noc) for year in [y-4,y,y+4]]
        hosts.append({'noc':noc,'year':y,'shares':[r['share'] for r in rows],'records':[r['medalRecords'] for r in rows],'hostIsPeak':rows[1]['share']>max(rows[0]['share'],rows[2]['share']),'postAboveBefore':rows[2]['share']>rows[0]['share']})
    result={'version':base['meta']['version'],'focus':focus,'officialProfiles':official,'similarity':similarity,'retention':retention,'entries':all_entries,'hosts':hosts,
      'summary':{'participants':len(all_entries),'noMedal':sum(r['medals']==0 for r in all_entries),'hostWindows':len(hosts),'hostPeaks':sum(r['hostIsPeak'] for r in hosts)},
      'definitions':{'overlap':'各研究项目组归一份额的较小值之和，0完全不同，1完全相同；不表示实力或文化亲缘。','retention':'同一代表团两届获奖记录项目构成重叠；团体成员及小样本会影响。','hosts':'1988—2020九个完整三届窗口，比较当届获奖记录份额；无因果识别。','entries':'2024参赛来自CSV记录，奖牌来自完整政府结果表；无奖牌者保留，不把记录当人数。'}}
    (out/'deep.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    if verbose:print(json.dumps(result['summary'],ensure_ascii=False))
    return result

if __name__=='__main__':build_deep_analysis()
