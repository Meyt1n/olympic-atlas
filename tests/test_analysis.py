import json
from pathlib import Path
import pandas as pd
from fastapi.testclient import TestClient
from backend.app import app
from backend.rules import group_sport

ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'data/processed/atlas.json').read_text(encoding='utf-8'))
client=TestClient(app)

def test_totals_and_conservation():
    assert D['meta']['rows']==250832
    assert sum(r['records'] for r in D['timeline'])==250832
    assert sum(r['count'] for r in D['flow'])==250832
    assert sum(r['medalRecords'] for r in D['timeline'])==sum(r['count'] for r in D['compositions'])
    assert 1906 not in D['meta']['years']
    for year in D['meta']['years']:
        assert sum(r['count'] for r in D['flow'] if r['year']==year)==next(r['records'] for r in D['timeline'] if r['year']==year)

def test_independent_official_results():
    us=next(r for r in D['official'] if r['noc']=='USA')
    cn=next(r for r in D['official'] if r['noc']=='CHN')
    assert (us['gold'],us['silver'],us['bronze'],us['total'])==(40,44,42,126)
    assert (cn['gold'],cn['silver'],cn['bronze'],cn['total'])==(40,27,24,91)
    assert sum(r['total'] for r in D['official'])==1044
    assert sum(r['count'] for r in D['officialCompositions'])==1044

def test_female_denominators_and_decomposition():
    r=next(r for r in D['timeline'] if r['year']==2024)
    assert (r['femaleRecords'],r['records'])==(7312,14892)
    for item in D['decompositions']:
        assert abs(item['delta']-item['within']-item['structure'])<1e-10
        assert 0<item['coverage2016']<=1 and 0<item['coverage2024']<=1

def test_sparse_identity_and_unresolved_data_are_not_erased():
    q={r['id']:r for r in D['quality']}
    assert q['duplicates']['value']==1466
    assert q['identity']['value']==12883
    assert q['external-gap']['value']==2
    assert q['naive']['value']==39
    frame=pd.read_parquet(ROOT/'data/processed/records.parquet')
    assert len(frame)==frame.record_id.nunique()
    assert frame.suspect_duplicate.any()
    assert not frame.sport_group.eq('Unresolved').any()

def test_sport_normalization_does_not_duplicate_records():
    assert group_sport('Cycling Road, Triathlon',"Women's Individual")=='Triathlon'
    assert group_sport('Cycling Road, Triathlon',"Women's Individual Time Trial")=='Cycling'
    assert group_sport('Marathon Swimming, Swimming',"Men's 10km")=='Swimming'
    assert group_sport('Artistic Gymnastics')==group_sport('Gymnastics')

def test_insight_survives_source_and_grouping_check():
    c=next(r for r in D['sensitivity'] if r['noc']=='CHN')
    u=next(r for r in D['sensitivity'] if r['noc']=='USA')
    for key in ['recordsGrouped','recordsFine','officialGrouped','officialFine']:
        assert c[key]['effective']>u[key]['effective']
        assert c[key]['breadth']<u[key]['breadth']

def test_api_filtering_and_unsupported_basis():
    assert client.get('/api/health').json()['rows']==250832
    assert client.get('/api/rankings?year=2016&basis=official').status_code==422
    assert client.get('/api/rankings?year=1906').status_code==422
    assert client.get('/api/records?year=2024&issue=compound').json()['total']==89
    page1=client.get('/api/records?year=2024&issue=compound&limit=15').json()['data']
    page2=client.get('/api/records?year=2024&issue=compound&limit=15&offset=15').json()['data']
    assert not ({r['record_id'] for r in page1}&{r['record_id'] for r in page2})
    assert client.get('/api/records?limit=100000').status_code==422
    assert client.get('/api/records?noc=%27%20OR%201%3D1--').json()['total']==0

def test_economic_join_keeps_zero_medal_samples():
    assert len(D['economy'])>150
    assert any(r['medals']==0 for r in D['economy'])
    assert all(r['population']>0 and r['gdp']>0 for r in D['economy'])
    assert all(r['noc'] not in {'AIN','EOR','ROC','URS'} for r in D['economy'])

def test_gender_project_and_taxonomy_aggregation():
    rows=client.get('/api/gender-projects?year=2024').json()['data']
    assert sum(r['records'] for r in rows)==14892
    assert sum(r['female'] for r in rows)==7312
    assert client.get('/api/gender-projects?year=1906').status_code==422
    history=client.get('/api/taxonomy').json()
    assert len(history)==30
    assert all(r['normalized']<=r['raw'] for r in history)

def test_deep_analysis_preserves_zero_medals_and_overlap_properties():
    from scripts.deep_analysis import overlap
    deep=client.get('/api/deep').json()
    assert len(deep['entries'])==206
    assert sum(r['medals']==0 for r in deep['entries'])==114
    assert next(r for r in deep['entries'] if r['noc']=='NGR')['records']==103
    assert sum(r['records'] for r in deep['entries'])==14892
    assert sum(r['medals'] for r in deep['entries'])==1044
    pairs={(r['a'],r['b']):r['overlap'] for r in deep['similarity']}
    for (a,b),value in pairs.items():
        assert -1e-12<=value<=1+1e-12
        assert abs(value-pairs[b,a])<1e-12
        if a==b:assert abs(value-1)<1e-12
    assert abs(pairs['GBR','NED']-0.5986425339366516)<1e-9
    assert overlap({'A':1},{'B':1})==0
    assert overlap({'A':1},{'A':20})==1
    assert overlap({}, {'A':1})==0

def test_host_counterexamples_and_retention_small_samples_are_explicit():
    deep=client.get('/api/deep').json()
    assert len(deep['hosts'])==9
    assert sum(r['hostIsPeak'] for r in deep['hosts'])==7
    assert {r['noc'] for r in deep['hosts'] if not r['hostIsPeak']}=={'GBR','BRA'}
    india=next(r for r in deep['retention'] if r['noc']=='IND' and r['first']==2016)
    assert india['before']==2 and india['smallSample']
    assert abs(india['overlap']-1/22)<1e-12

def test_body_mapping_is_complete_unique_and_does_not_duplicate_awards():
    from backend.rules import SPORT_NAMES
    meta=client.get('/api/body-meta').json()
    assert len(meta['tiles'])==53
    assert {t['sport'] for t in meta['tiles']}==set(SPORT_NAMES)
    assert len({t['sport'] for t in meta['tiles']})==len(meta['tiles'])
    assert all(t['reason'] and t['path'] and len(t['anchor'])==2 for t in meta['tiles'])
    for noc in ['CHN','USA','JPN','NGR']:
        profile=client.get('/api/body-profile',params={'year':2024,'noc':noc,'basis':'official'}).json()
        expected=next((r['total'] for r in D['official'] if r['noc']==noc),0)
        assert sum(r['total'] for r in profile['sports'])==profile['totals']['total']==expected
        assert all(r['total']==r['gold']+r['silver']+r['bronze'] for r in profile['sports'])
    assert profile['entries']==103 and profile['totals']['total']==0

def test_body_profiles_keep_absence_separate_from_zero_and_restrict_units():
    china=client.get('/api/body-profile?year=2024&noc=CHN&basis=official').json()
    sport={r['sport']:r for r in china['sports']}
    assert sport['Table Tennis']['total']==6
    assert sport['Art Competitions']['status']=='unavailable'
    assert sport['Swimming']['total']==12
    nigeria=client.get('/api/body-profile?year=2024&noc=NGR&basis=official').json()
    assert any(r['status']=='zero' for r in nigeria['sports'])
    assert any(r['status']=='absent' for r in nigeria['sports'])
    missing=client.get('/api/body-profile?year=1896&noc=CHN&basis=records').json()
    assert not missing['participated'] and missing['totals']['total']==0
    for noc,year in [('CHN',2016),('USA',1904),('GBR',2012)]:
        profile=client.get('/api/body-profile',params={'year':year,'noc':noc,'basis':'records'}).json()
        expected=next(r['medalRecords'] for r in D['countryYears'] if r['noc']==noc and r['year']==year)
        assert profile['totals']['total']==expected
    assert client.get('/api/body-profile?year=2016&basis=official').status_code==422
    assert client.get('/api/body-profile?year=1906&basis=records').status_code==422
    assert client.get('/api/body-profile?noc=INVALID').status_code==404

def test_runtime_database_can_be_rebuilt_from_repository_snapshot(tmp_path):
    import duckdb
    from scripts.prepare_runtime import prepare
    target=tmp_path/'fresh-clone.duckdb'
    result=prepare(target)
    assert result['status']=='ready' and result['rows']==250832
    with duckdb.connect(str(target),read_only=True) as con:
        assert con.execute('SELECT count(*) FROM records WHERE Year=2024 AND compound_sport').fetchone()[0]==89
        assert con.execute("SELECT sum(count) FROM medal_aggregate WHERE Year=2024 AND NOC='CHN'").fetchone()[0]==168
