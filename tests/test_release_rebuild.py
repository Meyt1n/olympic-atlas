import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import duckdb
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]


def test_netherlands_hockey_comparison(monkeypatch):
    monkeypatch.chdir(ROOT)
    query = (ROOT / 'scripts/netherlands_hockey.sql').read_text('utf-8')
    with duckdb.connect() as connection:
        assert connection.execute(query).fetchall() == [
            (False, 'events', 15, 6, 'NED'),
            (False, 'members', 67, 3, 'NED'),
            (True, 'events', 13, 7, 'KOR,NED'),
            (True, 'members', 32, 7, 'NED'),
        ]


def test_two_full_rebuilds_produce_the_same_statistics(tmp_path):
    work = tmp_path / 'olympic-atlas'
    for folder in ('scripts', 'backend', 'config', 'data/external'):
        shutil.copytree(ROOT / folder, work / folder, ignore=shutil.ignore_patterns('__pycache__'))

    raw = ROOT.parent / 'olympics_dataset.csv'
    target = tmp_path / raw.name
    if raw.is_file():
        shutil.copyfile(raw, target)
    else:
        # 提交包按赛题要求不含原表。CI 可用随包主样本的原始11列检验相同的重建流程。
        fields = ['player_id', 'Name', 'Sex', 'Team', 'NOC', 'Year', 'Season', 'City', 'Sport', 'Event', 'Medal']
        sample = pd.read_parquet(ROOT / 'data/processed/records.parquet', columns=fields)
        sample.to_csv(target, index=False, encoding='utf-8')

    manifests = []
    outputs = work / 'data/processed'
    for seed in ('17', '83'):
        subprocess.run(
            [sys.executable, 'scripts/analyze.py'], cwd=work, check=True,
            env={**os.environ, 'PYTHONHASHSEED': seed, 'PYTHONIOENCODING': 'utf-8'},
            stdout=subprocess.DEVNULL,
        )
        manifest = json.loads((outputs / 'build_manifest.json').read_text('utf-8'))
        manifests.append(manifest)
        assert 'performance' not in json.loads((outputs / 'atlas.json').read_text('utf-8'))
        timing = json.loads((outputs / 'query_performance.json').read_text('utf-8'))
        assert timing['equivalent'] and timing['runs']['scan']['repeats'] == 30
        assert 'data/processed/query_performance.json' not in manifest['files']

    assert manifests[0] == manifests[1]
    if raw.is_file():
        published = json.loads((ROOT / 'deliverables/manifest.json').read_text('utf-8'))
        assert manifests[0]['snapshotSha256'] == published['snapshotSha256']
