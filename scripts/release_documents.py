"""核对答卷、海报与统计快照，也可登记人工核对后的新版答卷。"""
import argparse
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import tempfile
from zipfile import ZipFile
import xml.etree.ElementTree as ET
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
DOCUMENT='deliverables/数说奥运_答卷_百年奥运.docx'
PDF='deliverables/数说奥运_答卷_百年奥运.pdf'
POSTER_PDF='deliverables/poster/百年奥运_海报_A1.pdf'
POSTER_PPTX='deliverables/poster/百年奥运_海报_A1.pptx'


def verify_deliverables(root=ROOT, manifest=None):
    release=json.loads((root/'config/release.json').read_text('utf-8'))
    snapshot=json.loads((root/'data/processed/build_manifest.json').read_text('utf-8'))
    if manifest is None:
        manifest=json.loads((root/'deliverables/manifest.json').read_text('utf-8'))
    if not release['version']==snapshot['version']==manifest['version']:
        raise ValueError('网站、配置与答卷版本不一致，请先同步交付材料')
    if manifest['snapshotSha256']!=snapshot['snapshotSha256']:
        raise ValueError('答卷对应的分析快照已改变，请重新核对数字与图表')
    if set(manifest['files'])!={DOCUMENT,PDF}:
        raise ValueError('当前答卷清单必须包含Word与PDF')
    poster=manifest.get('poster',{})
    if set(poster.get('files',{}))!={POSTER_PDF,POSTER_PPTX}:
        raise ValueError('海报清单必须包含打印PDF和可编辑PPTX')
    for name,expected in {**manifest['files'],**poster['files']}.items():
        path=root/name
        if not path.is_file() or expected['bytes']!=path.stat().st_size or sha256(path.read_bytes()).hexdigest()!=expected['sha256']:
            raise ValueError(f'交付文件与核验清单不一致：{name}')
    pages=len(PdfReader(root/PDF).pages)
    if not 1<=pages<=20 or pages!=manifest['pdfPages'] or manifest.get('renderVerified') is not True:
        raise ValueError('PDF须不超过20页，并完成逐页渲染核验')
    poster_pages=PdfReader(root/POSTER_PDF).pages
    if len(poster_pages)!=1 or poster.get('pdfPages')!=1 or poster.get('renderVerified') is not True:
        raise ValueError('海报PDF须为已完成渲染核验的单页')
    box=poster_pages[0].mediabox
    size_mm=[float(side)*25.4/72 for side in (box.width,box.height)]
    if poster.get('pageSizeMm')!=[594,841] or any(abs(side-target)>1 for side,target in zip(size_mm,[594,841])):
        raise ValueError('A1海报PDF尺寸应为竖版594 × 841毫米')
    with ZipFile(root/DOCUMENT) as source:
        tree=ET.fromstring(source.read('word/document.xml'))
        texts=tree.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t')
        if manifest['version'] not in ''.join(t.text or '' for t in texts):
            raise ValueError('Word正文未标注当前网站版本')
    return manifest


def record_reviewed_answer(root=ROOT):
    path=root/'deliverables/manifest.json'
    manifest=json.loads(path.read_text('utf-8'))
    for name in (DOCUMENT,PDF):
        data=(root/name).read_bytes()
        manifest['files'][name]={'bytes':len(data),'sha256':sha256(data).hexdigest()}
    manifest['pdfPages']=len(PdfReader(root/PDF).pages)
    manifest['reportRevision']=date.today().isoformat()
    verify_deliverables(root,manifest)
    with tempfile.TemporaryDirectory(dir=path.parent) as staging:
        candidate=Path(staging)/path.name
        candidate.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
        candidate.replace(path)
    return manifest


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--record-reviewed-answer',action='store_true',help='登记已重新导出、逐页查看过的Word及PDF答卷')
    args=parser.parse_args()
    manifest=record_reviewed_answer() if args.record_reviewed_answer else verify_deliverables()
    print(json.dumps({'version':manifest['version'],'pdfPages':manifest['pdfPages'],'status':'verified'},ensure_ascii=False))
