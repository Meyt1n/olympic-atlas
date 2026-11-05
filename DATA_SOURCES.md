# 数据来源与许可

数据与第三方软件、字体、插画分别记录，不将整个仓库统一声明为第三方软件的MIT许可。

## 课程原始数据

- Stefany De Oliveira：[Summer Olympics Medals (1896–2024)](https://www.kaggle.com/datasets/stefanydeoliveira/summer-olympics-medals-1896-2024)。
- 上游：Nitish Sharma，[Olympics 124 years Dataset](https://www.kaggle.com/datasets/nitishsharma01/olympics-124-years-datasettill-2020)；Petro Ivaniuk，[Paris 2024 Olympic Summer Games](https://www.kaggle.com/datasets/piterfm/paris-2024-olympic-summer-games)。
- 赛题声明许可：[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。清洗Parquet与衍生统计按相同许可标注，保留作者署名、来源和变更说明。
- 原文件252,565条，SHA-256：`3d3c716f8e2c082c0f8c36c45b64997d3c8edba4ef3df222acfcf44fb5e298a9`。
- 排除1906的1,733条，保留原字段、record_id、项目归组与质量标记；疑似重复不直接删除。原始CSV不重复纳入Git，运行快照为`data/processed/records.parquet`，共250,832条。

## 外部数据

| 来源 | 内容 | 许可与记录 |
|---|---|---|
| [法国体育主管部门](https://data.education.gouv.fr/explore/dataset/paris-2024-results-medals-oly-eng/) | 巴黎2024小项获奖实体/队伍，1044条 | 元数据声明Etalab Licence Ouverte 2.0 |
| [Chester Ismay，olympicAthletes](https://moderndive.github.io/olympicAthletes/reference/medal_table.html) | 代表团时间轴的1896–2020夏奥金银铜，源表以Olympedia为主核对 | [发布方声明 CC BY 4.0](https://github.com/moderndive/olympicAthletes/blob/a8de42ee765a875dce97d4d45309585d38b978b8/README.md#license) |
| [世界银行人口](https://api.worldbank.org/v2/en/indicator/SP.POP.TOTL?downloadformat=csv) | 2024人口，SP.POP.TOTL | WDI，CC BY 4.0 |
| [世界银行GDP](https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.KD?downloadformat=csv) | 2024 GDP，2015年不变价美元 | WDI，CC BY 4.0 |

首批响应、获取日期、URL与SHA-256见`data/external/manifest.json`。政府结果与CSV粒度不同，分别展示。世界银行匹配191/206个2024参赛NOC，保留零奖牌，缺失不补0。

历史奖牌表保存在 `data/external/historical_medal_table.csv`，2026-11-05 取自[固定版本源文件](https://raw.githubusercontent.com/moderndive/olympicAthletes/a8de42ee765a875dce97d4d45309585d38b978b8/data-raw/medal_table_summary.csv)，SHA-256 为 `a3deb5cbe400acfd06dbf0b9e36689c79765cafe6db1deacda313d72e307c5ac`。源表署名 Chester Ismay、[R. Griffin](https://github.com/rgriff23/Olympic_history) 与 [Olympedia](https://www.olympedia.org/)。展示时选用主分析的夏奥届次，合计1956分列赛场。2024另用项目内法国政府快照。两个历史代码异写 LIB/LBN、ROT/EOR 对齐，其余历史代表团按原代码保留。早期混合奖牌用源表的 MIX 标签单列。历史首秀以课程记录和奖牌表共同覆盖的最早届次为准。

举重级别、板球赛程、冠军培养路线及跨城赛场的逐条来源见 `config/olympic_stories.json`。赛场条数按课程数据的 Year、研究项目组、City 三项查询，地图使用地点的近似经纬度。底图为 [Natural Earth 1:110m 陆地](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/)，[公共领域](https://www.naturalearthdata.com/about/terms-of-use/)。[固定版本 GeoJSON](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/f1890d9f152c896d250a77557a5751a93d494776/geojson/ne_110m_land.geojson) 的 SHA-256 为 `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`。等经纬投影为本地 SVG，坐标转换为 x=(经度+180)×2、y=(90−纬度)×2。

文化来源在`config/body_culture.json`及[身体图谱方法](docs/身体图谱设计与方法.md)中逐条列出，只保存摘要和链接，没有整体搬入新闻网页或第三方作品图片。

## 软件、字体与AI插画

- 第三方依赖与参考作品见[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 字体来自Google Fonts官方端点，OFL原文、来源与哈希位于`frontend/public/media/fonts/`。
- 7张主题插画由imagegen生成。原始PNG位于`artifacts/illustrations/`，网站使用WebP副本。完整提示词与哈希在`docs/图像生成记录.json`。插画不充当历史照片或统计证据。
