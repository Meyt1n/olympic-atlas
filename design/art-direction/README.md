# 美术方向样稿

「奥运观察」重构第 1 步：三个方向、同一套真实数据的可交互样稿。设计说明见 `docs/设计方向.md`。

页面包含：年轮首屏、「同一个荷兰，两个名次」（夜场，滚动叙事）、百年追逐（逐届重排）、章节页模板（她的奥运）、设计规格。右下角 A / B / C（或键盘 1 / 2 / 3）切换方向。

## 目录

```
extract_data.py     从运行中的站点接口抽取样稿数据 → data/*.json
build.py            内联 src + data + 字体子集 + 现站截图 → dist/prototype.html（单文件，离线可看）
src/index.html      页面结构
src/style.css       令牌（颜色、字体、字号、间距、动效）与各场景样式；三个方向 = 三组令牌 + 少量覆盖
src/app.js          滚动驱动的动画：年轮画布、荷兰反转、百年追逐、章节主图、规格页
data/               timeline / meta / bridge / race 四个小 JSON（由 extract_data.py 生成并提交）
assets/             现站截图（1440×900，用于规格页的前后对照）
dist/               构建产物，不入库
```

## 重建

```bash
# 1. 站点在 http://127.0.0.1:8000 运行时，可重新抽取数据（data/ 已提交，数据没变可跳过）
python design/art-direction/extract_data.py

# 2. 构建；首次会从 Google Fonts 官方接口按用字取子集并缓存到 .cache/
python design/art-direction/build.py
# → dist/prototype.html（发布用）与 dist/preview.html（补了宿主外壳，本地截图核对用）
```

调试参数（加在地址后）：`?dir=b` 指定方向；`?static=1` 关闭入场与阻尼，便于截图；`?jump=bridge:0.47` 直接跳到某场景的某个进度。浏览器控制台有 `window.__atlas`（`jump`、`setDir`、`perf`、`state`）。

## 注意

- 宿主页面外壳可能给 `body` 加内边距，`style.css` 里已显式清零；换发布方式时先核对外壳。
- 字体只含样稿用到的字；改文案后重新 `build.py` 会自动重取子集。
- 样稿没有接入 Vue，导航仅为示意。
