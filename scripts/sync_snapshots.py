"""Rebuild dependent analysis and its manifest without replacing raw data."""
from pathlib import Path
import sys
import json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts.deep_analysis import build_deep_analysis
from scripts.snapshot_manifest import write_manifest

if __name__=='__main__':
    build_deep_analysis(verbose=False)
    manifest=write_manifest()
    print(json.dumps({'version':manifest['version'],'outputs':len(manifest['files']),
                      'externalInputs':len(manifest['inputs'])},ensure_ascii=False))
