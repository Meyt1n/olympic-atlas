"""打包前核对已渲染答卷与网站版本，避免把旧Word/PDF装入新运行包。"""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
DOCUMENT='deliverables/数说奥运_答卷_百年奥运.docx'
PDF='deliverables/数说奥运_答卷_百年奥运.pdf'


def verify_deliverables(root=ROOT):
    release=json.loads((root/'config/release.json').read_text('utf-8'))
    snapshot=json.loads((root/'data/processed/build_manifest.json').read_text('utf-8'))
    manifest=json.loads((root/'deliverables/manifest.json').read_text('utf-8'))
    if not release['version']==snapshot['version']==manifest['version']:
        raise ValueError('网站、配置与答卷版本不一致，请先同步交付材料')
    if manifest['snapshotSha256']!=snapshot['snapshotSha256']:
        raise ValueError('答卷对应的分析快照已改变，请重新核对数字与图表')
    if set(manifest['files'])!={DOCUMENT,PDF}:
        raise ValueError('当前答卷清单必须包含Word与PDF')
    for name,expected in manifest['files'].items():
        path=root/name
        if not path.is_file() or expected['bytes']!=path.stat().st_size or sha256(path.read_bytes()).hexdigest()!=expected['sha256']:
            raise ValueError(f'答卷文件与核验清单不一致：{name}')
    # 页数由渲染时的PDF解析核验记录；哈希锁定确保打包的是那一份PDF。
    if not 1<=manifest['pdfPages']<=20 or manifest.get('renderVerified') is not True:
        raise ValueError('PDF须不超过20页，并完成逐页渲染核验')
    with ZipFile(root/DOCUMENT) as source:
        tree=ET.fromstring(source.read('word/document.xml'))
        texts=tree.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t')
        if manifest['version'] not in ''.join(t.text or '' for t in texts):
            raise ValueError('Word正文未标注当前网站版本')
    return manifest


if __name__=='__main__':
    manifest=verify_deliverables()
    print(json.dumps({'version':manifest['version'],'pdfPages':manifest['pdfPages'],'status':'verified'},ensure_ascii=False))
