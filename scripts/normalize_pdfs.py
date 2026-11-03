"""浏览器输出按CSS像素舍入；将成品页面规范到精确纸张毫米尺寸。"""
from pathlib import Path
from pypdf import PdfReader, PdfWriter

OUT=Path(__file__).resolve().parents[1]/'artifacts'
for filename,width,height in [('分析报告_初稿.pdf',210,297),('海报_A2_初稿.pdf',420,594)]:
    path=OUT/filename
    reader=PdfReader(path)
    writer=PdfWriter()
    for page in reader.pages:
        page.scale_to(width*72/25.4,height*72/25.4)
        writer.add_page(page)
    if reader.metadata:
        writer.add_metadata({str(k):str(v) for k,v in reader.metadata.items()})
    tmp=path.with_suffix('.normalized.pdf')
    with tmp.open('wb') as f:writer.write(f)
    tmp.replace(path)
