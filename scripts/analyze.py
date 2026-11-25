"""从原始 CSV 到清洗数据、分析快照和研究证据的一键管道。"""
from pathlib import Path
import sys
import json
import hashlib
import time
import statistics
import numpy as np
import pandas as pd
import duckdb

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.rules import (group_sport, fine_sport, SPORT_NAMES, COUNTRIES, CORE, FOCUS,
                           GENERIC, NO_ECONOMY, WB_OVERRIDES)
from scripts.dynasties import continue_dynasties
OUT = ROOT / 'data' / 'processed'
EXT = ROOT / 'data' / 'external'

def records(frame):
    return json.loads(frame.to_json(orient='records', force_ascii=False, double_precision=6))

def metrics(counts):
    values = np.array(list(counts.values()), dtype=float)
    if values.sum() == 0: return {'breadth':0,'effective':None,'hhi':None,'topShare':None}
    shares = values / values.sum()
    hhi = float((shares**2).sum())
    return {'breadth':int((values > 0).sum()), 'effective':round(1/hhi, 4),
            'hhi':round(hhi, 6), 'topShare':round(float(shares.max()),6)}

def frame_metrics(frame, field='sport_group'):
    return metrics(frame.groupby(field).size().to_dict())

def build():
    OUT.mkdir(parents=True, exist_ok=True)
    rawpath = ROOT.parent / 'olympics_dataset.csv'
    raw = pd.read_csv(rawpath)
    original_cols = raw.columns.tolist()
    raw['record_id'] = np.arange(1, len(raw)+1)
    raw['sport_group'] = [group_sport(s,e) for s,e in zip(raw.Sport,raw.Event)]
    raw['sport_fine'] = [fine_sport(s,e) for s,e in zip(raw.Sport,raw.Event)]
    raw['generic_event'] = raw.Event.isin(GENERIC)
    raw['suspect_duplicate'] = raw.duplicated(subset=[c for c in original_cols if c!='player_id'],keep=False)
    raw['compound_sport'] = raw.Sport.str.contains(',',regex=False)
    raw['normalization_rule'] = np.where(raw.Sport.eq(raw.sport_group),'identity','sport-map-v1')
    raw['medalled'] = raw.Medal.ne('No medal')
    raw['is_female'] = raw.Sex.eq('F')
    # 不删除疑似重复：艺术竞赛多作品和姓名冲突无法仅凭这些列可靠消歧。
    clean = raw[raw.Year.ne(1906)].copy()
    clean.to_parquet(OUT/'records.parquet',index=False)
    years = sorted(int(x) for x in clean.Year.unique())
    total_by_year = clean.groupby('Year').size()
    medal = clean[clean.medalled]
    medal_by_year = medal.groupby('Year').size()
    timeline = []
    for year, block in clean.groupby('Year'):
        winners=block[block.medalled]
        counts=winners.groupby('NOC').size().sort_values(ascending=False)
        timeline.append({'year':int(year),'records':len(block),'femaleRecords':int(block.is_female.sum()),
          'femaleShare':float(block.is_female.mean()),'nocs':int(block.NOC.nunique()),
          'winnerNocs':int(winners.NOC.nunique()),'medalRecords':len(winners),
          'groups':int(block.sport_group.nunique()),'top5Share':float(counts.head(5).sum()/len(winners)),
          'cities':' / '.join(sorted(block.City.unique()))})

    # 国家×届次统计，存在参赛记录且0奖牌的情况保留为0；未参赛不生成伪记录。
    cy = clean.groupby(['Year','NOC']).agg(records=('record_id','size'),femaleRecords=('is_female','sum'),medalRecords=('medalled','sum')).reset_index()

    # 夺牌概率稀释：每届获奖行占参赛行比例，以及平均每个获奖席位对应的竞争行数。
    dilution=[{'year':int(year),'records':int(total_by_year[year]),'medalRecords':int(medal_by_year[year]),
      'medalShare':float(medal_by_year[year]/total_by_year[year]),'rowsPerAward':float(total_by_year[year]/medal_by_year[year])}
      for year in years]

    # 小项连冠链：同一小项在连续实际届次中由同一代表团夺金；团体与并列金按 Year+Event 收敛为一个结果。
    gold_events = medal[medal.Medal.eq('Gold') & medal.Event.str.contains("Men's|Women's",regex=True)].drop_duplicates(['Year','Event'])
    year_index={year:i for i,year in enumerate(years)}
    chains=[];current=None
    for row in gold_events.sort_values(['Event','Year']).itertuples():
        idx=year_index[row.Year]
        if current and row.Event==current['event'] and row.NOC==current['noc'] and idx==current['lastIdx']+1:
            current['wins'].append(int(row.Year));current['lastIdx']=idx
        else:
            if current and len(current['wins'])>=6:chains.append(current)
            current={'noc':row.NOC,'event':row.Event,'sport':row.sport_group,'wins':[int(row.Year)],'lastIdx':idx}
    if current and len(current['wins'])>=6:chains.append(current)
    chains.sort(key=lambda c:(-len(c['wins']),-c['wins'][-1]))
    dynasties=[{'noc':c['noc'],'event':c['event'],'sport':c['sport'],'start':c['wins'][0],'end':c['wins'][-1],
      'editions':len(c['wins']),'wins':c['wins']} for c in chains[:12]]
    dynasties=continue_dynasties(dynasties,years)

    # 奖牌守望者：曾获奖、巴黎仍在场，但已连续多届无奖；空窗期内的实际参赛届数单独给出，不把缺席当作失败。
    last_medal=medal.groupby('NOC').Year.max()
    watchlist=[]
    for noc in last_medal.index:
        if noc not in clean[clean.Year.eq(2024)].NOC.unique() or last_medal[noc]>=2024:continue
        gap_years=[y for y in years if y>last_medal[noc]]
        attended=int(((clean.NOC.eq(noc))&(clean.Year.isin(gap_years))).groupby(clean.Year).any().sum())
        watchlist.append({'noc':noc,'lastMedalYear':int(last_medal[noc]),'gapEditions':len(gap_years),
          'attendedInGap':attended,'stillWaiting':False})
    watchlist.sort(key=lambda w:(-w['gapEditions'],-w['attendedInGap']))
    watchlist=watchlist[:12]

    # 参赛效率：2024 各队参赛行与获奖行的关系，附史上最拥挤的领奖台（团体成员行数）。
    cy24=clean[clean.Year.eq(2024)].groupby('NOC').agg(rows=('record_id','size'),medalRows=('medalled','sum'))
    efficiency={'scatter':[{'noc':noc,'rows':int(r.rows),'medalRows':int(r.medalRows),'rate':round(float(r.medalRows/r.rows),4)}
                for noc,r in cy24.iterrows()],
      'crowdedPodiums':[{'year':int(y),'sport':s,'event':e,'rows':int(n)}
                for (y,s,e),n in medal[medal.Medal.eq('Gold')].groupby(['Year','sport_group','Event']).size()
                .sort_values(ascending=False).head(6).items()]}

    # 姓名陷阱：跨届跨度超过40年不可能是同一人；届数多且跨度可疑的作为反例展示，真实多朝元老单独核验。
    names_frame=clean.groupby(['Name','NOC']).agg(editions=('Year','nunique'),first=('Year','min'),last=('Year','max'),
      sports=('sport_group',lambda s:list(s.unique())),medalRows=('medalled','sum')).reset_index()
    names_frame['span']=names_frame['last']-names_frame['first']
    impossible=names_frame[names_frame.span.gt(40)]
    suspects=names_frame[names_frame.editions.ge(6)&names_frame.span.gt(40)].sort_values(['editions','span'],ascending=False)
    def case(name,noc):
        row=names_frame[(names_frame.Name.eq(name))&(names_frame.NOC.eq(noc))]
        if row.empty:return None
        r=row.iloc[0]
        return {'name':name,'noc':noc,'editions':int(r.editions),'first':int(r.first),'last':int(r.last),'span':int(r.span),
          'sports':r.sports[:4],'medalRows':int(r.medalRows),'verdict':'likely-merged' if r.span>40 else 'plausible'}
    name_traps={'impossibleCount':int(len(impossible)),'impossibleEditions8':int(impossible.editions.ge(8).sum()),
      'suspects':[{'name':r.Name,'noc':r.NOC,'editions':int(r.editions),'first':int(r.first),'last':int(r.last),
        'span':int(r.span),'sports':r.sports[:3]} for r in suspects.head(8).itertuples(index=False)],
      'cases':[c for c in [case('John Jr.','USA'),case('Ian Millar','CAN'),case('Michael Ii','USA')] if c]}

    # 地缘断层：1980/1984 抵制潮的缺席名单；假设合并苏联一脉与美国的获奖行对比。
    boycotts=[]
    for y in (1980,1984):
        before=set(clean[clean.Year.eq(y-4)].NOC);after=set(clean[clean.Year.eq(y+4)].NOC);during=set(clean[clean.Year.eq(y)].NOC)
        absent=sorted((before&after)-during)
        boycotts.append({'year':y,'participating':len(during),'absent':len(absent),'absentList':absent[:20],
          'absentTotal':len(absent)})
    medal_counts=medal.groupby('NOC').size()
    soviet_line=int(sum(medal_counts.get(c,0) for c in ['URS','EUN','RUS','ROC']))
    geopolitics={'boycotts':boycotts,
      'mergeHypothesis':{'usaRecords':int(medal_counts.get('USA',0)),'sovietLineRecords':soviet_line,
        'members':['URS','EUN','RUS','ROC'],
        'note':'获奖记录口径的假设合并，仅供与同口径美国对照；不改变任何官方口径榜单。'}}
    cm = clean.pivot_table(index=['Year','NOC'],columns='Medal',values='record_id',aggfunc='count',fill_value=0).reset_index()
    cy=cy.merge(cm,on=['Year','NOC'])
    female_medal=medal.groupby(['Year','NOC']).is_female.sum()
    cy['femaleMedalRecords']=[int(female_medal.get((r.Year,r.NOC),0)) for r in cy.itertuples()]
    cy['femaleShare']=cy.femaleRecords/cy.records
    cy['share']=[float(r.medalRecords/medal_by_year[r.Year]) for r in cy.itertuples()]
    cy['femaleMedalShare']=np.where(cy.medalRecords>0,cy.femaleMedalRecords/cy.medalRecords,np.nan)

    # 使用计数聚合表计算，空间远小于原始明细。
    comp=medal.groupby(['Year','NOC','sport_group']).size().rename('count').reset_index()
    structures=[]
    for (year,noc), b in comp.groupby(['Year','NOC']):
        structures.append({'year':int(year),'noc':noc,**metrics(dict(zip(b.sport_group,b['count'])))})
    flow=clean.groupby(['Year','sport_group']).size().rename('count').reset_index()
    mapping=raw.groupby(['Sport','sport_group','normalization_rule']).size().rename('records').reset_index()
    records(mapping)
    mapping.to_csv(OUT/'sport_mapping.csv',index=False,encoding='utf-8-sig')

    # 新数据源为小项获奖实体/队伍粒度，与原始成员记录独立。
    official=pd.read_json(EXT/'paris2024_medals.json')
    official['sport_group']=[group_sport(s,e) for s,e in zip(official.discipline,official.event)]
    om=official.groupby(['country_code','medal_code']).size().unstack(fill_value=0).reset_index()
    om=om.rename(columns={'country_code':'noc',1:'gold',2:'silver',3:'bronze'})
    om['total']=om[['gold','silver','bronze']].sum(axis=1)
    om=om.sort_values(['gold','silver','bronze','noc'],ascending=[False,False,False,True])
    # 同金银铜共享榜位，避免把字母序伪装为成绩排序。
    om['rank']=[1+int(((om.gold>r.gold)|((om.gold==r.gold)&(om.silver>r.silver))|((om.gold==r.gold)&(om.silver==r.silver)&(om.bronze>r.bronze))).sum()) for r in om.itertuples()]
    official_comp=official.groupby(['country_code','sport_group']).size().rename('count').reset_index().rename(columns={'country_code':'noc'})
    official_structures=[{'noc':noc,**metrics(dict(zip(b.sport_group,b['count'])))} for noc,b in official_comp.groupby('noc')]

    # 身份名称保留原NOC，现代常用中文名仅展示。
    names={str(n):COUNTRIES.get(str(n), str(b.Team.mode().iloc[0])) for n,b in clean.groupby('NOC')}

    quality=[]
    def check(key,title,value,unit,decision,code,examples=None):
        quality.append({'id':key,'title':title,'value':int(value),'unit':unit,'decision':decision,'code':code,'examples':examples or []})
    example_cols=['record_id','Year','Name','NOC','Sport','Event','Medal']
    check('missing','空值',raw[original_cols].isna().sum().sum(),'个','无空值，但仍需检查语义、身份和统计单位。','raw[original_cols].isna().sum().sum()')
    check('duplicates','排除 ID 后疑似重复',raw.duplicated(subset=[c for c in original_cols if c!='player_id']).sum(),'条','保留并标记；艺术竞赛可能记录不同作品，不直接去重。','raw.duplicated(subset=columns_without_player_id).sum()',records(raw[raw.suspect_duplicate][example_cols].head(5)))
    id_names=raw.groupby('player_id').Name.nunique()
    check('identity','对应多个姓名的 ID',(id_names>1).sum(),'个','不做跨届个人追踪；使用稳定 record_id 追溯原始行。',"raw.groupby('player_id').Name.nunique().gt(1).sum()",records(raw[raw.player_id.eq(0)][example_cols].head(6)))
    check('sport','原始体育大类取值',raw.Sport.nunique(),'种','按 sport-map-v1 归一为研究项目组；保留原值，不等同于 IOC 官方大项。',"raw.Sport.nunique()")
    check('compound','逗号拼接体育大类',raw.compound_sport.sum(),'条','同组归并；自行车/铁人三项根据 Event 分辨，不拆行重复计数。',"raw.Sport.str.contains(',', regex=False).sum()",records(raw[raw.compound_sport][example_cols].head(5)))
    check('generic','近两届泛化小项标签',raw[raw.Year.isin([2020,2024])].generic_event.sum(),'条','按大类研究；不通过 Event 文本去重伪造官方小项数。',"raw[raw.Year.isin([2020,2024])].Event.isin(GENERIC).sum()",records(raw[raw.generic_event][example_cols].tail(5)))
    check('1906','1906 年届间记录',raw.Year.eq(1906).sum(),'条','主分析排除；原始文件保留。',"raw.Year.eq(1906).sum()")
    check('dualcity','1956 年举办城市',raw[raw.Year.eq(1956)].City.nunique(),'个','Melbourne 与 Stockholm 归于同一届，城市信息保留。',"raw[raw.Year.eq(1956)].City.nunique()")
    sex_conflict=((raw.Event.str.contains(r"\bWomen's\b",regex=True)&raw.Sex.eq('M'))|(raw.Event.str.contains(r"\bMen's\b",regex=True)&raw.Sex.eq('F')))
    check('sex','小项文本与 Sex 冲突候选',sex_conflict.sum(),'条','只标记文本候选，不自动更改性别；混合项目单列。',"Women's + Sex=M, or Men's + Sex=F",records(raw[sex_conflict][example_cols].head(5)))
    naive=raw[(raw.Year.eq(2024))&raw.NOC.eq('USA')&raw.Medal.eq('Gold')].drop_duplicates(['Year','NOC','Sport','Event','Medal'])
    check('naive','机械去重所得美国金牌组数',len(naive),'组','独立结果表为40金；39组反例说明不能用机械去重复原官方榜。',"USA_gold_2024.drop_duplicates(['Year','NOC','Sport','Event','Medal'])")
    raw_pairs={(r.NOC,r.sport_group) for r in comp[comp.Year.eq(2024)].itertuples()}
    missing_pairs=[r for r in records(official_comp) if (r['noc'],r['sport_group']) not in raw_pairs]
    check('external-gap','外部核验发现的获奖项目组缺口',len(missing_pairs),'组','2024 美国与德国的铁人三项获奖组在 CSV 中缺失；不回填虚构成员记录，独立结果表单独展示。',"official_pairs - csv_medal_pairs",[{'record_id':'外部','Year':2024,'Name':'获奖实体/队伍','NOC':r['noc'],'Sport':r['sport_group'],'Event':'独立结果表存在，CSV获奖组缺失','Medal':str(r['count'])+'枚'} for r in missing_pairs])

    # 两届共同项目的精确中点分解，权重分别在共同项目内重新归一。
    decompositions=[]
    for noc in FOCUS:
        blocks=[]
        for year in [2016,2024]:
            b=clean[(clean.NOC.eq(noc))&clean.Year.eq(year)]
            t=b.groupby('sport_group').agg(count=('record_id','size'),female=('is_female','sum'))
            blocks.append((b,t))
        common=blocks[0][1].index.intersection(blocks[1][1].index)
        a,b=blocks[0][1].loc[common],blocks[1][1].loc[common]
        if len(common)==0: continue
        wa=a['count']/a['count'].sum();wb=b['count']/b['count'].sum()
        fa=a.female/a['count'];fb=b.female/b['count']
        structure=float(((wb-wa)*(fa+fb)/2).sum());within=float(((wa+wb)/2*(fb-fa)).sum())
        delta=float(b.female.sum()/b['count'].sum()-a.female.sum()/a['count'].sum())
        decompositions.append({'noc':noc,'structure':structure,'within':within,'delta':delta,
          'coverage2016':float(a['count'].sum()/len(blocks[0][0])), 'coverage2024':float(b['count'].sum()/len(blocks[1][0])),
          'groups':len(common),'residual':delta-structure-within})

    # 最近新增/附加项目，只描述已观察到的分布。
    opportunity=[]
    for sport in ['Skateboarding','Sport Climbing','Surfing','Breaking','Karate']:
        for year in [2020,2024]:
            b=clean[(clean.Year.eq(year))&clean.sport_group.eq(sport)]
            if b.empty:continue
            o=official[official.sport_group.eq(sport)] if year==2024 else None
            opportunity.append({'year':year,'sport':sport,'records':len(b),'nocs':int(b.NOC.nunique()),
             'medalRecords':int(b.medalled.sum()),'winnerNocs':int(b[b.medalled].NOC.nunique()),
             'officialMedals':None if o is None else len(o),
             'winners':[] if o is None else records(o.groupby('country_code').size().rename('count').reset_index().rename(columns={'country_code':'noc'}).sort_values('count',ascending=False))})

    # 项目分组与口径敏感性：同一届官方口径使人次效应可见。
    sensitivity=[]
    for noc in FOCUS:
        b=medal[medal.Year.eq(2024)&medal.NOC.eq(noc)]
        o=official[official.country_code.eq(noc)]
        sensitivity.append({'noc':noc,'recordsGrouped':frame_metrics(b),'recordsFine':frame_metrics(b,'sport_fine'),
          'officialGrouped':frame_metrics(o),'officialFine':frame_metrics(o,'discipline')})

    # 外部经济数据可选，但成功获取时真实入库，不制造替代值。
    economy=[];economy_unmatched=[]
    if (EXT/'wb_population.json').exists() and (EXT/'wb_gdp.json').exists():
        countries=json.loads((EXT/'wb_countries.json').read_text(encoding='utf-8'))[1]
        valid={c['id']:c for c in countries if c['region']['id']!='NA'}
        pop={x['countryiso3code']:x['value'] for x in json.loads((EXT/'wb_population.json').read_text(encoding='utf-8'))[1]}
        gdp={x['countryiso3code']:x['value'] for x in json.loads((EXT/'wb_gdp.json').read_text(encoding='utf-8'))[1]}
        medals_dict=om.set_index('noc').total.to_dict()
        for noc in sorted(clean[clean.Year.eq(2024)].NOC.unique()):
            iso=WB_OVERRIDES.get(noc,noc)
            if noc in NO_ECONOMY or iso not in valid or not pop.get(iso) or not gdp.get(iso):
                economy_unmatched.append(noc);continue
            economy.append({'noc':noc,'iso3':iso,'population':pop[iso],'gdp':gdp[iso],
                            'gdpPerCapita':gdp[iso]/pop[iso], 'medals':int(medals_dict.get(noc,0)),
                            'perMillion':medals_dict.get(noc,0)/pop[iso]*1e6})

    # 运动员年龄对照（可选外部快照）：数据就位时按外部奖牌行计算，缺失时保持 null，不回填替代值。
    demographics=None
    apath=EXT/'athlete_events.json'
    if apath.exists():
        athletes=json.loads(apath.read_text(encoding='utf-8'))
        frame=pd.DataFrame(athletes['rows'],columns=athletes['columns'])
        frame=frame.dropna(subset=['age'])
        frame['age']=frame.age.astype(float)
        alias_map={**ALIASES}
        frame['sport_group']=[alias_map.get(s,s) for s in frame.sport]
        def stat(block):
            q1,median,q3=block.age.quantile([.25,.5,.75]).tolist()
            lo,hi=block.age.quantile([.1,.9]).tolist()
            young=block.sort_values(['age','name']).iloc[0];old=block.sort_values(['age','name'],ascending=[False,True]).iloc[0]
            return {'n':len(block),
              'median':round(median,1),'q1':round(q1,1),'q3':round(q3,1),'p10':round(lo,1),'p90':round(hi,1),
              'youngest':{'age':float(young.age),'name':young['name'],'noc':young.noc,'event':young.event},
              'oldest':{'age':float(old.age),'name':old['name'],'noc':old.noc,'event':old.event}}
        editions=[]
        for year,block in frame.groupby('year'):
            s=stat(block);s['year']=int(year);editions.append(s)
        editions.sort(key=lambda s:s['year'])
        sports=[]
        for sport in ['Gymnastics','Shooting','Equestrian','Athletics','Swimming','Diving']:
            points=[]
            for year,block in frame[frame.sport_group.eq(sport)].groupby('year'):
                if len(block)>=8:
                    points.append({'year':int(year),'n':len(block),'median':round(block.age.median(),1)})
            if points:sports.append({'sport':sport,'points':points})
        demographics={'unit':'外部数据集的运动员×小项奖牌行（团体成员分别计入），1896–2016夏季；不代表独立运动员人数',
          'rows':len(frame),'editions':editions,'sports':sports,
          'columns':athletes['columns'],'sourceUrl':athletes['url']}

    sources=json.loads((EXT/'manifest.json').read_text(encoding='utf-8')) if (EXT/'manifest.json').exists() else []
    sources.insert(0,{'id':'original','publisher':'Stefany De Oliveira / Kaggle；Nitish Sharma；Petro Ivaniuk',
      'url':'https://www.kaggle.com/datasets/stefanydeoliveira/summer-olympics-medals-1896-2024',
      'license':'CC BY-NC-SA 4.0（赛题声明）','retrieved':'课程提供原始文件','sha256':hashlib.sha256(rawpath.read_bytes()).hexdigest()})
    version=json.loads((ROOT/'config/release.json').read_text('utf-8'))['version']
    data={'meta':{'title':'百年奥运 · 机会与版图','version':version,'rawRows':len(raw),'rows':len(clean),'rawMedalRecords':int(raw.medalled.sum()),
      'years':years,'names':names,'sports':SPORT_NAMES,'core':CORE,'focus':FOCUS,'excluded1906':int(raw.Year.eq(1906).sum()),
      'basis':'运动员参赛记录；主分析排除1906；研究项目组；疑似重复保留标记',
      'officialBasis':'法国体育主管部门巴黎2024小项获奖实体/队伍表；团体计一项',
      'femaleBasis':'女性参赛记录 / 全部参赛记录，非独立运动员人数占比',
      'ageBasis':None if demographics is None else '运动员年龄来自 Kaggle 120年数据集（heesoo37，plotly/datasets 镜像）；1896–2016 夏季奖牌行，团体成员分别计入，与课程记录未做行级合并',
      'economyCoverage':{'matched':len(economy),'total':int(clean[clean.Year.eq(2024)].NOC.nunique()),'unmatched':economy_unmatched},
      'normalization':'sport-map-v1；体操/自行车/皮划艇等跨期合并为研究项目组'},
      'timeline':timeline,'countryYears':records(cy.rename(columns={'Year':'year','NOC':'noc','Gold':'gold','Silver':'silver','Bronze':'bronze'}).drop(columns=['No medal'],errors='ignore')),
      'dilution':dilution,'dynasties':dynasties,'watchlist':watchlist,'efficiency':efficiency,
      'nameTraps':name_traps,'geopolitics':geopolitics,
      'compositions':records(comp.rename(columns={'Year':'year','NOC':'noc','sport_group':'sport'})),
      'structures':structures,'flow':records(flow.rename(columns={'Year':'year','sport_group':'sport'})),
      'official':records(om),'officialCompositions':records(official_comp.rename(columns={'sport_group':'sport'})),
      'officialStructures':official_structures,'quality':quality,'mapping':records(mapping),'decompositions':decompositions,
      'sensitivity':sensitivity,'opportunity':opportunity,'economy':economy,'sources':sources,'demographics':demographics}
    data['womenEventSnapshots']=[{'year':y,'count':int(clean[clean.Year.eq(y)&clean.Event.str.contains("Women's",regex=False)].Event.nunique())} for y in [1900,1984,2000,2016]]

    # DuckDB 保存明细与常用汇总；API参数化查询。
    con=duckdb.connect(str(OUT/'atlas.duckdb'))
    con.register('clean_frame',clean)
    con.execute('CREATE OR REPLACE TABLE records AS SELECT * FROM clean_frame')
    con.register('agg_frame',comp)
    con.execute('CREATE OR REPLACE TABLE medal_aggregate AS SELECT * FROM agg_frame')
    timings={}
    expected=None
    for label,table,expr in [('scan','records',"count(*)"),('aggregate','medal_aggregate','sum(count)')]:
        samples=[]
        for _ in range(30):
            start=time.perf_counter()
            extra=" AND Medal <> 'No medal'" if label=='scan' else ''
            result=con.execute(f'SELECT sport_group,{expr} FROM {table} WHERE Year=2024 AND NOC=?{extra} GROUP BY sport_group ORDER BY sport_group',['USA']).fetchall()
            samples.append((time.perf_counter()-start)*1000)
        if expected is None:expected=result
        assert result==expected,'预聚合结果与明细不一致'
        timings[label]={'firstMs':round(samples[0],3),'medianMs':round(statistics.median(samples[1:]),3),'repeats':len(samples),'rows':int(con.execute(f'SELECT count(*) FROM {table}').fetchone()[0])}
    con.close()
    performance={'runs':timings,'equivalent':True,'environment':'本机 DuckDB，首次计时不保证操作系统冷缓存；其余为同连接重复查询中位数','query':'2024 / USA / 各项目组获奖记录','rawBytes':rawpath.stat().st_size}
    # 耗时随机器和负载变化，单独保存；答卷锁定的统计快照只包含分析结果。
    (OUT/'query_performance.json').write_text(json.dumps(performance,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
    save=OUT/'atlas.json'
    save.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8')
    (OUT/'quality.json').write_text(json.dumps(quality,ensure_ascii=False,indent=2),encoding='utf-8')
    (OUT/'sensitivity.json').write_text(json.dumps(sensitivity,ensure_ascii=False,indent=2),encoding='utf-8')
    cy.to_csv(OUT/'country_year.csv',index=False,encoding='utf-8-sig')
    (OUT/'build_manifest.json').write_text(json.dumps({'rawSha256':sources[0]['sha256'],'version':data['meta']['version'],'rows':len(clean),'snapshotBytes':save.stat().st_size,'snapshotSha256':hashlib.sha256(save.read_bytes()).hexdigest()},indent=2),encoding='utf-8')
    print(json.dumps({'rows':len(clean),'years':len(years),'officialMedals':len(official),'economyRows':len(economy),
      'dynasties':len(dynasties),'watchlist':len(watchlist),'nameTraps':name_traps['impossibleCount'],
      'demographics':None if demographics is None else {'rows':demographics['rows'],'editions':len(demographics['editions'])},
      'snapshotBytes':save.stat().st_size,'sensitivity':sensitivity,'decomposition':decompositions,'performance':performance},ensure_ascii=False))

if __name__=='__main__':
    build()
    from deep_analysis import build_deep_analysis
    build_deep_analysis(verbose=False)
    from scripts.snapshot_manifest import write_manifest
    write_manifest()
