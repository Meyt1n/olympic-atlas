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
    from backend.country_journeys import build_country_journeys
    journeys=build_country_journeys(base)
    # 与首奖时间轴同源：有参赛证据的零奖牌届次保留，缺席不补零。
    return {team['noc']:{year:sum(point['medals']) for year,point in zip(journeys['years'],team['points'])
                        if point is not None} for team in journeys['teams']}

def baseline_before(totals,noc,year):
    """最近最多三个实际参赛届次的加权均值（含零，1:2:3）；不足两届不预测。"""
    previous=sorted(y for y in totals.get(noc,{}) if y<year)[-3:]
    if len(previous)<2:return None
    weights=[1,2,3][-len(previous):]
    return sum(totals[noc][y]*w for y,w in zip(previous,weights))/sum(weights)

def host_factor_before(totals,year):
    factors=[]
    for host_year,noc in HOST_EDITIONS:
        if host_year>=year:continue
        baseline=baseline_before(totals,noc,host_year)
        actual=totals.get(noc,{}).get(host_year)
        if baseline is not None and baseline>0 and actual is not None:
            factors.append(actual/baseline)
    return (float(np.median(factors)) if factors else 1.0),len(factors)


def rolling_forecast(totals,years):
    """每届先预测和验证，再纳入该届误差；所有拟合信息严格早于被测届次。"""
    hosts=dict([*HOST_EDITIONS,(2024,'FRA')])
    pairs=[]
    past=[]
    for year in sorted(years):
        factor,windows=host_factor_before(totals,year)
        calibration=[p['ratio'] for p in past]
        ready=len(calibration)>=30 and len({p['year'] for p in past})>=3
        bounds=np.quantile(calibration,[.1,.25,.75,.9]).tolist() if ready else None
        current=[]
        for noc,counts in sorted(totals.items()):
            if year not in counts:continue
            baseline=baseline_before(totals,noc,year)
            if baseline is None:continue
            prediction=baseline*(factor if hosts.get(year)==noc else 1.0)
            ratio=counts[year]/prediction if prediction>0 else None
            pair={'year':year,'noc':noc,'actual':counts[year],'baseline':baseline,'prediction':prediction,
                  'ratio':ratio,'calibrationPairs':len(calibration),'trainingLastYear':max((p['year'] for p in past),default=None),
                  'hostWindows':windows if hosts.get(year)==noc else 0,
                  'lo10':prediction*bounds[0] if bounds and prediction>0 else None,
                  'hi90':prediction*bounds[3] if bounds and prediction>0 else None,
                  'inIQR':bounds[1]<=ratio<=bounds[2] if bounds and ratio is not None else None}
            pairs.append(pair)
            if ratio is not None:current.append(pair)
        past.extend(current)
    return pairs


def forecast_benchmarks(totals,pairs):
    """相同可评估队次上的朴素基线；每个对照值只取目标届之前的最近实际参赛。"""
    latest=max(p['year'] for p in pairs)
    groups=[('all','全部回测',pairs),
            ('modern','1988—2024',[p for p in pairs if p['year']>=1988]),
            ('latest',f'仅{latest}',[p for p in pairs if p['year']==latest]),
            ('positive','正基线队次',[p for p in pairs if p['baseline']>0]),
            ('zero','零基线队次',[p for p in pairs if p['baseline']==0]),
            ('large','实际获奖≥20枚',[p for p in pairs if p['actual']>=20])]
    rows=[]
    for id,label,subset in groups:
        if not subset:continue
        model=[];naive=[]
        for p in subset:
            previous=max(y for y in totals[p['noc']] if y<p['year'])
            model.append(abs(p['actual']-p['prediction']))
            naive.append(abs(p['actual']-totals[p['noc']][previous]))
        rows.append({'id':id,'label':label,'pairs':len(subset),
                     'modelMAE':round(float(np.mean(model)),3),'lastEditionMAE':round(float(np.mean(naive)),3),
                     'modelBetter':sum(model)<sum(naive)})
    return {'definition':'朴素基线＝该代表团上一次实际参赛的奖牌枚数。两种方法使用完全相同的可评估队次，缺席不补零，误差单位为枚，越低越好。',
            'groupingNote':'正／零基线按预测时已有数据分组；实际获奖≥20枚为事后诊断分组，不作为预测输入。',
            'rows':rows}


def build_forecast(base):
    totals=medal_totals(base)
    pairs=rolling_forecast(totals,base['meta']['years'])
    ratios=[p['ratio'] for p in pairs if p['ratio'] is not None]
    q10,q25,q75,q90=[float(np.quantile(ratios,k)) for k in (.1,.25,.75,.9)]
    checked=[p for p in pairs if p['lo10'] is not None]
    cold=[p for p in pairs if p['ratio'] is None]
    errors=[abs(p['actual']-p['prediction']) for p in pairs]
    host_factor,host_windows=host_factor_before(totals,2028)
    rows=[]
    for noc,counts in totals.items():
        if 2024 not in counts:continue
        baseline=baseline_before(totals,noc,2028)
        if baseline is None:continue
        host=noc=='USA'
        prediction=baseline*(host_factor if host else 1.0)
        rows.append({'noc':noc,'total2024':counts[2024],'baseline':round(baseline,1),
          'hostBoost':host,'prediction':round(prediction,1),
          'lo10':round(prediction*q10,1) if prediction>0 else None,
          'hi90':round(prediction*q90,1) if prediction>0 else None})
    rows.sort(key=lambda r:(-r['prediction'],r['noc']))
    validation=[]
    for year in sorted({p['year'] for p in pairs}):
        subset=[p for p in pairs if p['year']==year]
        eligible=[p for p in subset if p['lo10'] is not None]
        validation.append({'year':year,'pairs':len(subset),'intervalPairs':len(eligible),
          'coverage80':sum(p['lo10']<=p['actual']<=p['hi90'] for p in eligible)/len(eligible) if eligible else None,
          'mae':float(np.mean([abs(p['actual']-p['prediction']) for p in subset])),
          'trainingLastYear':subset[0]['trainingLastYear']})
    return {'nominalCoverage':.8,'quantiles':[.1,.9],
      'definition':'基线＝最近最多三个实际参赛届次奖牌枚数的加权均值（1:2:3），包含参赛零奖牌，不把缺席当零；至少需要两次既往参赛。范围取实际／预测比率的10%与90%分位，对应80%中央经验范围，不是概率保证。',
      'method':'逐届向前验证：基线、东道主乘数与误差分位仅使用被测年之前的数据。累计至少30个正预测队次且跨3个既往届次才构造范围。东道主乘数取1988—2020可用既往主办窗口实际／基线的中位数；2028仅用于美国。',
      'backtest':{'editions':len({p['year'] for p in pairs}),'pairs':len(pairs),
        'intervalPairs':len(checked),'zeroActualPairs':sum(p['actual']==0 for p in pairs),
        'coldStartPairs':len(cold),'coldStartBreakthroughs':sum(p['actual']>0 for p in cold),
        'warmupPairs':sum(p['ratio'] is not None and p['lo10'] is None for p in pairs),
        'coverage80':round(sum(p['lo10']<=p['actual']<=p['hi90'] for p in checked)/len(checked),4),
        'coverageIQR':round(sum(p['inIQR'] for p in checked)/len(checked),4),
        'q10':q10,'q25':q25,'q75':q75,'q90':q90,
        'mae':round(float(np.mean(errors)),3),
        'wape':round(sum(errors)/sum(p['actual'] for p in pairs),4),
        'validation':validation,'scheme':'past-only-rolling','ratio':'actual/prediction'},
      'benchmarks':forecast_benchmarks(totals,pairs),
      'sample':{'participants2024':sum(2024 in c for c in totals.values()),'candidates2028':len(rows),
        'zeroBaseline2028':sum(r['baseline']==0 for r in rows),
        'note':'仅在已实际参赛的队次上验证，不能预测未来参赛资格。零基线无法用乘法范围描述首奖，单独计数，不参与范围命中率；2028图只列预测较高的14队。'},
      'hostBoost':{'factor':round(host_factor,3),'windows':host_windows},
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
