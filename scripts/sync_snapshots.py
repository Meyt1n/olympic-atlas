"""Rebuild dependent analysis and its manifest without replacing raw data."""
from pathlib import Path
import sys
import json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts.deep_analysis import build_deep_analysis
from scripts.snapshot_manifest import write_manifest
from scripts.dynasties import continue_dynasties

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]
    path=root/'data/processed/atlas.json'
    atlas=json.loads(path.read_text('utf-8'))
    atlas['meta']['version']=json.loads((root/'config/release.json').read_text('utf-8'))['version']
    atlas['dynasties']=continue_dynasties(atlas['dynasties'],atlas['meta']['years'])
    manifest_sources=json.loads((root/'data/external/manifest.json').read_text('utf-8'))
    atlas['sources']=[atlas['sources'][0],*manifest_sources]
    path.write_text(json.dumps(atlas,ensure_ascii=False,separators=(',',':')),'utf-8')
    build_deep_analysis(verbose=False)
    manifest=write_manifest()
    print(json.dumps({'version':manifest['version'],'outputs':len(manifest['files']),
                      'externalInputs':len(manifest['inputs'])},ensure_ascii=False))
