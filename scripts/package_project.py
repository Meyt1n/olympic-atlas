from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json

ROOT=Path(__file__).resolve().parents[1]
target=ROOT.parent/'百年奥运_项目首版.zip'
excluded={'.venv','node_modules','.local','.git','.pytest_cache','__pycache__'}
count=0
with ZipFile(target,'w',ZIP_DEFLATED,compresslevel=6) as archive:
    for file in sorted(ROOT.rglob('*')):
        if not file.is_file():continue
        rel=file.relative_to(ROOT)
        if any(p in excluded for p in rel.parts):continue
        if rel.parts[:2]==('artifacts','qa'):continue
        if file.suffix in {'.parquet','.duckdb','.webm','.pyc','.log'}:continue
        if file.name.endswith('_download.zip'):continue
        archive.write(file,Path('olympic-atlas')/rel)
        count+=1
print(json.dumps({'file':str(target),'files':count,'bytes':target.stat().st_size},ensure_ascii=False))
