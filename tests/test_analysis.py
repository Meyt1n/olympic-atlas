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


def test_ledger_rank_ties_and_cumulative_cutoff():
    def rows(**query):
        response = client.get('/api/medal-ledger', params=query)
        assert response.status_code == 200
        return {row['noc']: row for row in response.json()['data']}

    medals = rows(year=2024, basis='medals', metric='gold')
    records = rows(year=2024, basis='records', metric='gold')
    assert len(medals) == len(records) == 206
    assert medals['USA']['rank'] == medals['CHN']['rank'] == 1
    assert (medals['NED']['gold'], medals['NED']['rank']) == (15, 6)
    assert (records['NED']['gold'], records['NED']['rank']) == (67, 3)
    assert medals['LIE']['rank'] is None
    through_1988 = rows(year=1988, scope='cumulative')
    assert through_1988['CHN']['gold'] == 20
    assert all(code in through_1988 for code in ('URS', 'GDR', 'FRG'))
    assert client.get('/api/medal-ledger?year=1906').status_code == 422


def test_programme_supply_and_host_keep_measures_separate():
    result = client.get('/api/edition-lens').json()
    editions = {row['year']: row for row in result['editions']}
    assert list(editions) == D['meta']['years']
    assert all(row['female'] + row['male'] == row['athletes'] for row in editions.values())
    paris = editions[2024]
    assert (paris['events'], paris['eventLabels'], paris['genericRows']) == (329, 289, 3535)
    assert (paris['womenEvents'], paris['mixedEvents'], paris['female']) == (151, 22, 5300)
    assert (result['parisText']['womenEvents'], result['parisText']['mixedEvents']) == (152, 20)
    assert (editions[2000]['winners'], paris['winners'], paris['medals']) == (80, 92, 1044)
    assert all(round(editions[y]['top5Share'] * 100, 1) == 38.2 for y in (2000, 2024))
    us = next(row for row in result['hosts'] if row['year'] == 1996)['points']
    assert [row['records'] for row in us] == [224, 259, 242]
    assert [row['medals'] for row in us] == [108, 101, 93]
    assert result['hosts'][-1]['points'][-1] is None


def test_project_pool_and_raw_record_drilldown():
    profiles = client.get('/api/body-profile?year=2024&noc=CHN&basis=official').json()
    groups = {row['sport']: row for row in profiles['sports']}
    for sport, counts in [('Swimming', (12, 111)), ('Diving', (11, 24))]:
        assert (groups[sport]['total'], groups[sport]['pool']['total']) == counts
        podiums = client.get('/api/paris-sport-podium', params={'sport': sport}).json()
        assert len(podiums['data']) == counts[1]
        assert sum(row['noc'] == 'CHN' for row in podiums['data']) == counts[0]
    assert all(row['pool'] is None for row in client.get('/api/body-profile?year=2016&noc=CHN&basis=records').json()['sports'])
    groups = client.get('/api/paris-medal-groups?noc=NED').json()['data']
    hockey = next(row for row in groups if row['sport'] == 'Hockey')
    assert (hockey['records']['gold'], hockey['medals']['gold']) == (35, 2)
    assert client.get('/api/records?year=2024&noc=NED&sport=Hockey&medal=Gold').json()['total'] == 35
    same_name = client.get('/api/records', params={'year': 2024, 'noc': 'JPN', 'name': 'Yuta Watanabe'}).json()
    assert same_name['total'] == 2
    assert {(row['sport_group'], row['player_id']) for row in same_name['data']} == {
        ('Badminton', 1541614), ('Basketball', 1901954),
    }


def test_map_and_economic_join_keep_bahrain_separate_from_brunei():
    geo = client.get('/api/edition-lens').json()['medalMap']
    points = {row['noc']: row for row in geo['points']}
    assert len(points) == 204
    assert {row['noc'] for row in geo['unmapped']} == {'AIN', 'EOR'}
    assert sum(row['medals'] for row in [*geo['points'], *geo['unmapped']]) == 1044
    assert (points['BRN']['regionCode'], points['BRU']['regionCode']) == ('BHR', 'BRN')
    economy = {row['noc']: row for row in D['economy']}
    assert (economy['BRN']['iso3'], economy['BRU']['iso3']) == ('BHR', 'BRN')
    assert economy['BRN']['population'] == 1588670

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

def test_dilution_shows_medal_probability_falling_as_field_grows():
    dil={r['year']:r for r in D['dilution']}
    assert len(dil)==30
    assert round(dil[1896]['medalShare']*100,1)==37.6
    assert round(dil[2024]['medalShare']*100,1)==15.3
    assert dil[1896]['rowsPerAward']<3 and dil[2024]['rowsPerAward']>6
    assert all(r['rowsPerAward']>1 and 0<r['medalShare']<1 for r in dil.values())
    # 1952 是稀释谷底：苏联等大代表团入场推高参赛行；此后回升由奖牌供给扩张贡献，曲线不单调。
    assert dil[1952]['medalShare']==min(r['medalShare'] for r in dil.values())
    assert dil[1896]['medalShare']>dil[1952]['medalShare']

def test_dynasty_chains_stay_within_held_editions_and_gender_events():
    dyn=D['dynasties']
    assert 10<=len(dyn)<=12
    years=set(D['meta']['years'])
    for chain in dyn:
        assert chain['editions']==len(chain['wins'])>=6
        assert all(year in years for year in chain['wins'])
        assert chain['wins']==sorted(chain['wins'])
        if chain['continuations']:
            assert chain['end']==chain['verifiedThrough']==2024 and chain['editions']==10
            assert [r['year'] for r in chain['continuations']]==[2020,2024]
            assert all(r['url'].startswith('https://') for r in chain['continuations'])
        else:
            assert chain['end']<=2016 and chain['verifiedThrough']==2016
    top=dyn[0]
    assert (top['noc'],top['event'],top['start'],top['end'],top['editions'])==(
        'USA',"Athletics Men's Pole Vault",1896,1968,16)
    assert any(c['noc']=='KEN' and c['editions']==9 and 'Steeplechase' in c['event'] for c in dyn)
    assert any(c['noc']=='HUN' and 'Sabre' in c['event'] and c['editions']==9 for c in dyn)
    assert any(c['noc']=='CHN' and 'Diving' in c['event'] and c['editions']==10 for c in dyn)
    assert any(c['noc']=='KOR' and 'Archery' in c['event'] and c['editions']==10 for c in dyn)
    assert sum(bool(c['continuations']) for c in dyn)==3

def test_forecast_is_transparent_baseline_with_backtested_interval():
    deep=client.get('/api/deep').json()
    fc=deep['forecast2028']
    assert fc['backtest']['pairs']>1000 and fc['backtest']['editions']>=25
    assert fc['nominalCoverage']==.8 and fc['quantiles']==[.1,.9]
    assert fc['backtest']['scheme']=='past-only-rolling'
    assert fc['backtest']['ratio']=='actual/prediction'
    assert fc['backtest']['zeroActualPairs']>0 and fc['backtest']['coldStartPairs']>0
    assert 0<fc['backtest']['coverage80']<=1
    assert 0<fc['backtest']['coverageIQR']<1
    assert fc['backtest']['q10']<fc['backtest']['q25']<1<fc['backtest']['q75']<fc['backtest']['q90']
    assert fc['hostBoost']['factor']>1 and fc['hostBoost']['windows']==9
    rows=fc['rows']
    assert len(rows)>=12
    usa=next(r for r in rows if r['noc']=='USA')
    assert usa['hostBoost'] is True and usa['prediction']>usa['baseline']
    for row in rows:
        assert row['lo10']<=row['baseline']<=row['hi90'] or row['hostBoost']
        assert row['lo10']<row['prediction']<row['hi90']
        assert not row['hostBoost'] or row['noc']=='USA'
    assert [r['noc'] for r in rows[:3]]==['USA','CHN','GBR']
    assert 'forecast2028' in deep['definitions']

def test_demographics_is_optional_and_self_describing():
    dem=D.get('demographics')
    if dem is None:
        assert D['meta']['ageBasis'] is None
        return
    assert D['meta']['ageBasis'] and 'heesoo37' in D['meta']['ageBasis']
    assert dem['rows']>10000
    for edition in dem['editions']:
        assert edition['q1']<=edition['median']<=edition['q3']
        assert edition['p10']<=edition['median']<=edition['p90']
        assert edition['youngest']['age']<=edition['median']<=edition['oldest']['age']
    for sport in dem['sports']:
        assert sport['points'] and all(p['n']>=8 for p in sport['points'])

def test_watchlist_counts_only_gaps_with_actual_editions():
    watch={r['noc']:r for r in D['watchlist']}
    assert len(watch)==12
    monaco=watch['MON']
    assert (monaco['lastMedalYear'],monaco['gapEditions'])==(1924,23)
    assert monaco['attendedInGap']<=monaco['gapEditions'] and monaco['attendedInGap']>0
    for row in watch.values():
        assert row['lastMedalYear']<2024 and 0<row['attendedInGap']<=row['gapEditions']

def test_efficiency_scatter_and_crowded_podiums():
    eff=D['efficiency']
    rows={r['noc']:r for r in eff['scatter']}
    assert len(rows)==206
    assert (rows['PRK']['rows'],rows['PRK']['medalRows'])==(18,8)
    fiji=rows['FIJ']
    assert (fiji['rows'],fiji['medalRows'])==(36,14)
    assert round(fiji['rate'],4)==round(14/36,4)
    for r in eff['scatter']:
        assert 0<=r['medalRows']<=r['rows'] and 0<=r['rate']<=1
    top=eff['crowdedPodiums'][0]
    assert (top['year'],top['sport'],top['rows'])==(1908,'Gymnastics',38)
    assert all(p['rows']>=1 for p in eff['crowdedPodiums'])

def test_name_traps_flag_impossible_spans_and_keep_verified_cases():
    traps=D['nameTraps']
    assert traps['impossibleCount']>250 and traps['impossibleEditions8']>10
    cases={c['name']:c for c in traps['cases']}
    john=cases['John Jr.']
    assert (john['noc'],john['editions'],john['span'],john['verdict'])==('USA',20,100,'likely-merged')
    millar=cases['Ian Millar']
    assert (millar['editions'],millar['span'],millar['verdict'])==(10,40,'plausible')
    assert millar['sports']==['Equestrian']
    phelps=cases['Michael Ii']
    assert phelps['medalRows']>20 and phelps['sports']==['Swimming']
    for s in traps['suspects']:
        assert s['span']>40 and s['editions']>=6

def test_boycotts_absence_and_merge_hypothesis_are_self_describing():
    geo=D['geopolitics']
    boycotts={b['year']:b for b in geo['boycotts']}
    assert boycotts[1980]['participating']==80 and boycotts[1980]['absent']>boycotts[1984]['absent']
    assert 'FRG' in boycotts[1980]['absentList'] and 'URS' in boycotts[1984]['absentList']
    assert all(len(b['absentList'])==min(20,b['absentTotal']) for b in boycotts.values())
    assert boycotts[1984]['absent']>0 and len(boycotts[1980]['absentList'])<=20
    merge=geo['mergeHypothesis']
    assert merge['members']==['URS','EUN','RUS','ROC']
    assert 0<merge['sovietLineRecords']<merge['usaRecords']
    assert merge['usaRecords']>5000 and merge['sovietLineRecords']>3000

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


def test_country_journeys_use_medals_and_distinguish_no_entry_from_no_medal():
    data = client.get('/api/country-journeys').json()
    years = data['years']
    teams = {row['noc']: row for row in data['teams']}
    assert len(teams) == 232 and len(years) == 30
    assert not {1906, 1916, 1940, 1944, 2028}.intersection(years)
    assert all(len(row['points']) == len(years) for row in teams.values())

    china = teams['CHN']
    assert (china['debut'], china['firstMedal'], china['firstMedalEdition']) == (1932, 1984, 5)
    assert china['points'][years.index(1896)] is None
    assert china['points'][years.index(1932)]['medals'] == [0, 0, 0]
    assert china['points'][years.index(1984)]['medals'] == [15, 8, 9]
    assert china['points'][-1]['medals'] == [40, 27, 24]
    assert sum(sum(row['points'][-1]['medals']) for row in teams.values() if row['points'][-1]) == 1044

    assert sum(teams['SWE']['points'][years.index(1956)]['medals']) == 19
    assert teams['LBN']['debut'] == 1948 and teams['LBN']['firstMedal'] == 1952
    assert teams['SAM']['firstMedal'] == 2008 and teams['SAM']['points'][years.index(2008)]['medals'] == [0, 1, 0]
    assert teams['EOR']['debut'] == 2016 and teams['EOR']['firstMedalEdition'] == 3
    assert teams['MIX']['points'][0]['records'] is None

    firsts = {row['noc']: row['firstMedalEdition'] for row in teams.values() if not row['special'] and row['firstMedal'] == 2024}
    assert firsts == {'ALB': 10, 'CPV': 8, 'DMA': 8, 'LCA': 8}
    zero = [row for row in teams.values() if row['points'][-1] and not sum(row['points'][-1]['medals'])]
    assert len(zero) == 114 and sum(row['firstMedal'] is None for row in zero) == 64


def test_paris_athletics_drilldown_keeps_every_podium_and_event():
    data = client.get('/api/paris-athletics').json()
    events = data['events']
    assert len(events) == len({row['event'] for row in events}) == 48
    assert sum(len(row['podium']) for row in events) == 145
    for noc, expected in [('KEN', (9, 2, 0, 0, 0)), ('JAM', (2, 0, 2, 2, 0))]:
        counts = tuple(sum(medal['noc'] == noc for event in events if event['family'] == family['id'] for medal in event['podium']) for family in data['families'])
        assert counts == expected


def test_venue_records_and_programme_metadata_match_sources():
    stories = client.get('/api/olympic-stories').json()
    assert [len(row['men']) + len(row['women']) for row in stories['weightlifting']] == [15, 14, 10]
    assert stories['cricket']['futureYear'] == 2028 and stories['cricket']['records'] == 24
    assert [(row['year'], row['records'], row['teams']) for row in stories['venues']] == [
        (1956, 298, 29), (2008, 340, 42), (2024, 48, 21)
    ]
    results = client.get('/api/records', params={'year': 1956, 'sport': 'Equestrian', 'city': 'Stockholm', 'limit': 15}).json()
    assert results['total'] == 298 and len(results['data']) == 15
    assert all(row['Year'] == 1956 and row['sport_group'] == 'Equestrian' for row in results['data'])
    assert client.get('/api/records?year=1956&sport=Equestrian&city=Paris').json()['total'] == 0
    assert client.get('/api/records?year=1956&sport=not-a-sport').status_code == 422
