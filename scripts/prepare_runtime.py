"""用仓库内的Parquet与聚合快照准备运行数据库，无需重传原始CSV。"""
from pathlib import Path
import argparse
import json
import subprocess
import sys
import duckdb
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts.snapshot_manifest import verify_snapshots

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data/processed'

def prepare(output:Path|None=None)->dict:
    required=[DATA/name for name in ['records.parquet','atlas.json','deep.json']]
    if not all(p.exists() for p in required):
        raw=ROOT.parent/'olympics_dataset.csv'
        if not raw.exists():
            raise FileNotFoundError('缺少仓库数据快照。请完整克隆仓库，或将原始olympics_dataset.csv放在项目上一级目录后运行scripts/analyze.py。')
        subprocess.run([sys.executable,str(ROOT/'scripts/analyze.py')],check=True)
    verify_snapshots()
    atlas=json.loads((DATA/'atlas.json').read_text(encoding='utf-8'))
    db=output or DATA/'atlas.duckdb'
    db.parent.mkdir(parents=True,exist_ok=True)
    # 输出目录可指定，便于验证全新环境，不影响正在运行的本地服务。
    with duckdb.connect(str(db)) as con:
        con.execute('BEGIN TRANSACTION')
        try:
            con.execute('CREATE OR REPLACE TABLE records AS SELECT * FROM read_parquet(?)',[str(DATA/'records.parquet')])
            count=con.execute('SELECT count(*) FROM records').fetchone()[0]
            if count!=atlas['meta']['rows']:raise ValueError('Parquet行数与分析快照不一致')
            con.execute("""CREATE OR REPLACE TABLE medal_aggregate AS
                SELECT Year,NOC,sport_group,count(*) AS count FROM records
                WHERE Medal <> 'No medal' GROUP BY Year,NOC,sport_group""")
            actual=con.execute('SELECT sum(count) FROM medal_aggregate').fetchone()[0]
            if actual!=sum(r['count'] for r in atlas['compositions']):raise ValueError('获奖记录与聚合结果不一致')
            con.execute('COMMIT')
        except Exception:
            con.execute('ROLLBACK')
            raise
    return {'status':'ready','rows':count,'medalRecords':actual,'database':str(db)}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,help='可选的数据库输出位置')
    print(json.dumps(prepare(parser.parse_args().output),ensure_ascii=False))
