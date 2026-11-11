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
| [Chester Ismay，olympicAthletes](https://moderndive.github.io/olympicAthletes/reference/medal_table.html) | 1896–2020 夏奥金银铜，供时间轴、累计榜和主办窗口使用，源表以 Olympedia 为主核对 | [发布方声明 CC BY 4.0](https://github.com/moderndive/olympicAthletes/blob/a8de42ee765a875dce97d4d45309585d38b978b8/README.md#license) |
| [世界银行人口](https://api.worldbank.org/v2/en/indicator/SP.POP.TOTL?downloadformat=csv) | 2024人口，SP.POP.TOTL | WDI，CC BY 4.0 |
| [世界银行GDP](https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.KD?downloadformat=csv) | 2024 GDP，2015年不变价美元 | WDI，CC BY 4.0 |

首批响应、获取日期、URL与SHA-256见`data/external/manifest.json`。政府结果与CSV粒度不同，分别展示。世界银行匹配191/206个2024参赛NOC，保留零奖牌，缺失不补0。

### 赛程、人物与地点

- `data/external/ioc_programme.json` 整理两份 IOC 附表中的数值。正式小项和实际参赛人数取赛程资料第 4 页，女子与混合小项取女性参与资料第 6 页。1896 年女性参与为 0，赛程分类从 0 起算。巴黎附表的女子 151、混合 22 与正文第 3 页的女子 152、混合 20 并列。快照保留资料版本与页码。[IOC 赛程](https://stillmed.olympics.com/media/Documents/Olympic-Games/Factsheets/The-programme-of-the-Games-of-the-Olympiad.pdf) · [IOC 女性参与](https://stillmed.olympics.com/media/Documents/Olympic-Movement/Factsheets/Women-in-the-Olympic-Movement.pdf)
- `data/external/paris_noc_locations.json` 使用 Natural Earth 1:50m 地域标签坐标 `LABEL_X`、`LABEL_Y`。按数据表列明的 NOC→地域代码对齐 204／206 支巴黎代表团。AIN 和 EOR 留在名单并列出奖牌。源文件固定提交与 SHA-256 保存在快照。巴林 BRN 对应 BHR，文莱 BRU 对应 BRN。这项修订也反映在世界银行匹配中。[Natural Earth 公共领域许可](https://www.naturalearthdata.com/about/terms-of-use/)
- `data/external/women_100m_finals.json` 为七届夏奥女子百米决赛冠军的电子计时与比赛风速。每个点记录世界田联资料。横轴按年等距，未选届次保留间隔。风速筛选用 +2.0 m/s 上限。[世界田联百米说明](https://worldathletics.org/disciplines/sprint/100-metres)
- `config/athlete_archive.json` 逐人记录核验来源、可展示的赛历片段及课程原始记录的限定范围。姓名与 ID 均保留源值。人物档案链接 IOC、FIBA、世界泳联、世界田联及 Team USA 的条目。
- `data/external/athlete_events.json` 为**可选**快照，用于年龄透镜：Kaggle「120 years of Olympic history」(heesoo37) 的公开镜像（plotly/datasets，失败时依次回退 jsdelivr、ghproxy），仅保留夏季奖牌行的姓名、性别、年龄、NOC、年份、项目、小项与奖牌字段。年龄结构直接按该数据集统计（1896–2016），与课程记录**不做行级合并**，姓名保留源值；团体成员行分别计入，不代表独立运动员人数；不含 2020/2024。文件缺失时分析输出 `demographics: null`，前端隐藏年龄模块，其余功能不受影响。下载与转换脚本：`scripts/fetch_external.py`。

历史奖牌表保存在 `data/external/historical_medal_table.csv`，2026-11-05 取自[固定版本源文件](https://raw.githubusercontent.com/moderndive/olympicAthletes/a8de42ee765a875dce97d4d45309585d38b978b8/data-raw/medal_table_summary.csv)，SHA-256 为 `a3deb5cbe400acfd06dbf0b9e36689c79765cafe6db1deacda313d72e307c5ac`。源表署名 Chester Ismay、[R. Griffin](https://github.com/rgriff23/Olympic_history) 与 [Olympedia](https://www.olympedia.org/)。展示时选用主分析的夏奥届次，合计1956分列赛场。2024另用项目内法国政府快照。两个历史代码异写 LIB/LBN、ROT/EOR 对齐，其余历史代表团按原代码保留。早期混合奖牌用源表的 MIX 标签单列。历史首秀以课程记录和奖牌表共同覆盖的最早届次为准。

举重级别、板球赛程、冠军培养路线及跨城赛场的逐条来源见 `config/olympic_stories.json`。赛场条数按课程数据的 Year、研究项目组、City 三项查询，地图使用地点的近似经纬度。底图为 [Natural Earth 1:110m 陆地](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/)，[公共领域](https://www.naturalearthdata.com/about/terms-of-use/)。[固定版本 GeoJSON](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/f1890d9f152c896d250a77557a5751a93d494776/geojson/ne_110m_land.geojson) 的 SHA-256 为 `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`。等经纬投影为本地 SVG，坐标转换为 x=(经度+180)×2、y=(90−纬度)×2。

文化来源在`config/body_culture.json`及[身体图谱方法](docs/身体图谱设计与方法.md)中逐条列出，只保存摘要和链接，没有整体搬入新闻网页或第三方作品图片。

## 本轮衍生指标与快照一致性

- 守望者（`watchlist`）＝曾获奖、巴黎仍在场、距上枚奖牌最久的代表团；空窗届数按实际举办届次计，"在场"指该届有课程参赛记录。效率（`efficiency`）＝2024各队参赛行与获奖行的转化率，附史上最拥挤领奖台（团体金牌成员行数，1908男子体操团体38行为极值）。姓名陷阱（`nameTraps`）＝同「Name＋NOC」跨度超40年的判定（287组）与真假元老对照卡，仅用于排除合并，不用于确认身份。地缘（`geopolitics`）＝1980/1984缺席名单（前后两邻届均在场口径）与苏联一脉假设合并（获奖行口径思想实验，正式图表各代码分列）。
- 百年追逐（`#medal-race`）读取 country-journeys 的奖牌枚数序列（历史表＋巴黎政府结果），按届累计或当届取前十；苏联、独联体、俄罗斯按历史代码分别出现，不做继承合并。
- 获奖记录占比（`dilution`）＝每届获奖行÷参赛行，另列平均每个获奖席位对应的参赛行数；均为成员记录口径，排除1906。1952年为谷底，近年有所回升；曲线描述记录比例，具体原因需另有分解证据，不能解释为个人获奖概率。
- 王朝链（`dynasties`）保留课程明确小项的精选连续夺金序列；战停届次自然跳过，不补记。仅对韩国射箭女团、中国女子3米跳板、中国乒乓女单追加已核验的2020、2024金牌结果，均为1988–2024十连冠；逐年链接和证据见 [verified_event_continuations.json](data/external/verified_event_continuations.json)。东京来源为World Archery、东京官方结果册、ITTF，巴黎再与政府结果逐项核对；不生成运动员明细行。其他链未续核的空白不视为中断，不宣称完整纪录排名。
- 2028基线预测（`deep.json → forecast2028`）使用最多三个实际参赛届次奖牌枚数的加权均值（1:2:3），零奖牌保留、缺席不补零，至少两次既往参赛。每届先预测，再加入该届误差；主办乘数也只取早于目标年的1988–2020窗口。范围取「实际／预测」的10%与90%分位，明确为80%中央经验范围，校准需至少30个正预测队次和3个既往届次。28届2,751个点预测队次，1,521个范围队次实测命中率93.69%；平均绝对误差2.495枚。1,188个零基线队次不进入乘法范围，其中120次后来获奖，首奖突破是方法盲区。当前历史修订快照不等于当年数据发布版本；不吸收2028赛程、阵容，不保证未来覆盖概率。美国203.5枚外推对应0–610.5枚宽范围，原样保留其粗糙性。
- 巴黎分类核验按 `discipline＋event` 去重329项，原结果代码M157／W151／X14／O7不覆盖。[IOC四页逐项赛程](https://stillmed.olympics.com/media/Documents/Olympic-Games/Paris-2024/Paris-2024-Event-Programme.pdf)第1页将花游团体归女子，第2页将6个马术归Mixed/Open；第3页常设项目151／146／20加第4页新增6／6／0，合计157／152／20。[World Aquatics资格公告](https://www.worldaquatics.com/news/2990453/for-the-first-time-men-eligible-to-compete-in-artistic-swimming-at-the-olympic-games-in-paris-2024)允许花游团体每队最多2名男子，资格与赛程归栏不同。女性事实表历史附表151／22未附逐项映射，不能唯一反推出分类差异的小项，历史图仍按附表。规则、页码和未决说明见 [paris_programme_audit.json](data/external/paris_programme_audit.json)；API可下载带来源的完整329项CSV。
- 国家奖牌增量使用与首奖时间轴相同的枚数序列。令M＝P×s，全球奖池分量＝ΔP×(s₁＋s₀)/2，份额分量＝Δs×(P₁＋P₀)/2，两项之和恰为ΔM。中国2000→2024：33＝8.7593＋24.2407；法国2020→2024：31＝−1.6534＋32.6534。分量是对称恒等式分解，不是因果贡献；实际参赛零奖牌保留，缺席端点不可比，历史代码独立。
- 奖牌供给分解直接读取本地巴黎政府结果，按 `discipline＋event` 分329组。四个格斗类项目的54个双铜牌小项增加54枚；男子单杠、女子跳高、女子双人皮艇500米的并列铜牌增加3枚。男子100米蛙泳为一金两银，增量0。实际329金、330银、385铜，合计1,044；程序保留未归类组和守恒差值，不把无法解释的差异自动归为并列。这里数颁奖结果，团体不数实物奖牌块数。
- 身体图谱 LQ 仅用同一巴黎快照：`(本队该项目当前颜色奖牌／本队当前颜色总奖牌) ÷ (全球该项目当前颜色奖牌／全球当前颜色总奖牌)`。游泳研究组含马拉松游泳。分母为0返回空值；该队当前颜色总量不足20、项目仅1–2枚时提示小样本。LQ表述相对集中程度，不能据此判断训练效率、文化因果或夺牌概率。历史成员记录不与巴黎奖牌枚数拼算LQ。
- 首奖后的两次参赛依据原时间轴中非空的参赛证据寻找。参赛未获奖保留0，缺席为缺口；只观察到0或1次时，将持续判定留空。统计截至2024，历史代码独立，不能据未见后续记录推断队伍将来退出。
- 版本以 `config/release.json` 的 `2026-11-10-v1` 为准。`data/processed/build_manifest.json` 的 schemaVersion 2 保存基础、深度分析共同版本与7个输出、11个外部输入的文件字节数和SHA-256。运行准备与打包先校验再使用；`deliverables/manifest.json` 保存同版答卷Word与PDF的哈希和页数；发布包另含 `RELEASE_MANIFEST.json` 核验源文件、配置、数据及素材。原始课程CSV与其已核验哈希未改变。

## 软件、字体与AI插画

- 第三方依赖与参考作品见[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 字体来自Google Fonts官方端点，OFL原文、来源与哈希位于`frontend/public/media/fonts/`。
- 7张主题插画、3张故事入口立体插画与7套浅色主题背景由内置imagegen生成。原始PNG位于`artifacts/illustrations/`，网站使用保留透明度的WebP副本；入口素材使用`navigation/`子目录，背景使用`backgrounds/`子目录，生产副本位于`frontend/public/media/`下对应位置。完整提示词、生成日期与哈希在`docs/图像生成记录.json`。插画与背景不充当历史照片、真实地图或统计证据。


## 核心观察与外部核验的分工

课程CSV可独立复现：记录口径榜单、八个历史NOC的获奖记录份额曲线、女性参赛／获奖记录比例、归组后的项目之河及11项质量检查。国家曲线不合并历史代码，未见参赛留空，参赛零奖牌保留0。网页奖牌概览另提供法国2024获奖成员记录的原始行入口。

历史奖牌表和巴黎政府结果负责小项奖牌枚数、赛程奖池、累计榜及口径对照；IOC人数和赛程负责核验记录、人数与小项的区别。它们不被反写为课程CSV缺失的运动员行。答卷图4采用课程记录份额，外部结果的事实另作注明。

预测诊断增加朴素基线：在同一个可评估队次集合中，沿用本队上一次实际参赛奖牌数。没有使用目标届结果生成基线，缺席不补零。正／零基线按预测前资料分组，实际获奖≥20枚仅为事后误差诊断。代码在 `scripts/deep_analysis.py::forecast_benchmarks`，聚合结果随deep.json锁定。
