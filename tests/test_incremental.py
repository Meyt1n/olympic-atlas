"""Cross-source arithmetic and censored follow-up observations."""
import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from backend.app import app
from backend.country_journeys import first_medal_followup
from scripts.snapshot_manifest import verify_snapshots, validate_versions

ROOT=Path(__file__).resolve().parents[1]
client=TestClient(app)


def test_award_supply_explains_every_result():
    result=client.get('/api/award-supply').json()
    assert (result['eventCount'],result['baseline'],result['total'],result['residual'])==(329,987,1044,0)
    assert result['counts']=={'gold':329,'silver':330,'bronze':385}
    categories={c['id']:c for c in result['categories']}
    assert [(categories[k]['events'],categories[k]['extra']) for k in ['double-bronze','tied-bronze','tied-silver']]==[(54,54),(3,3),(1,0)]
    assert sum(e['total'] for e in result['events'])==1044
    assert all(e['category']!='other' for e in result['events'])
    tied={e['event']:e for e in result['events'] if e['category']=='tied-bronze'}
    assert set(tied)=={"Men's Horizontal Bar","Women's High Jump","Women's Kayak Double 500m"}
    silver=next(e for e in result['events'] if e['category']=='tied-silver')
    assert silver['counts']=={'gold':1,'silver':2,'bronze':0}
    assert len(silver['podium'])==3


def test_specialization_uses_current_medal_denominators():
    profile=client.get('/api/body-profile?year=2024&noc=CHN&basis=official').json()
    sports={r['sport']:r for r in profile['sports']}
    assert profile['globalTotals']=={'gold':329,'silver':330,'bronze':385,'total':1044}
    assert sports['Swimming']['specialization']['total']==pytest.approx((12/91)/(111/1044))
    assert sports['Diving']['specialization']['total']==pytest.approx((11/91)/(24/1044))
    assert sports['Diving']['specialization']['gold']==pytest.approx((8/40)/(8/329))
    assert sports['Cricket']['specialization']['total'] is None
    zero=client.get('/api/body-profile?year=2024&noc=LIE&basis=official').json()
    assert all(r['specialization']['total'] is None for r in zero['sports'])
    history=client.get('/api/body-profile?year=1988&noc=CHN&basis=records').json()
    assert history['globalTotals'] is None
    assert all(r['specialization'] is None for r in history['sports'])


def test_followup_uses_actual_participations_and_never_invents_future():
    teams={r['noc']:r for r in client.get('/api/country-journeys').json()['teams']}
    for noc,totals in [('FIJ',[2,1]),('KOS',[2,2])]:
        f=teams[noc]['followup']
        assert [r['year'] for r in f['participations']]==[2020,2024]
        assert [r['total'] for r in f['participations']]==totals
        assert f['complete'] and f['awardedAgain']
    assert teams['LCA']['followup']['observed']==0
    assert teams['LCA']['followup']['awardedAgain'] is None
    sm=teams['SMR']['followup']
    assert sm['observed']==1 and sm['participations'][0]['total']==0 and not sm['complete']
    assert sm['awardedAgain'] is None
    for t in teams.values():
        assert all(p['year']<=2024 for p in t['followup']['participations'])


def test_absence_zero_and_censoring_stay_separate():
    p=lambda medals: {'medals':medals,'recordNoc':'ABC'}
    f=first_medal_followup([2008,2012,2016,2020,2024],[p([1,0,0]),None,p([0,0,0]),None,p([0,0,1])],2008)
    assert f['absentYears']==[2012,2020]
    assert [r['total'] for r in f['participations']]==[0,1]
    assert f['complete'] and f['awardedAgain']
    assert first_medal_followup([2024],[p([0,0,0])],None)['status']=='no-first-medal'


def test_snapshot_version_and_fingerprints_are_reproducible(tmp_path):
    assert verify_snapshots()['version']==validate_versions()['meta']['version']
    from scripts.release_documents import verify_deliverables
    assert verify_deliverables()['version']==validate_versions()['meta']['version']
    processed=tmp_path/'data/processed'
    processed.mkdir(parents=True)
    (processed/'atlas.json').write_text(json.dumps({'meta':{'version':'one'}}))
    (processed/'deep.json').write_text(json.dumps({'version':'two'}))
    with pytest.raises(ValueError,match='版本不一致'):
        validate_versions(tmp_path)
