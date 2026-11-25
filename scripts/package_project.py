"""Create a source-and-snapshot release that starts without the original CSV."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse
import hashlib
import json
import tempfile
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from scripts.snapshot_manifest import verify_snapshots
from scripts.release_documents import DOCUMENT, PDF, POSTER_PDF, POSTER_PPTX, verify_deliverables

EXCLUDED={'.venv','node_modules','.local','.git','.pytest_cache','__pycache__','.ruff_cache','.mypy_cache'}


def release_files(root=ROOT):
    for file in sorted(root.rglob('*')):
        if not file.is_file():
            continue
        rel=file.relative_to(root)
        if any(part in EXCLUDED for part in rel.parts):
            continue
        if rel.parts[:2]==('frontend','dist') or (rel.parts[0]=='artifacts' and rel.parts[1:2]!=('illustrations',)):
            continue
        if file.suffix in {'.duckdb','.wal','.webm','.pyc','.log','.pid','.zip','.pem','.key'}:
            continue
        if file.name.startswith('.env') and file.name!='.env.example':
            continue
        if file.name in {'olympics_dataset.csv','analysis-run.json','Thumbs.db','.DS_Store'}:
            continue
        yield file,rel


def package(output,root=ROOT):
    manifest=verify_snapshots(root)
    documents=verify_deliverables(root)
    files=list(release_files(root))
    inventory={rel.as_posix():hashlib.sha256(file.read_bytes()).hexdigest() for file,rel in files}
    required={'data/processed/records.parquet','data/processed/atlas.json','data/processed/deep.json','requirements.lock.txt',
              'config/release.json','deliverables/manifest.json',DOCUMENT,PDF,POSTER_PDF,POSTER_PPTX,
              'docs/数据质量与口径说明书.md','scripts/plot_medal_trajectories.py','scripts/netherlands_hockey.sql',
              'frontend/src/components/CountryMapLens.vue',
              'frontend/public/media/vitruvian-body.webp','docs/images/pages/body-atlas.png','scripts/build_frontend.ps1',
              'frontend/src/medalRace.ts','frontend/public/media/flags/manifest.json'}
    if not required.issubset(inventory):
        raise ValueError(f'提交包缺少文件：{sorted(required-inventory.keys())}')
    output=Path(output).resolve()
    output.parent.mkdir(parents=True,exist_ok=True)
    # 在目标目录完成写入和核验后再替换上一次的提交包。
    with tempfile.TemporaryDirectory(dir=output.parent) as staging:
        candidate=Path(staging)/output.name
        with ZipFile(candidate,'w',ZIP_DEFLATED,compresslevel=6) as archive:
            for file,rel in files:
                archive.write(file,Path('olympic-atlas')/rel)
            archive.writestr('olympic-atlas/RELEASE_MANIFEST.json',json.dumps({
                'version':manifest['version'],'files':inventory,'deliverables':documents,
                'start':'Windows: setup.ps1 then start.ps1; macOS/Linux: see README',
            },ensure_ascii=False,indent=2))
        with ZipFile(candidate) as archive:
            for name,expected in inventory.items():
                if hashlib.sha256(archive.read('olympic-atlas/'+name)).hexdigest()!=expected:
                    raise ValueError(f'压缩包内文件与清单不一致：{name}')
        candidate.replace(output)
    return {'file':str(output),'version':manifest['version'],'files':len(files),'bytes':output.stat().st_size}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT.parent/'百年奥运_项目提交包.zip')
    print(json.dumps(package(parser.parse_args().output),ensure_ascii=False))
