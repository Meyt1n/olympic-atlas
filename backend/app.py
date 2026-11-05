from pathlib import Path
from functools import lru_cache
import json
import io
import csv
import duckdb
from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.gzip import GZipMiddleware
from backend.body_atlas import body_meta,body_profile
from backend.country_journeys import build_country_journeys
from backend.olympic_stories import olympic_stories,paris_athletics

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data'/'processed'
app=FastAPI(title='百年奥运分析 API',version='1.0.0',description='记录口径与独立政府结果表分离；主分析排除1906。')
app.add_middleware(GZipMiddleware,minimum_size=1000)

@lru_cache(maxsize=1)
def atlas():
    return json.loads((DATA/'atlas.json').read_text(encoding='utf-8'))

@app.get('/api/health')
def health():
    d=atlas()
    return {'status':'ok','version':d['meta']['version'],'rows':d['meta']['rows']}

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
def details(year:int=2024,noc:str|None=None,issue:str|None=Query(None,pattern='^(generic|compound|duplicate)$'),offset:int=Query(0,ge=0),limit:int=Query(30,ge=1,le=200),sport:str|None=None,city:str|None=None):
    clauses=['Year=?'];params:list=[year]
    if year not in atlas()['meta']['years']:raise HTTPException(422,'不支持该届次')
    if noc:
        clauses.append('NOC=?');params.append(noc)
    if sport:
        if sport not in atlas()['meta']['sports']:raise HTTPException(422,'未知研究项目')
        clauses.append('sport_group=?');params.append(sport)
    if city:
        clauses.append('City=?');params.append(city)
    if issue:clauses.append({'generic':'generic_event','compound':'compound_sport','duplicate':'suspect_duplicate'}[issue])
    where=' AND '.join(clauses)
    with duckdb.connect(str(DATA/'atlas.duckdb'),read_only=True) as con:
        count=con.execute(f'SELECT count(*) FROM records WHERE {where}',params).fetchone()[0]
        cursor=con.execute(f'SELECT record_id,Name,Sex,NOC,Year,Sport,sport_group,Event,Medal FROM records WHERE {where} ORDER BY record_id LIMIT ? OFFSET ?',params+[limit,offset])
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
    return body_profile(year,noc,basis)

@app.get('/api/country-journeys')
@lru_cache(maxsize=1)
def country_journeys():
    return build_country_journeys(atlas())

@app.get('/api/paris-athletics')
def paris_athletics_api():
    return paris_athletics()

@app.get('/api/olympic-stories')
def olympic_stories_api():
    return olympic_stories()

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
def index():
    if not (DIST/'index.html').exists():raise HTTPException(503,'请先构建前端：cd frontend; npm run build')
    return FileResponse(DIST/'index.html')
