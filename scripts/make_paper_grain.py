"""生成水彩纸的细纹理（160×160 可平铺 PNG）：深浅两色噪点各半，透明度极低，铺在水彩晕染之上。

不依赖第三方库：直接写 RGBA PNG。随机种子固定，重复运行结果一致。
用法：python scripts/make_paper_grain.py
"""
import random
import struct
import zlib
from pathlib import Path

SIZE = 160
OUT = Path(__file__).resolve().parents[1] / 'frontend/public/media/backgrounds/paper-grain.png'


def chunk(tag: bytes, data: bytes) -> bytes:
    body = tag + data
    return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)


def build() -> int:
    rng = random.Random(77)
    rows = []
    for _ in range(SIZE):
        row = bytearray([0])  # 每行的滤波类型：无
        for _ in range(SIZE):
            if rng.random() < 0.5:   # 偏暗的纤维点
                row += bytes((70, 55, 40, round(rng.random() * 20)))
            else:                    # 偏亮的纸面点
                row += bytes((255, 250, 240, round(rng.random() * 26)))
        rows.append(bytes(row))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', SIZE, SIZE, 8, 6, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b'')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(png)
    return len(png)


if __name__ == '__main__':
    print(f'{OUT.relative_to(OUT.parents[4])}  {build()} bytes')
