"""拓展角度：项目构成重叠、跨届延续、未获奖群体、主场三届窗口、2028透明基线预测。"""
from pathlib import Path
import csv
import json
from collections import defaultdict
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]

def overlap(a:dict,b:dict)->float:
    if not sum(a.values()) or not sum(b.values()):return 0.0
    sa,sb=sum(a.values()),sum(b.values())
    return float(sum(min(a.get(k,0)/sa,b.get(k,0)/sb) for k in a.keys()|b.keys()))

# 与 country-journeys 同源的奖牌枚数序列：历史表（1896–2020）＋巴黎2024政府结果，团体计一枚。
HOST_EDITIONS=[(1988,'KOR'),(1992,'ESP'),(1996,'USA'),(2000,'AUS'),(2004,'GRE'),(2008,'CHN'),(2012,'GBR'),(2016,'BRA'),(2020,'JPN')]

def medal_totals(base):
    years=set(base['meta']['years'])
    totals=defaultdict(dict)
    with (ROOT/'data/external/historical_medal_table.csv').open(encoding='utf-8-sig',newline='') as src:
        for row in csv.DictReader(src):
            if row['season']!='Summer':continue
            year=int(row['year'])
            if year not in years or year==2024:continue
            counts=totals[row['noc']]
            counts[year]=counts.get(year,0)+int(row['gold'])+int(row['silver'])+int(row['bronze'])
    for row in base['official']:
        totals[row['noc']][2024]=row['total']
    return {noc:{year:value for year,value in counts.items() if value} for noc,counts in totals.items()}

def baseline_before(totals,noc,year):
    """最近最多三个有奖牌届次的加权均值（1:2:3）；不足两届不预测。"""
    previous=sorted(y for y in totals.get(noc,{}) if y<year)[-3:]
    if len(previous)<2:return None
    weights=[1,2,3][-len(previous):]
    return sum(totals[noc][y]*w for y,w in zip(previous,weights))/sum(weights)

def build_forecast(base):
    totals=medal_totals(base)
    years=base['meta']['years']
    pairs=[]
    for i in range(3,len(years)):
        year=years[i]
        for noc,counts in totals.items():
            if year not in counts:continue
            baseline=baseline_before(totals,noc,year)
            if baseline and baseline>=1:
                pairs.append({'year':year,'noc':noc,'actual':counts[year],'baseline':baseline,'ratio':counts[year]/baseline})
    ratios=np.array([p['ratio'] for p in pairs])
    q10,q25,q75,q90=[float(np.quantile(ratios,k)) for k in (.1,.25,.75,.9)]
    # 留一届回测：该届的区间用其余各届的比率分位构造，覆盖率不使用当届自身信息。
    inside=0;checked=0
    for year in sorted({p['year'] for p in pairs}):
        others=np.array([p['ratio'] for p in pairs if p['year']!=year])
        lo,hi=np.quantile(others,.25),np.quantile(others,.75)
        subset=[p for p in pairs if p['year']==year]
        inside+=sum(lo<=p['ratio']<=hi for p in subset);checked+=len(subset)
    host_factors=[]
    for year,noc in HOST_EDITIONS:
        baseline=baseline_before(totals,noc,year)
        if baseline and baseline>=1 and year in totals.get(noc,{}):
            host_factors.append(totals[noc][year]/baseline)
    host_factor=float(np.median(host_factors))
    rows=[]
    for noc,counts in totals.items():
        if 2024 not in counts:continue
        baseline=baseline_before(totals,noc,2028)
        if baseline is None:continue
        host=noc=='USA'
        prediction=baseline*(host_factor if host else 1.0)
        rows.append({'noc':noc,'total2024':counts[2024],'baseline':round(baseline,1),
          'hostBoost':host,'prediction':round(prediction,1),
          'lo10':round(prediction*q10,1),'hi90':round(prediction*q90,1)})
    rows.sort(key=lambda r:-r['baseline'])
    return {'definition':'基线＝该队最近最多三个有奖牌届次枚数的加权均值（1:2:3）。区间＝历届预测/实际比率的经验分位，不吸收赛程、抵制或赛制变化。',
      'method':'透明加权基线；不使用机器学习，不做小项分解。东道主乘数来自9个主办窗口的实际/基线中位比率，仅应用于2028美国。',
      'backtest':{'editions':len({p['year'] for p in pairs}),'pairs':len(pairs),
        'coverageIQR':round(inside/checked,3),'q10':round(q10,3),'q25':round(q25,3),'q75':round(q75,3),'q90':round(q90,3),
        'mape':round(float(np.mean(np.abs([p['ratio']-1 for p in pairs]))),3)},
      'hostBoost':{'factor':round(host_factor,3),'windows':len(host_factors)},
      'rows':rows[:14]}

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
    for y,noc in HOST_EDITIONS:
        rows=[next(r for r in base['countryYears'] if r['year']==year and r['noc']==noc) for year in [y-4,y,y+4]]
        hosts.append({'noc':noc,'year':y,'shares':[r['share'] for r in rows],'records':[r['medalRecords'] for r in rows],'hostIsPeak':rows[1]['share']>max(rows[0]['share'],rows[2]['share']),'postAboveBefore':rows[2]['share']>rows[0]['share']})
    result={'version':base['meta']['version'],'focus':focus,'officialProfiles':official,'similarity':similarity,'retention':retention,'entries':all_entries,'hosts':hosts,
      'forecast2028':build_forecast(base),
      'summary':{'participants':len(all_entries),'noMedal':sum(r['medals']==0 for r in all_entries),'hostWindows':len(hosts),'hostPeaks':sum(r['hostIsPeak'] for r in hosts)},
      'definitions':{'overlap':'各研究项目组归一份额的较小值之和，0完全不同，1完全相同；不表示实力或文化亲缘。','retention':'同一代表团两届获奖记录项目构成重叠；团体成员及小样本会影响。','hosts':'1988—2020九个完整三届窗口，比较当届获奖记录份额；无因果识别。','entries':'2024参赛来自CSV记录，奖牌来自完整政府结果表；无奖牌者保留，不把记录当人数。','forecast2028':'透明加权基线与经验区间，不等于概率预测；详见 forecast2028.definition 与 method。'}}
    (out/'deep.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    if verbose:print(json.dumps(result['summary'],ensure_ascii=False))
    return result

if __name__=='__main__':build_deep_analysis()
