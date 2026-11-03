"""从Google Fonts官方端点获取网页字体，保存本地文件、OFL许可与来源哈希。"""
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlencode
import re,json,hashlib

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'frontend/public/media/fonts'
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
def fetch(url):
    with urlopen(Request(url,headers={'User-Agent':UA}),timeout=50) as response:return response.read()

def build():
    OUT.mkdir(parents=True,exist_ok=True)
    vue=''.join(p.read_text(encoding='utf-8') for p in (ROOT/'frontend/src').rglob('*.vue'))
    # 只为实际使用展示字体的标题与动态标签取字，正文仍使用系统字体。
    source=''.join(re.findall(r'<h[1-5][^>]*>(.*?)</h[1-5]>',vue,flags=re.S))
    atlas=json.loads((ROOT/'data/processed/atlas.json').read_text(encoding='utf-8'))
    source+=''.join(atlas['meta']['sports'].values())+''.join(atlas['meta']['names'].values())
    if (ROOT/'config/body_culture.json').exists():source+=''.join(r['title'] for r in json.loads((ROOT/'config/body_culture.json').read_text(encoding='utf-8')))
    chinese=''.join(sorted(set(re.findall(r'[\u3400-\u9fff，。！？、：；“”‘’]',source))))
    families=[('Ma Shan Zheng','ma-shan-zheng','ofl/mashanzheng','400',chinese),('Cormorant Garamond','cormorant-garamond','ofl/cormorantgaramond','400;500;600',None),('Caveat','caveat','ofl/caveat','400',None)]
    assets=[];faces=[]
    for family,key,repo,weight,text in families:
        params={'family':family+':wght@'+weight,'display':'swap'}
        if text:params['text']=text
        url='https://fonts.googleapis.com/css2?'+urlencode(params)
        css=fetch(url).decode('utf-8')
        # 中文由官方API按本项目静态文字子集输出；拉丁字体只取Latin区段。
        blocks=re.findall(r'@font-face\s*\{.*?\}',css,flags=re.S)
        chosen=blocks if text else [b for b in blocks if 'U+0000-00FF' in b]
        if not chosen:chosen=blocks[-1:]
        for i,block in enumerate(chosen):
            remote=re.search(r'url\(([^)]+)\)',block).group(1)
            body=fetch(remote)
            ext='woff2' if body[:4]==b'wOF2' else 'ttf' if body[:4]==b'\x00\x01\x00\x00' else 'woff'
            name=key+('-'+str(i) if len(chosen)>1 else '')+'.'+ext
            (OUT/name).write_bytes(body)
            faces.append(block.replace(remote,'/media/fonts/'+name))
            assets.append({'family':family,'file':name,'source':remote,'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest(),'subset':'project Chinese text' if text else 'Latin'})
        license_url='https://raw.githubusercontent.com/google/fonts/main/'+repo+'/OFL.txt'
        (OUT/(key+'-OFL.txt')).write_bytes(fetch(license_url))
    (ROOT/'frontend/src/fonts.css').write_text('\n'.join(faces)+'\n',encoding='utf-8')
    (OUT/'sources.json').write_text(json.dumps({'retrieved':'2026-11-03','license':'SIL Open Font License 1.1','assets':assets},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'files':len(assets),'bytes':sum(a['bytes'] for a in assets)}))

if __name__=='__main__':build()
