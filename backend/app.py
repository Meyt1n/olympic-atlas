from pathlib import Path
from functools import lru_cache
from contextlib import asynccontextmanager
import json
import io
import csv
import duckdb
from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.gzip import GZipMiddleware
from backend.body_atlas import body_meta,body_profile
from backend.country_journeys import PARIS_SOURCE, build_country_journeys
from backend.edition_lens import edition_lens, medal_index, medal_ledger, paris_medal_groups
from backend.olympic_stories import olympic_stories,paris_athletics
from backend.paris_medals import paris_medal_index
from backend.award_supply import award_supply
from backend.research_updates import programme_audit, growth_decomposition
from scripts.snapshot_manifest import verify_snapshots

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data'/'processed'
@asynccontextmanager
async def lifespan(app):
    verify_snapshots()
    yield

app=FastAPI(title='百年奥运分析 API',version='1.0.0',description='记录口径与独立政府结果表分离；主分析排除1906。',lifespan=lifespan)
app.add_middleware(GZipMiddleware,minimum_size=1000)

@lru_cache(maxsize=1)
def atlas():
    data=json.loads((DATA/'atlas.json').read_text(encoding='utf-8'))
    # API 延续原有字段。旧快照自带计时；新快照的独立测量为可选数据。
    try:
        data['performance']=json.loads((DATA/'query_performance.json').read_text(encoding='utf-8'))
    except (FileNotFoundError, UnicodeDecodeError, json.JSONDecodeError):
        pass
    return data

@app.get('/api/health')
def health():
    d=atlas()
    return {'status':'ok','version':d['meta']['version'],'rows':d['meta']['rows']}

@app.get('/api/award-supply')
def award_supply_api():
    return {**award_supply(), 'version':atlas()['meta']['version']}

@app.get('/api/atlas')
def bundle():
    return atlas()

@app.get('/api/rankings')
def rankings(year:int=2024,basis:str=Query('records',pattern='^(records|official)$'),metric:str=Query('total',pattern='^(total|gold)$')):
    d=atlas()
    if year not in d['meta']['years']: raise HTTPException(422,'该届次不在主分析范围中')
    if basis=='official':
        if year!=2024:raise HTTPException(422,'独立政府结果表仅覆盖2024年')
        rows=[r.copy() for r in d['official']]
        key='total' if metric=='total' else 'gold'
    else:
        rows=[r.copy() for r in d['countryYears'] if r['year']==year]
        key='medalRecords' if metric=='total' else 'gold'
    rows.sort(key=lambda r:(-r[key],r['noc']))
    return {'basis':basis,'metric':metric,'year':year,'data':rows,'version':d['meta']['version']}

@app.get('/api/countries/{noc}')
def country(noc:str):
    d=atlas()
    if noc not in d['meta']['names']:raise HTTPException(404,'未知代表团')
    return {'noc':noc,'name':d['meta']['names'][noc],
            'timeline':[r for r in d['countryYears'] if r['noc']==noc],
            'composition':[r for r in d['compositions'] if r['noc']==noc],
            'basis':d['meta']['basis']}

@app.get('/api/records')
def details(year:int=2024,noc:str|None=None,issue:str|None=Query(None,pattern='^(generic|compound|duplicate)$'),offset:int=Query(0,ge=0),limit:int=Query(30,ge=1,le=200),sport:str|None=None,city:str|None=None,name:str|None=None,medal:str|None=Query(None,pattern='^(Gold|Silver|Bronze|awarded)$')):
    clauses=['Year=?'];params:list=[year]
    if year not in atlas()['meta']['years']:raise HTTPException(422,'不支持该届次')
    if noc:
        clauses.append('NOC=?');params.append(noc)
    if sport:
        if sport not in atlas()['meta']['sports']:raise HTTPException(422,'未知研究项目')
        clauses.append('sport_group=?');params.append(sport)
    if city:
        clauses.append('City=?');params.append(city)
    if name:
        clauses.append('Name=?');params.append(name)
    if medal == 'awarded':
        clauses.append('medalled')
    elif medal:
        clauses.append('Medal=?');params.append(medal)
    if issue:clauses.append({'generic':'generic_event','compound':'compound_sport','duplicate':'suspect_duplicate'}[issue])
    where=' AND '.join(clauses)
    with duckdb.connect(str(DATA/'atlas.duckdb'),read_only=True) as con:
        count=con.execute(f'SELECT count(*) FROM records WHERE {where}',params).fetchone()[0]
        cursor=con.execute(f'SELECT record_id,player_id,Name,Sex,NOC,Year,City,Sport,sport_group,Event,Medal FROM records WHERE {where} ORDER BY record_id LIMIT ? OFFSET ?',params+[limit,offset])
        columns=[c[0] for c in cursor.description]
        rows=[dict(zip(columns,r)) for r in cursor.fetchall()]
    return {'total':count,'offset':offset,'limit':limit,'data':rows}

@app.get('/api/download/{kind}')
def download(kind:str):
    files={'analysis':'atlas.json','deep':'deep.json','country-year':'country_year.csv','mapping':'sport_mapping.csv','quality':'quality.json','sensitivity':'sensitivity.json'}
    if kind not in files:raise HTTPException(404,'没有此导出文件')
    return FileResponse(DATA/files[kind],filename=files[kind])

@app.get('/api/sources')
def sources():return atlas()['sources']

@app.get('/api/team')
def team():
    return json.loads((ROOT/'config'/'team.json').read_text(encoding='utf-8'))

@app.get('/api/body-meta')
def body_metadata():
    return body_meta()

@app.get('/api/body-profile')
def body_profile_api(year:int=2024,noc:str='CHN',basis:str=Query('official',pattern='^(records|official)$')):
    if year not in atlas()['meta']['years']:raise HTTPException(422,'该届次不在主分析范围中')
    if noc not in atlas()['meta']['names']:raise HTTPException(404,'未知代表团')
    if basis=='official' and year!=2024:raise HTTPException(422,'政府奖牌口径仅覆盖2024；历史请选获奖记录')
    return {**body_profile(year,noc,basis), 'version':atlas()['meta']['version']}

@app.get('/api/country-journeys')
@lru_cache(maxsize=1)
def country_journeys():
    return {**build_country_journeys(atlas()), 'version':atlas()['meta']['version']}

@lru_cache(maxsize=1)
def medal_indexes():
    return medal_index(atlas(), country_journeys())

@app.get('/api/medal-ledger')
@lru_cache(maxsize=120)
def medal_ledger_api(year: int = 2024, scope: str = Query('edition', pattern='^(edition|cumulative)$'),
                     basis: str = Query('medals', pattern='^(records|medals)$'),
                     metric: str = Query('gold', pattern='^(total|gold)$')):
    if year not in atlas()['meta']['years']:
        raise HTTPException(422, '该届次不在主分析范围中')
    return medal_ledger(medal_indexes(), year, scope, basis, metric)

@app.get('/api/edition-lens')
@lru_cache(maxsize=1)
def edition_lens_api():
    return edition_lens(atlas(), medal_indexes(), deep()['hosts'])

@app.get('/api/paris-programme-audit')
def programme_audit_api():
    return {**programme_audit(),'version':atlas()['meta']['version']}

@app.get('/api/paris-programme-audit.csv')
def programme_audit_csv():
    fields=['discipline','event','resultCode','resultLabel','programmeCode','programmeLabel','programmePage','eligibility','note','resultSource','programmeSource','eligibilitySource']
    output=io.StringIO(newline='')
    writer=csv.DictWriter(output,fieldnames=fields,extrasaction='ignore')
    writer.writeheader();writer.writerows(programme_audit()['events'])
    return Response(('\ufeff'+output.getvalue()).encode('utf-8'),media_type='text/csv',headers={'Content-Disposition':'attachment; filename="paris-2024-programme-audit.csv"'})

@app.get('/api/medal-growth')
def medal_growth_api(noc:str='CHN',start:int=2000,end:int=2024):
    index=medal_indexes()
    if start not in index['medals'] or end not in index['medals'] or start>=end:
        raise HTTPException(422,'请选择两个实际举办的夏奥届次，起始届次须早于结束届次')
    if not any(noc in entries for entries in index['medals'].values()):
        raise HTTPException(422,'未知代表团；历史代表团请使用其独立代码')
    return {**growth_decomposition(index,noc,start,end),'version':atlas()['meta']['version']}

@app.get('/api/paris-medal-groups')
def paris_medal_groups_api(noc: str):
    if noc not in medal_indexes()['medals'][2024]:
        raise HTTPException(404, '未知巴黎代表团')
    return {'noc': noc, 'data': paris_medal_groups(noc), 'source': PARIS_SOURCE}

@app.get('/api/paris-sport-podium')
def paris_sport_podium(sport: str):
    if sport not in atlas()['meta']['sports']:
        raise HTTPException(422, '未知研究项目')
    _, pool, podiums = paris_medal_index()
    return {'sport': sport, 'pool': pool.get(sport), 'data': podiums.get(sport, []), 'source': PARIS_SOURCE}

@app.get('/api/paris-athletics')
def paris_athletics_api():
    return paris_athletics()

@app.get('/api/olympic-stories')
def olympic_stories_api():
    return olympic_stories()

@app.get('/api/athlete-archive')
@lru_cache(maxsize=1)
def athlete_archive():
    return json.loads((ROOT / 'config/athlete_archive.json').read_text(encoding='utf-8'))

@app.get('/api/deep')
@lru_cache(maxsize=1)
def deep():
    return json.loads((DATA/'deep.json').read_text(encoding='utf-8'))

@lru_cache(maxsize=32)
def gender_projects(year:int):
    with duckdb.connect(str(DATA/'atlas.duckdb'),read_only=True) as con:
        rows=con.execute('SELECT NOC,sport_group,count(*),sum(CASE WHEN Sex=\'F\' THEN 1 ELSE 0 END) FROM records WHERE Year=? GROUP BY NOC,sport_group ORDER BY NOC,sport_group',[year]).fetchall()
    return [{'noc':n,'sport':s,'records':c,'female':f} for n,s,c,f in rows]

@app.get('/api/gender-projects')
def gender_projects_api(year:int=2024):
    if year not in atlas()['meta']['years']:raise HTTPException(422,'不支持该届次')
    return {'year':year,'basis':atlas()['meta']['femaleBasis'],'data':gender_projects(year)}

@app.get('/api/taxonomy')
@lru_cache(maxsize=1)
def taxonomy():
    with duckdb.connect(str(DATA/'atlas.duckdb'),read_only=True) as con:
        rows=con.execute('SELECT Year,count(DISTINCT Sport),count(DISTINCT sport_group) FROM records GROUP BY Year ORDER BY Year').fetchall()
    return [{'year':y,'raw':r,'normalized':n} for y,r,n in rows]

DIST=ROOT/'frontend'/'dist'
if (DIST/'assets').exists():app.mount('/assets',StaticFiles(directory=str(DIST/'assets')),name='assets')
if (DIST/'media').exists():app.mount('/media',StaticFiles(directory=str(DIST/'media')),name='media')

@app.get('/')
@app.get('/medals',include_in_schema=False)
@app.get('/countries',include_in_schema=False)
@app.get('/women',include_in_schema=False)
@app.get('/sports',include_in_schema=False)
@app.get('/insights',include_in_schema=False)
@app.get('/methods',include_in_schema=False)
def index():
    if not (DIST/'index.html').exists():raise HTTPException(503,'请先构建前端：cd frontend; npm run build')
    return FileResponse(DIST/'index.html')
