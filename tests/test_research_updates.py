from copy import deepcopy
import csv
import io
import math
import pytest
from fastapi.testclient import TestClient
from backend.app import app, medal_indexes
from backend.research_updates import growth_decomposition
from scripts.deep_analysis import baseline_before, rolling_forecast, forecast_benchmarks

client=TestClient(app)


def test_benchmark_uses_same_pairs_and_previous_actual_participation():
    totals={'ABC':{2000:10,2004:0,2012:20,2016:5}}
    pairs=[{'noc':'ABC','year':2012,'actual':20,'prediction':5,'baseline':5},
           {'noc':'ABC','year':2016,'actual':5,'prediction':15,'baseline':15}]
    result=forecast_benchmarks(totals,pairs)
    all_rows=result['rows'][0]
    assert all_rows['pairs']==2
    assert all_rows['modelMAE']==12.5
    assert all_rows['lastEditionMAE']==17.5  # 2012沿用2004的0，不能把2008缺席补零或用未来值。
    changed=deepcopy(totals);changed['ABC'][2024]=99999
    assert forecast_benchmarks(changed,pairs)==result


def test_rolling_forecast_never_uses_later_results():
    years=list(range(1960,2028,4))
    totals={f'C{i}':{year:(i+3)*(j%4+1) for j,year in enumerate(years)} for i in range(16)}
    original=rolling_forecast(totals,years)
    changed=deepcopy(totals)
    for counts in changed.values():counts[2024]=99999
    revised=rolling_forecast(changed,years)
    assert [p for p in original if p['year']<2024]==[p for p in revised if p['year']<2024]
    for a,b in zip(original,revised):
        if a['year']==2024:
            assert all(a[k]==b[k] for k in ['prediction','lo10','hi90','calibrationPairs','trainingLastYear'])
        assert a['trainingLastYear'] is None or a['trainingLastYear']<a['year']
        assert a['ratio']==pytest.approx(a['actual']/a['prediction'])
    assert any(p['lo10'] is not None for p in original)


def test_zero_medals_are_observations_but_absence_is_not():
    data={'ABC':{2000:10,2004:0,2012:20,2016:0}}
    assert baseline_before(data,'ABC',2016)==pytest.approx((10+0*2+20*3)/6)
    assert baseline_before(data,'ABC',2004) is None
    pairs=rolling_forecast(data,[2000,2004,2008,2012,2016])
    assert [p['year'] for p in pairs]==[2012,2016]
    assert pairs[-1]['actual']==0 and pairs[-1]['ratio']==0
    assert rolling_forecast({'ZERO':{2000:0,2004:0,2008:1}},[2000,2004,2008])[0]['ratio'] is None


def test_paris_audit_keeps_all_events_and_source_categories():
    a=client.get('/api/paris-programme-audit').json()
    assert len(a['events'])==a['total']==329
    assert len({r['id'] for r in a['events']})==329
    assert a['resultCounts']=={'M':157,'W':151,'X':14,'O':7}
    assert a['programmeCounts']=={'M':157,'W':152,'MX':20}
    assert sum(r['exception'] for r in a['events'])==7
    team=next(r for r in a['events'] if r['discipline']=='Artistic Swimming' and r['event']=='Team')
    assert (team['resultCode'],team['programmeCode'],team['programmePage'])==('O','W',1)
    assert '2名男子' in team['eligibility'] and 'worldaquatics.com' in team['eligibilitySource']
    equestrian=[r for r in a['events'] if r['discipline']=='Equestrian']
    assert len(equestrian)==6 and all(r['resultCode']=='O' and r['programmeCode']=='MX' for r in equestrian)
    assert all(r['programmePage'] in [1,2,3,4] for r in a['events'])
    assert '不能' in a['unresolved']
    response=client.get('/api/paris-programme-audit.csv')
    exported=list(csv.DictReader(io.StringIO(response.content.decode('utf-8-sig'))))
    assert len(exported)==329 and exported[0]['programmeSource'].startswith('https://')


@pytest.mark.parametrize('noc,start,end,delta,pool,share',[
    ('CHN',2000,2024,33,8.7593,24.2407),
    ('FRA',2020,2024,31,-1.6534,32.6534),
    ('CHN',2020,2024,2,-3.0523,5.0523),
])
def test_growth_components_conserve_real_medal_change(noc,start,end,delta,pool,share):
    response=client.get('/api/medal-growth',params={'noc':noc,'start':start,'end':end})
    assert response.status_code==200
    d=response.json()
    assert d['comparable'] and d['delta']==delta
    assert d['components']['pool']==pytest.approx(pool,abs=.0001)
    assert d['components']['share']==pytest.approx(share,abs=.0001)
    assert abs(d['residual'])<1e-10
    assert sum(d['components'].values())==pytest.approx(delta)


def test_growth_zero_attendance_absence_and_invalid_requests():
    zero=client.get('/api/medal-growth?noc=LCA&start=2000&end=2024').json()
    assert zero['comparable'] and zero['start']['medals']==0 and zero['end']['medals']==2
    absent=client.get('/api/medal-growth?noc=AIN&start=2020&end=2024').json()
    assert absent['comparable'] is False and absent['delta'] is None and absent['components'] is None
    for query in ['noc=FAKE','start=2024&end=2024','start=2024&end=2000','start=1906','end=2028']:
        assert client.get('/api/medal-growth?'+query).status_code==422
    # 所有真实参赛端点：分量相加守恒，且历史NOC不借用继承国家数据。
    index=medal_indexes()
    for noc in index['medals'][2024]:
        d=growth_decomposition(index,noc,2020,2024)
        if d['comparable']:
            assert all(math.isfinite(v) for v in d['components'].values())
            assert sum(d['components'].values())==pytest.approx(d['delta'],abs=1e-10)
    assert growth_decomposition(index,'URS',2000,2024)['comparable'] is False
