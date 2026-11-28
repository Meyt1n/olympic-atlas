"""从Google Fonts官方端点获取网页字体，保存本地文件、OFL许可与来源哈希，并生成 frontend/src/styles/fonts.css。

A+ 版式的字体分工：
- 显示衬线：Newsreader（拉丁与大数字）+ Noto Serif SC（标题、人名、项目名用到的汉字子集）
- 笔触标题：Ma Shan Zheng（页面名与首页标题那几个字）
- 手写点缀：Caveat；品牌「O.」与 OLYMPIC ATLAS：Cormorant Garamond
- 数据微标：IBM Plex Mono；表格与图表里的数字用 Atlas Numerals（见 fetch_numeric_font.py）
正文汉字继续使用系统字体，不内嵌。
"""
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlencode
import re,json,hashlib

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'frontend/public/media/fonts'
CSS=ROOT/'frontend/src/styles/fonts.css'
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
def fetch(url):
    with urlopen(Request(url,headers={'User-Agent':UA}),timeout=50) as response:return response.read()

# 数字专用字体由 fetch_numeric_font.py 生成，这里只把它的 @font-face 一并写进 fonts.css
NUMERALS_FACE="""@font-face {
  font-family: 'Atlas Numerals';
  src: url('/media/fonts/atlas-numerals.woff2') format('woff2');
  font-weight: 400 600;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0025, U+002B-003A;
}"""

def chars(text):return ''.join(sorted(set(re.findall(r'[㐀-鿿，。！？、：；“”‘’]',text))))

def build():
    OUT.mkdir(parents=True,exist_ok=True);CSS.parent.mkdir(parents=True,exist_ok=True)
    src=ROOT/'frontend/src'
    vue=''.join(p.read_text(encoding='utf-8') for p in src.rglob('*.vue'))
    # 只为实际使用显示字体的标题与动态标签取字，正文仍使用系统字体。
    source=''.join(re.findall(r'<h[1-5][^>]*>(.*?)</h[1-5]>',vue,flags=re.S))
    atlas=json.loads((ROOT/'data/processed/atlas.json').read_text(encoding='utf-8'))
    source+=''.join(atlas['meta']['sports'].values())+''.join(atlas['meta']['names'].values())
    if (ROOT/'config/body_culture.json').exists():source+=''.join(r['title'] for r in json.loads((ROOT/'config/body_culture.json').read_text(encoding='utf-8')))
    # 首页与章节页还有不在 <h1-5> 里的显示文字（导语、章名、数字标签等），也按显示字体取字
    source+=''.join(re.findall(r'class="(?:display|brush|lead|stat-label)[^"]*"[^>]*>(.*?)<',vue,flags=re.S))
    nav=(src/'navigation.ts').read_text(encoding='utf-8')
    # 页面名、栏目名与章节副题写在 navigation.ts 里，模板里只有 {{插值}}，同样按显示字体取字
    source+=''.join(re.findall(r"(?:label|sub):'([^']+)'",nav))
    # 折叠标题（<summary>）与每页都出现的品牌名也用显示字体；另有几处小标题由数据拼出，补上实测漏掉的字
    source+=''.join(re.findall(r'<summary[^>]*>(.*?)</summary>',vue,flags=re.S))+'奥运观察又见程尺字段除疑似账'
    # 折叠面板的标题经 label="…" / title="…" 属性传入 <summary>
    source+=''.join(re.findall(r'(?<![\w-])(?:label|title)="([^"]*)"',vue))   # 不含 aria-label 等无障碍属性
    # 首页脚本拼出来的显示文字：举办城市（home/data.ts 的 CITY_ZH）与「N 个代表团缺席」「当届」等标注
    home=(src/'home/data.ts').read_text(encoding='utf-8')
    source+=''.join(re.findall(r":'([^']+)'",home.split('CITY_ZH',1)[1].split('}',1)[0]))+'个代表团缺席当届条枚第名'
    # 笔触字体很大（158KB 的全集），A+ 只在首页标题与六个章节名上使用
    brush=chars('机会与版图百年奥运'+''.join(re.findall(r"\{id:'[a-z]+',path:'[^']*',anchor:'[a-z]+',label:'([^']+)'",nav)))
    chinese=chars(source)
    # (字体, 文件名前缀, 许可仓库路径, 轴, 汉字子集或 None=只取拉丁区段)
    families=[
        ('Ma Shan Zheng','ma-shan-zheng','ofl/mashanzheng','wght@400',brush),
        ('Noto Serif SC','noto-serif-sc','ofl/notoserifsc','wght@500..800',chinese),
        ('Newsreader','newsreader','ofl/newsreader','opsz,wght@6..72,300..700',None),
        ('Cormorant Garamond','cormorant-garamond','ofl/cormorantgaramond','wght@400..600',None),
        ('Caveat','caveat','ofl/caveat','wght@400',None),
        ('IBM Plex Mono','ibm-plex-mono','ofl/ibmplexmono','wght@400;500',None),
    ]
    assets=[];faces=[]
    for family,key,repo,axes,text in families:
        params={'family':family+':'+axes,'display':'swap'}
        if text:params['text']=text
        url='https://fonts.googleapis.com/css2?'+urlencode(params)
        css=fetch(url).decode('utf-8')
        # 汉字由官方API按本项目静态文字子集输出；拉丁字体只取Latin区段。
        blocks=re.findall(r'@font-face\s*\{.*?\}',css,flags=re.S)
        chosen=blocks if text else [b for b in blocks if 'U+0000-00FF' in b]
        if not chosen:chosen=blocks[-1:]
        remote_of=lambda block:re.search(r'url\(([^)]+)\)',block).group(1)
        distinct=list(dict.fromkeys(remote_of(b) for b in chosen))  # 可变字体的多个字重指向同一个文件，只存一份
        names={}
        for i,remote in enumerate(distinct):
            body=fetch(remote)
            ext='woff2' if body[:4]==b'wOF2' else 'ttf' if body[:4]==b'\x00\x01\x00\x00' else 'woff'
            names[remote]=key+('-'+str(i) if len(distinct)>1 else '')+'.'+ext
            (OUT/names[remote]).write_bytes(body)
            assets.append({'family':family,'file':names[remote],'source':remote,'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest(),'subset':'project Chinese text' if text else 'Latin'})
        for block in chosen:faces.append(block.replace(remote_of(block),'/media/fonts/'+names[remote_of(block)]))
        (OUT/(key+'-OFL.txt')).write_bytes(fetch('https://raw.githubusercontent.com/google/fonts/main/'+repo+'/OFL.txt'))
    CSS.write_text('/* 由 scripts/fetch_fonts.py 生成，请勿手改；见该脚本的字体分工说明。 */\n'+'\n'.join(faces)+'\n'+NUMERALS_FACE+'\n',encoding='utf-8')
    (OUT/'sources.json').write_text(json.dumps({'retrieved':'2026-11-27','license':'SIL Open Font License 1.1','assets':assets},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'files':len(assets),'bytes':sum(a['bytes'] for a in assets),'chineseChars':len(chinese),'brushChars':len(brush)}))

if __name__=='__main__':build()
