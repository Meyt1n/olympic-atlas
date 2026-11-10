"""Fingerprint the complete analysis snapshot and its external inputs."""
from pathlib import Path
import hashlib
import json

ROOT=Path(__file__).resolve().parents[1]
OUTPUTS=['atlas.json','deep.json','records.parquet','quality.json','sensitivity.json','country_year.csv','sport_mapping.csv']


def fingerprint(path):
    return {'bytes':path.stat().st_size, 'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}


def validate_versions(root=ROOT):
    data=root/'data/processed'
    atlas=json.loads((data/'atlas.json').read_text('utf-8'))
    deep=json.loads((data/'deep.json').read_text('utf-8'))
    if atlas['meta']['version'] != deep['version']:
        raise ValueError('分析快照版本不一致；请先运行 python scripts/sync_snapshots.py，再启动服务。')
    release=root/'config/release.json'
    if release.exists() and json.loads(release.read_text('utf-8'))['version']!=atlas['meta']['version']:
        raise ValueError('提交版本与网站快照版本不一致；请运行 python scripts/sync_snapshots.py。')
    return atlas


def write_manifest(root=ROOT):
    atlas=validate_versions(root)
    files={}
    inputs={}
    for name in OUTPUTS:
        path=root/'data/processed'/name
        if path.suffix in {'.json','.csv'}:
            # 衍生文本统一LF；外部原始响应由.gitattributes保留其原字节。
            raw=path.read_bytes()
            normalized=raw.replace(b'\r\n',b'\n')
            if raw!=normalized:path.write_bytes(normalized)
        files[path.relative_to(root).as_posix()]=fingerprint(path)
    for path in sorted((root/'data/external').iterdir()):
        if path.is_file() and path.suffix in {'.json','.csv'}:
            inputs[path.relative_to(root).as_posix()]=fingerprint(path)
    previous=json.loads((root/'data/processed/build_manifest.json').read_text('utf-8'))
    manifest={'schemaVersion':2,'version':atlas['meta']['version'],'rawSha256':previous['rawSha256'],
              'rows':atlas['meta']['rows'],'snapshotBytes':files['data/processed/atlas.json']['bytes'],
              'snapshotSha256':files['data/processed/atlas.json']['sha256'],'files':files,'inputs':inputs}
    (root/'data/processed/build_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8')
    return manifest


def verify_snapshots(root=ROOT):
    atlas=validate_versions(root)
    manifest=json.loads((root/'data/processed/build_manifest.json').read_text('utf-8'))
    if manifest.get('schemaVersion') != 2 or manifest['version'] != atlas['meta']['version']:
        raise ValueError('快照清单需要更新；请运行 python scripts/sync_snapshots.py。')
    for name, expected in {**manifest['files'],**manifest['inputs']}.items():
        path=root/name
        if not path.is_file() or fingerprint(path) != expected:
            raise ValueError(f'快照与清单不一致：{name}。请重新生成分析快照并更新清单。')
    return manifest
