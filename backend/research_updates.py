"""巴黎逐项分类核验及两期奖牌增量的恒等式分解。"""
from collections import Counter, defaultdict
from functools import lru_cache
import json
from pathlib import Path

from backend.country_journeys import HISTORICAL_SOURCE, PARIS_SOURCE

EXTERNAL=Path(__file__).resolve().parents[1]/'data/external'
LABELS={'M':'男子','W':'女子','X':'混合','O':'开放','MX':'混合／开放'}
PAGE_ONE={'Swimming','Marathon Swimming','Diving','Water Polo','Artistic Swimming','Archery','Athletics','Badminton','Basketball','3x3 Basketball','Boxing'}
PAGE_TWO={'Canoe Sprint','Canoe Slalom','Equestrian','Fencing','Football','Golf','Artistic Gymnastics','Rhythmic Gymnastics','Trampoline Gymnastics','Handball','Hockey','Judo','Modern Pentathlon'}
PAGE_FOUR={'Breaking','Skateboarding','Sport Climbing','Surfing'}


@lru_cache(maxsize=1)
def programme_audit():
    config=json.loads((EXTERNAL/'paris_programme_audit.json').read_text('utf-8'))
    raw=json.loads((EXTERNAL/'paris2024_medals.json').read_text('utf-8'))
    groups=defaultdict(list)
    for row in raw:groups[(row['discipline'],row['event'])].append(row)
    events=[]
    for (discipline,event),rows in sorted(groups.items()):
        codes={r['gender'] for r in rows}
        if len(codes)!=1:raise ValueError(f'同一小项性别代码不一致：{discipline}/{event}')
        code=codes.pop()
        programme='MX' if code=='X' or discipline=='Equestrian' else 'W' if discipline=='Artistic Swimming' else code
        page=1 if discipline in PAGE_ONE else 2 if discipline in PAGE_TWO or discipline.startswith('Cycling ') else 4 if discipline in PAGE_FOUR else 3
        exception=code=='O'
        note='结果表原分类与赛程栏位一致。'
        eligibility='按所列男子／女子或混合小项资格执行；结果代码不代表独立参赛者人数。'
        if discipline=='Equestrian':
            note='结果表为O开放；IOC逐项赛程第2页将马术6项归入Mixed/Open栏。'
            eligibility='男女可在同一小项竞争；开放不等于必须男女组成队伍。'
        elif discipline=='Artistic Swimming' and event=='Team':
            note='结果表为O开放；IOC赛程方案第1页仍列在女子栏。'
            eligibility='世界泳联规则允许每队最多2名男子；资格开放与赛程归栏分别展示。'
        elif code=='X':eligibility='混合小项；具体男女组成规则以各单项竞赛规程为准。'
        events.append({'id':f'{discipline}::{event}','discipline':discipline,'event':event,
          'resultCode':code,'resultLabel':LABELS[code],'programmeCode':programme,'programmeLabel':LABELS[programme],
          'programmePage':page,'exception':exception,'note':note,'eligibility':eligibility,
          'resultRows':len(rows),'resultSource':PARIS_SOURCE,'programmeSource':config['programmeUrl'],
          'eligibilitySource':config['aquaticsEligibilityUrl'] if discipline=='Artistic Swimming' and event=='Team' else None})
    counts=dict(Counter(e['programmeCode'] for e in events))
    if counts!=config['programmeCounts'] or len(events)!=329:raise ValueError('逐项分类与IOC逐项赛程汇总不守恒')
    return {**config,'events':events,'total':len(events),'resultCounts':dict(Counter(e['resultCode'] for e in events)),
      'programmeCounts':counts,'resultSource':PARIS_SOURCE,
      'mappingRule':'按 discipline＋event 去重；M/W原分类保留，X归Mixed/Open，马术O归Mixed/Open，花游Team的O对应赛程女子栏。7个O逐项标记，原代码不覆盖。'}


def growth_decomposition(index,noc,start,end):
    """对 M=P×s 做对称分解；缺席保留不可比较，不作为零奖牌。"""
    medals=index['medals']
    points=[]
    for year in (start,end):
        pool=sum(sum(counts) for counts in medals[year].values())
        counts=medals[year].get(noc)
        total=sum(counts) if counts is not None else None
        points.append({'year':year,'participated':counts is not None,'medals':total,'pool':pool,
                       'share':total/pool if total is not None and pool>0 else None})
    result={'noc':noc,'start':points[0],'end':points[1],'comparable':all(p['participated'] and p['pool']>0 for p in points),
      'basis':'颁发奖牌枚数，团体计一枚；历史代表团独立统计；1906不纳入。',
      'formula':'奖池分量＝(P₁−P₀)×(s₁＋s₀)/2；份额分量＝(s₁−s₀)×(P₁＋P₀)/2；两者之和＝M₁−M₀。',
      'interpretation':'这是两期恒等式分解，分量可为负数或小数；不识别训练、文化、主场或政策的因果作用。',
      'sources':{'historical':HISTORICAL_SOURCE,'paris':PARIS_SOURCE}}
    if not result['comparable']:
        return {**result,'delta':None,'components':None,'residual':None,'reason':'所选代表团在至少一个端点没有参赛证据；缺席与参赛零奖牌分开，暂不比较。'}
    a,b=points
    pool=(b['pool']-a['pool'])*(b['share']+a['share'])/2
    share=(b['share']-a['share'])*(b['pool']+a['pool'])/2
    delta=b['medals']-a['medals']
    return {**result,'delta':delta,'components':{'pool':pool,'share':share},'residual':delta-pool-share}
