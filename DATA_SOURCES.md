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
| [世界银行人口](https://api.worldbank.org/v2/en/indicator/SP.POP.TOTL?downloadformat=csv) | 2024人口，SP.POP.TOTL | WDI，CC BY 4.0 |
| [世界银行GDP](https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.KD?downloadformat=csv) | 2024 GDP，2015年不变价美元 | WDI，CC BY 4.0 |

响应、获取日期、URL与SHA-256见`data/external/manifest.json`。政府结果与CSV粒度不同，分别展示。世界银行匹配191/206个2024参赛NOC，保留零奖牌，缺失不补0。

文化来源在`config/body_culture.json`及[身体图谱方法](docs/身体图谱设计与方法.md)中逐条列出，只保存摘要和链接，没有整体搬入新闻网页或第三方作品图片。

## 软件、字体与AI插画

- 第三方依赖与参考作品见[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 字体来自Google Fonts官方端点，OFL原文、来源与哈希位于`frontend/public/media/fonts/`。
- 7张主题插画由imagegen生成。原始PNG位于`artifacts/illustrations/`，网站使用WebP副本。完整提示词与哈希在`docs/图像生成记录.json`。插画不充当历史照片或统计证据。
