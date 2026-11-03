"""下载专用数字字形；原字体及OFL声明本地保存，不改变其他语言字体。"""
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlencode
import re,json,hashlib

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'frontend/public/media/fonts'
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
def fetch(url):
    with urlopen(Request(url,headers={'User-Agent':UA}),timeout=45) as response:return response.read()

def build():
    OUT.mkdir(parents=True,exist_ok=True)
    url='https://fonts.googleapis.com/css2?'+urlencode({'family':'Roboto Mono:wght@400..600','text':'0123456789%+,-./:','display':'swap'})
    css=fetch(url).decode('utf-8')
    block=re.search(r'@font-face\s*\{.*?\}',css,re.S).group(0)
    remote=re.search(r'url\(([^)]+)\)',block).group(1)
    font=fetch(remote)
    if font[:4]!=b'wOF2':raise ValueError('预期官方WOFF2格式')
    (OUT/'atlas-numerals.woff2').write_bytes(font)
    license_url='https://raw.githubusercontent.com/google/fonts/main/ofl/robotomono/OFL.txt'
    (OUT/'roboto-mono-OFL.txt').write_bytes(fetch(license_url))
    (OUT/'numeric-source.json').write_text(json.dumps({'family':'Roboto Mono','cssAlias':'Atlas Numerals','retrieved':'2026-11-03','file':'atlas-numerals.woff2','source':remote,'request':url,'license':'SIL Open Font License 1.1','licenseSource':license_url,'bytes':len(font),'sha256':hashlib.sha256(font).hexdigest(),'coverage':'U+0025, U+002B-003A；仅数字与数值标点，其余文字回退到原字体'},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'file':'atlas-numerals.woff2','bytes':len(font),'faces':css.count('@font-face')}))

if __name__=='__main__':build()
