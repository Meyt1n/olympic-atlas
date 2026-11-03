# 百年奥运 · 机会与版图

以1896–2024夏季奥运数据为主线的可视分析项目。Vue 3前端与FastAPI后端分离，结合国家项目结构、女性参与、项目演化及身体图谱，讨论数量之外的差异。

原始数据252,565条，主分析排除1906的1,733条，保留250,832条、30个届次。网站包含34个ECharts视图与双人体SVG图谱，统计单位和来源在图旁标注。

![杂志式首页](docs/images/overview.png)

## 功能

| 章节 | 内容 |
|---|---|
| 奖牌版图 | 逐届数量、份额、排名、金银铜构成，以及2024未获奖代表团 |
| 国家指纹 | 项目广度与均衡、国家×项目热力图、构成相似性与跨届延续 |
| 身体图谱 | 53个研究组固定色块，双国同届/同国跨届、金银铜、份额、播放、放大与SVG导出 |
| 她的奥运 | 女性参赛/获奖记录比例、项目内部结构、共同项目变化分解 |
| 项目之河 | 河流图、项目存在矩阵、历史与附加项目的参赛/获奖覆盖 |
| 口径实验 | 官方枚数与成员记录、人口/GDP背景、东道主三届窗口及反例 |
| 数据体检 | 重复候选、ID冲突、字段漂移、外部缺口与原始行号查询 |

全站数字使用本地等高等宽字形。图表支持跨章节联动、范围筛选、放大和带口径的SVG导出。7张imagegen主题插画不参与统计编码。

![国家运动身体图谱](docs/images/body-atlas.png)

## 快速运行

需要Python 3.12及以上（推荐3.13）、Node.js 24，以及Git。

Windows PowerShell：

```powershell
git clone https://github.com/Meyt1n/olympic-atlas.git
cd olympic-atlas
.\setup.ps1
.\start.ps1
```

网站：<http://127.0.0.1:8000>，API文档：<http://127.0.0.1:8000/docs>。更换端口使用`./start.ps1 -Port 8001`。如果本机策略限制PowerShell脚本，可按以下步骤手动安装运行。

macOS / Linux：

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.lock.txt
npm ci --prefix frontend
npm run build --prefix frontend
python scripts/prepare_runtime.py
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

仓库包含运行所需的Parquet、聚合JSON、外部快照与本地图片/字体，首次运行不必另找原始CSV。`prepare_runtime.py`从Parquet重建未纳入Git的DuckDB，并验证行数与获奖记录守恒，不修改原数据。

开发模式下分别启动：

```bash
python -m uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
npm run dev --prefix frontend
```

Vite在5173运行，将`/api`代理到8000。生产构建由FastAPI提供静态资源，前后端代码和接口保持独立。

## 数据与研究边界

- **条数与枚数分开**：CSV一行是一名运动员×一届×一小项，团体成员分别计数。政府奖牌表仅覆盖2024，团体计一项。历史和跨届身体图谱统一为记录口径。
- **归组可追溯**：体操、自行车等名称跨期归一，原始字段和映射保留。53个研究组不是官方大项数，也不是全部小项。
- **缺口不伪造**：疑似重复保留标签，历史NOC不自动接成现代国家；无参赛、无获奖与外部缺失分别处理。
- **身体是表达隐喻**：部位、左右和面积不表示肌肉负荷或国民体质。文化卡片分列数据观察、来源事实、追问与边界，不从深色直接推断民族性格或因果。

可复核的观察包括：美国2024获奖项目组更多，中国分布更均衡；巴西女性记录比例受团体项目影响；参赛覆盖扩大不等于获奖覆盖同步扩大；原CSV缺少美国、德国2024铁人三项获奖组。方法见[研究记录](docs/研究记录.md)和[身体图谱方法](docs/身体图谱设计与方法.md)。

来源与许可见[数据来源与许可](DATA_SOURCES.md)。原始CSV不重复上传；代码、数据、字体和第三方依赖的许可分别记录。

## 验证

```bash
python scripts/prepare_runtime.py
python -m pytest -q
npm run build --prefix frontend
```

数据/API测试覆盖守恒、控制总量、分母、分解、敏感性、接口边界与人体映射。GitHub Actions自动构建前端、重建数据库并运行测试。

网站启动后可执行浏览器检查：

```bash
npm ci
npx playwright install chromium
npm run check:ui
npm run check:magazine
npm run check:color
npm run check:body
npm run check:numbers
```

Windows脚本使用已安装的Microsoft Edge；其他系统使用Playwright Chromium。数字检查包含字体覆盖、字形度量、SVG内嵌字体和320–1440px排版。

## 完整重新分析

如需从原始CSV重算，将课程文件`olympics_dataset.csv`放在项目上一级目录，保持原文件名，停掉后端后执行：

```bash
python scripts/fetch_external.py
python scripts/analyze.py
python -m pytest -q
```

外部获取默认复用仓库快照。刷新时保留旧版本，重新核对日期、许可、哈希和文稿数值。分析后重启后端清除缓存。原始CSV不修改，预聚合结果与明细有一致性检查。

## 目录

```text
backend/                 FastAPI、归组规则、身体映射
frontend/src/            Vue、ECharts、SVG、交互与样式
frontend/public/media/   本地插画、字体、来源与OFL许可
config/                  团队资料与文化来源卡片
data/external/           外部快照、来源与哈希
data/processed/          Parquet、聚合JSON、映射表
scripts/                 分析、数据库准备、检查与导出
tests/                   数据与API测试
docs/                    研究、设计、提示词、预览图
artifacts/illustrations/ 原始AI插画PNG
.github/workflows/       自动验证
```

## 资料与交付

- [杂志版设计与交互](docs/杂志版设计与交互.md)
- [研究记录](docs/研究记录.md)
- [身体图谱设计与方法](docs/身体图谱设计与方法.md)
- [图像生成记录与提示词](docs/图像生成记录.json)
- [演示讲稿](docs/演示讲稿.md)
- [第三方软件与设计参考](THIRD_PARTY_NOTICES.md)

旧报告、海报、视频、内部QA、依赖和构建结果保留在本地，不随本次Git提交。交付脚本保留：网站启动后`npm run export`导出图表与文档；录屏使用`npm run record`和`scripts/convert_demo.py`。PDF版面检查需Poppler；录屏前需`npx playwright install ffmpeg`。普通启动和CI不会自动制作交付物。

团队真实姓名、学号、分工、贡献比例、人天与视频链接填写在`config/team.json`，贡献比例合计100%。未提供的信息不编造。课程平台的学生身份、代表提交和添加子节点属于提交过程，不是网站功能。

AI使用范围：Codex辅助分析、代码、文稿与验证；imagegen生成主题插画。团队应理解并复核方法，按课程模板披露实际使用范围。
