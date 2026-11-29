# 百年奥运 · 机会与版图

基于 1896—2024 年夏奥数据的交互式可视化。网站从奖牌榜、代表团轨迹、女性参与和项目演化切入，用排名连线、维特鲁威人体图谱和原始记录查询解释每个数字的来处。

[本地运行](#本地运行) · [答卷与海报](#验证与交付) · [仓库结构](#仓库结构) · [页面导航](#页面导航) · [文档索引](docs/README.md)

| 正式夏奥届次 | 原始参赛记录 | 主分析记录 | 研究项目组 | 数据版本 |
| ---: | ---: | ---: | ---: | --- |
| 30 | 252,565 条 | 250,832 条 | 53 组 | [2026-11-11-v1](config/release.json) |

## 本地运行

本地使用 Python 3.12 或 3.13 和 Node.js 24，CI 使用 Python 3.13。克隆私有仓库需要 Git 和相应的访问权限。

```bash
git clone https://github.com/Meyt1n/olympic-atlas.git
cd olympic-atlas
```

### Windows PowerShell

```powershell
.\setup.ps1
.\start.ps1
```

`setup.ps1` 安装锁定依赖、构建前端并准备 DuckDB。以后运行 `.\start.ps1` 即可，脚本会按源码和锁文件变化重建前端。可用 `.\start.ps1 -Port 8001` 指定其他端口。

### macOS 与 Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.lock.txt
npm ci --prefix frontend
npm run build --prefix frontend
python scripts/prepare_runtime.py
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

启动后打开[奥运观察首页](http://127.0.0.1:8000/)或 [Swagger API 文档](http://127.0.0.1:8000/docs)。首次启动直接使用仓库所附快照，课程原始 CSV 只在重新分析时使用。前端热更新、复算和检查命令见[开发与交付指南](docs/开发与交付.md)。

## 验证与交付

| 材料 | 查看入口 |
| --- | --- |
| 数据体检与口径定义 | [质量说明书](docs/数据质量与口径说明书.md) · [清洗明细](data/processed/records.parquet) · [归组映射](data/processed/sport_mapping.csv) · [11 项质量检查](data/processed/quality.json) |
| 百年奥运全景与专题 | [答卷 PDF](deliverables/数说奥运_答卷_百年奥运.pdf) · [可编辑 Word](deliverables/数说奥运_答卷_百年奥运.docx) · [研究记录](docs/研究记录.md) |
| A1 竖版海报 | [打印 PDF](deliverables/poster/百年奥运_海报_A1.pdf) · [可编辑 PPTX](deliverables/poster/百年奥运_海报_A1.pptx) · [底图和插画](artifacts/illustrations/poster-watercolor/绘图提示词.md) |
| 交互网站与演示 | [页面功能和截图](docs/功能与截图.md) · [五分钟演示讲稿](docs/演示讲稿.md)，视频待定稿 |

答卷与海报的版本、页数和文件哈希记录在[交付清单](deliverables/manifest.json)。自动化检查见[验证与截图](docs/开发与交付.md#验证与截图)，新版答卷登记和打包见[准备提交包](docs/开发与交付.md#准备提交包)。

## 仓库结构

```text
olympic-atlas/
├── frontend/
│   ├── src/             Vue 页面、交互组件和 ECharts 图表
│   └── public/media/    网页使用的插画、地图、国旗和字体
├── backend/             FastAPI、奖牌口径、查询与分析模块
├── data/
│   ├── external/        历史奖牌表、巴黎结果及其他外部快照
│   └── processed/       Parquet 明细、聚合 JSON、归组和校验清单
├── config/              发布版本、案例与团队配置
├── scripts/             清洗、复算、构建、截图与打包脚本
├── tests/               数据、接口与重建回归测试
├── deliverables/        答卷、A1 海报与交付清单
├── docs/                功能导览、开发复算说明、研究记录与截图
├── artifacts/
│   └── illustrations/   海报与页面的原始插画素材
└── .github/workflows/    构建和自动化检查
```

Windows 入口是 [setup.ps1](setup.ps1) 和 [start.ps1](start.ps1)。`frontend/package.json` 管理应用及前端构建，根目录的 `package.json` 管理浏览器检查和截图工具。DuckDB 数据库和前端 `dist/` 由本地构建生成。

## 页面导航

| 页面 | 主要内容 |
| --- | --- |
| [首页](http://127.0.0.1:8000/) | 三十圈粒子年轮（每圈一届、每点一个代表团）、荷兰的两个名次、百年追逐、五个可以直接读的发现、六个章节入口（五分钟导览的入口暂时隐藏，见[阅读入口](docs/功能与截图.md#阅读入口)） |
| [奖牌格局](http://127.0.0.1:8000/medals) | 1,044 枚奖牌的滚动场景、历史与逐届奖牌榜、排名连线、奖牌供给、百年追逐、奖牌地图 |
| [国家兴衰](http://127.0.0.1:8000/countries) | 八支代表团的份额曲线场景、维特鲁威人体图谱、首秀与首奖、项目结构、运动员档案 |
| [她的奥运](http://127.0.0.1:8000/women) | 一百个点涨红的滚动场景、女性参与和小项机会、国家及项目比较 |
| [项目演化](http://127.0.0.1:8000/sports) | 项目之河场景、项目变迁、连冠、赛程和成绩对读 |
| [专题研究](http://127.0.0.1:8000/insights) | 「换一个分母」场景、双口径、主办窗口、人口与经济、地缘变化、2028 探索性外推 |
| [数据与方法](http://127.0.0.1:8000/methods) | 十一道检查依次亮起的场景、数据体检、清洗证据、来源与下载 |

![奥运观察网站首页](docs/images/pages/home.png)

[查看各页截图、交互说明和可复现案例](docs/功能与截图.md)

## 数据与方法

- **条**表示运动员的参赛或获奖记录，团体项目按成员分别计算。
- **枚**表示小项颁奖结果，每个获奖个人或队伍计一枚。
- **人**表示 IOC 记录的实际参赛人数。女性参与比例图分别列出人数口径与参赛记录口径。

主分析覆盖 1896 至 2024 年的 30 届正式夏奥，1906 届记录纳入质量审计。1956 双城、历史代表团、项目同义名和 2020 年后的泛化小项按说明书规则处理。2028 内容单独展示赛程和基于历史数据的探索性外推。

[质量与统计口径](docs/数据质量与口径说明书.md) · [可复算发现](docs/研究记录.md#可以复算的几个发现) · [人体图谱映射](docs/身体图谱设计与方法.md) · [分析快照清单](data/processed/build_manifest.json)

## 来源与署名

- 数据来源、获取记录、哈希与许可见 [DATA_SOURCES.md](DATA_SOURCES.md)。课程衍生数据按赛题声明的 CC BY-NC-SA 4.0 标注。
- 第三方依赖、字体和设计参考见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 站点设计和生成素材见 [杂志版设计与交互](docs/杂志版设计与交互.md)及[图像生成记录](docs/图像生成记录.json)。
