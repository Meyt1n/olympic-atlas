"""把 src/ 与 data/ 内联成单文件 dist/prototype.html。

字体按页面实际用到的字，从 Google Fonts 官方接口取子集并以 data URI 内嵌（和 scripts/fetch_fonts.py 同一做法），
所以样稿离线、在任何网络下看到的字体都一致。

用法：python design/art-direction/build.py
"""
import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC, DATA, DIST, ASSETS, CACHE = ROOT / 'src', ROOT / 'data', ROOT / 'dist', ROOT / 'assets', ROOT / '.cache'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'

# (字体名, 轴, 取哪类字符)。方向 A 用 Newsreader + Noto Serif SC；B 用 Space Grotesk；C 用 Archivo；界面与数据微标共用 Inter / Plex Mono / Noto Sans SC。
FAMILIES = [
    ('Noto Serif SC', 'wght@400..900', 'cjk'),
    ('Noto Sans SC', 'wght@300..900', 'cjk'),
    ('Newsreader', 'opsz,wght@6..72,200..800', 'latin'),
    ('Inter', 'wght@300..700', 'latin'),
    ('Space Grotesk', 'wght@300..700', 'latin'),
    ('Archivo', 'wdth,wght@62..125,100..900', 'latin'),
    ('IBM Plex Mono', 'wght@400;500', 'latin'),
    # A+：现站自己的笔触字、手写体与品牌衬线；只取实际用到的几个字
    ('Ma Shan Zheng', 'wght@400', 'brush'),
    ('Caveat', 'wght@500', 'script'),
    ('Cormorant Garamond', 'wght@500;600', 'brand'),
]
SPECIAL_TEXT = {'brush': '机会与版图她的奥运', 'script': 'A century in motion', 'brand': 'O.OLYMPIC ATLAS'}

# 样稿用到的插画：全部来自站点现有素材（medal.png 是从 story-counts 里裁出的金牌，见 README）
MEDIA = ROOT.parent.parent / 'frontend' / 'public' / 'media'
ART = {
    'cover': (MEDIA / 'cover-sports.webp', 'image/webp'),
    'counts': (MEDIA / 'navigation' / 'story-counts.webp', 'image/webp'),
    'supply': (MEDIA / 'navigation' / 'story-supply.webp', 'image/webp'),
    'women': (MEDIA / 'chapter-women.webp', 'image/webp'),
    'ribbon': (MEDIA / 'backgrounds' / 'women.webp', 'image/webp'),
    'medal': (ROOT / 'assets' / 'medal.png', 'image/png'),
}


def http(url, retries=5):
    for i in range(retries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                return r.read()
        except Exception as exc:  # 网络偶发断开，重试
            if i == retries - 1:
                raise
            print('  重试', i + 1, type(exc).__name__)
            time.sleep(1.5 * (i + 1))


def cached(url):
    CACHE.mkdir(exist_ok=True)
    f = CACHE / hashlib.sha1(url.encode()).hexdigest()
    if f.exists():
        return f.read_bytes()
    data = http(url)
    f.write_bytes(data)
    return data


def font_css(used_chars):
    cjk = ''.join(sorted(c for c in used_chars if ord(c) >= 0x2E80 or c in '“”‘’—…·'))
    latin = ''.join(sorted(c for c in used_chars if 0x20 <= ord(c) < 0x2E80))
    blocks = []
    for family, axes, kind in FAMILIES:
        text = cjk if kind == 'cjk' else latin if kind == 'latin' else SPECIAL_TEXT[kind]
        for start in range(0, len(text), 520):  # URL 不能太长，分段取
            chunk = text[start:start + 520]
            url = 'https://fonts.googleapis.com/css2?' + urllib.parse.urlencode({'family': family + ':' + axes, 'text': chunk, 'display': 'swap'})
            css = cached(url).decode('utf-8')
            for block in re.findall(r'@font-face\s*\{.*?\}', css, flags=re.S):
                remote = re.search(r'url\(([^)]+)\)', block).group(1)
                woff2 = cached(remote)
                b64 = base64.b64encode(woff2).decode()
                blocks.append(block.replace(remote, f'data:font/woff2;base64,{b64}'))
        print(f'  {family}: {len(blocks)} 段累计')
    return '\n'.join(blocks)


def image_uri(name):
    src = ASSETS / f'before-{name}.jpg'
    return 'data:image/jpeg;base64,' + base64.b64encode(src.read_bytes()).decode()


def art_uri(name):
    path, mime = ART[name]
    return f'data:{mime};base64,' + base64.b64encode(path.read_bytes()).decode()


def main():
    html = (SRC / 'index.html').read_text(encoding='utf-8')
    css = (SRC / 'style.css').read_text(encoding='utf-8')
    js = (SRC / 'app.js').read_text(encoding='utf-8')
    data = {k: json.loads((DATA / f'{k}.json').read_text(encoding='utf-8')) for k in ('timeline', 'meta', 'bridge', 'race')}
    data_json = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    assert '</script' not in data_json and '</script' not in js
    chars = set(html + css + js + data_json) | set('0123456789 .,:;%+-–—·→←↑↓≠×≈≥≤°')
    print('用字', len(chars), '个')
    fonts = font_css(chars)
    html = html.replace('<!--@STYLE-->', f'<style>\n{fonts}\n{css}\n</style>')
    html = html.replace('@@DATA@@', data_json).replace('@@APP@@', js)
    html = re.sub(r'@@IMG:(\w+)@@', lambda m: image_uri(m.group(1)), html)
    html = re.sub(r'@@ART:(\w+)@@', lambda m: art_uri(m.group(1)), html)
    DIST.mkdir(exist_ok=True)
    out = DIST / 'prototype.html'
    out.write_text(html, encoding='utf-8')
    print(f'{out}  {out.stat().st_size / 1024:.0f} KB')
    # 本地预览版：复刻本机 magpie 发布时包在外面的外壳（实测：charset、viewport、color-scheme、body 16px 内边距），
    # 保证本地截图和用户看到的一致
    shell = ('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
             '<meta name="viewport" content="width=device-width, initial-scale=1">'
             '<style>:root{color-scheme:light dark}body{margin:0;padding:16px;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}</style>'
             '</head><body>' + html + '</body></html>')
    (DIST / 'preview.html').write_text(shell, encoding='utf-8')


if __name__ == '__main__':
    sys.exit(main())
