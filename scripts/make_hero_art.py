"""生成首页首屏用的两张透明底插画（输出到 frontend/public/media/）。

- hero-globe.webp：海报水彩「地球仪 + 跑道」（artifacts/illustrations/poster-watercolor/02-summer-panorama.png）缩放后的 WebP，
  保留原有透明度。
- hero-cover-cutout.webp：原先的首屏整幅画（artifacts/illustrations/cover-sports.png）沿画面自身轮廓去掉纸底：
  从四边泛洪，去掉与纸色接近且低饱和的像素，上下边缘因此随人物、柏树与浪头起伏，不再是矩形。

原图完整保留；这里只缩放、去纸底与编码，不改画面内容。输出同时写入 docs/图像生成记录.json。
依赖 Pillow 与 numpy；随机性为零，重复运行结果一致。
用法：python scripts/make_hero_art.py
"""
import hashlib
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts/illustrations'
MEDIA = ROOT / 'frontend/public/media'
RECORD = ROOT / 'docs/图像生成记录.json'
WIDTH = 1800            # 输出宽度（首屏最大按 ~1500px 显示，留一点余量）
BUDGET = 400 * 1024     # 单张体积预算


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def remove_paper(im: Image.Image, threshold: float = 30.0) -> Image.Image:
    """从四边泛洪，去掉与纸色接近且低饱和的像素，返回带 alpha 的图。"""
    rgb = np.asarray(im.convert('RGB')).astype(np.float32)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    paper = np.median(border, axis=0)
    dist = np.sqrt(((rgb - paper) ** 2).sum(axis=2))
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    sat = (mx - mn) / np.maximum(mx, 1)
    paperlike = (dist < threshold) & (sat < 0.22)

    seen = np.zeros((h, w), bool)
    queue: deque = deque()
    for x in range(w):
        for y in (0, h - 1):
            if paperlike[y, x] and not seen[y, x]:
                seen[y, x] = True
                queue.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if paperlike[y, x] and not seen[y, x]:
                seen[y, x] = True
                queue.append((y, x))
    while queue:
        y, x = queue.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and paperlike[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                queue.append((ny, nx))

    alpha = Image.fromarray(((~seen) * 255).astype(np.uint8))
    # 去孤立毛刺，再向内收 1px 并柔化边缘，避免纸色在边缘留下光晕
    alpha = alpha.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.3))
    out = im.convert('RGBA')
    out.putalpha(alpha)
    return out


def save_webp(im: Image.Image, path: Path) -> int:
    """缩到 WIDTH 宽并编码为带透明度的 WebP；超出体积预算就逐步降质量。"""
    small = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    for quality in (88, 84, 80, 76, 72):
        small.save(path, 'WEBP', quality=quality, alpha_quality=92, method=6)
        if path.stat().st_size <= BUDGET:
            break
    return path.stat().st_size


def record(entry: dict) -> None:
    data = json.loads(RECORD.read_text(encoding='utf-8'))
    data['assets'] = [a for a in data['assets'] if a['key'] != entry['key']] + [entry]
    RECORD.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def build() -> None:
    jobs = [
        ('hero-globe', ART / 'poster-watercolor/02-summer-panorama.png', MEDIA / 'hero-globe.webp', None,
         '海报水彩「地球仪 + 跑道」：首页首屏的地平线主图；仅缩放并编码为 WebP，保留原有透明度'),
        ('hero-cover-cutout', ART / 'cover-sports.png', MEDIA / 'hero-cover-cutout.webp', remove_paper,
         '原首屏整幅画沿自身轮廓去掉纸底（从四边泛洪）；首页首屏的备选样例'),
    ]
    for key, src, dst, transform, note in jobs:
        im = Image.open(src).convert('RGBA')
        if transform:
            im = transform(im)
        size = save_webp(im, dst)
        record({
            'key': key, 'transparent_background': True, 'derived_from': src.relative_to(ROOT).as_posix(), 'processing': note,
            'png': src.relative_to(ROOT).as_posix(), 'webp': dst.relative_to(ROOT).as_posix(),
            'sha256_png': sha256(src), 'sha256_webp': sha256(dst), 'web_bytes': size,
        })
        print(f'{dst.name}: {size / 1024:.0f} KB ({"ok" if size <= BUDGET else "超出预算"})')


if __name__ == '__main__':
    build()
