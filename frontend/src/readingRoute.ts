import type {Observation} from './observation'

export interface ReadingStop {
  id: string
  title: string
  note: string
  evidence: string
  preset?: Partial<Omit<Observation, 'page' | 'topic' | 'anchor' | 'reading' | 'explorations'>>
}

export const readingRoute: ReadingStop[] = [
  {
    id: 'rank-bridge',
    title: '同一届，荷兰为什么换了名次？',
    note: '巴黎荷兰有 67 条成员金牌记录和 15 枚小项金牌。两支曲棍球队贡献了其中的 35 条和 2 枚。',
    evidence: '课程 CSV 按获奖成员计条，巴黎独立赛果按获奖个人或队伍计枚。金牌数相同的队伍共享名次。',
    preset: {year: 2024, country: 'NED', sport: 'Hockey', bridgeMetric: 'gold'},
  },
  {
    id: 'medal-ledger',
    title: '统一用“枚”，怎样读一张奖牌榜？',
    note: '巴黎美国 126 枚、中国 91 枚。用同一单位，还可以从当届切到历史累计。',
    evidence: '1896—2020 使用历史奖牌表，2024 使用法国体育主管部门逐小项赛果。排除 1906。',
    preset: {year: 2024, rankBasis: 'official', rankMetric: 'total', ledgerScope: 'edition', ledgerBasis: 'medals', ledgerMetric: 'total'},
  },
  {
    id: 'award-supply',
    title: '领奖台变多，奖牌总量怎样变？',
    note: '巴黎 329 个小项颁出 1,044 枚奖牌。双铜牌与并列结果解释了为何总量超过每项三枚。',
    evidence: 'IOC 正式赛程与法国逐小项赛果相互核对。每个获奖个人或队伍计一枚。',
    preset: {year: 2024},
  },
  {
    id: 'medal-race',
    title: '把榜单逐届播放，谁曾到达榜首？',
    note: '从 1980 年苏联领先到 1984 年美国领先，逐届图把榜首更替放回了时间轴。',
    evidence: '按当届奖牌总枚数取前十。播放或切换届次可对照各队名次，历史代表团按原代码统计。',
    preset: {year: 1980, lenses: {race: {mode: 'edition'}}},
  },
  {
    id: 'medal-map',
    title: '把时间轴上的奖牌放回地图，分布在哪里？',
    note: '巴黎有 92 支代表团获奖。点地图上的代表团，可以沿着它的历届成绩继续追踪。',
    evidence: '圆面积表示巴黎政府结果表的奖牌总枚数。无单一落点的代表团可以在下拉框查询。',
    preset: {year: 2024, lenses: {map: {region: 'world', winnersOnly: true}}},
  },
  {
    id: 'country-record-trajectories',
    title: '选定几支代表团，获奖份额怎样变化？',
    note: '中国占当届全部获奖记录的份额，从 1984 年的 5.0% 升至 2024 年的 7.4%。',
    evidence: '八条曲线共用当届获奖记录总数作分母。苏联、东德和西德分别统计，未见参赛记录的年份留空。',
    preset: {year: 2024, country: 'CHN', basis: 'records', lenses: {trajectory: {since: 1896}}},
  },
  {
    id: 'body-atlas',
    title: '拆开代表团的总数，奖牌来自哪些项目？',
    note: '中国巴黎游泳组拿了 12 枚、跳水 11 枚。放回各自奖池，两组份额分别是 10.8% 和 45.8%。',
    evidence: '游泳组含马拉松游泳，分母为 111 枚，跳水为 24 枚。双人体共用色阶，固定部位对应同一研究项目组。',
    preset: {year: 2024, country: 'CHN', sport: 'Diving', compareMode: 'country', compareCountry: 'JPN', bodyBasis: 'official', bodyMetric: 'total', bodyScale: 'pool'},
  },
  {
    id: 'country-journeys',
    title: '奖牌集中在强项，小代表团怎样突破？',
    note: '斐济 2016 年首获 1 枚奖牌，此后两次实际参赛分别获得 2 枚、1 枚。',
    evidence: '沿首奖时间轴查看参赛与独立奖牌结果。以首奖后的实际参赛次数作为观察窗口。',
    preset: {year: 2024, country: 'FIJ', journeyCountry: 'FIJ', journeyMetric: 'total', lenses: {journeys: {query: '', filter: 'all', page: 1}}},
  },
  {
    id: 'athlete-archive',
    title: '顺着代表团往下查，奖牌记录里的运动员是谁？',
    note: '课程表里的两位 Yuta Watanabe 分别参加羽毛球和篮球。人物档案保留各自的赛历。',
    evidence: '两人的原始 ID 分别是 1541614 和 1901954。结合项目、名单和赛果核验身份。',
    preset: {year: 2024, country: 'JPN', sport: 'Badminton', lenses: {athlete: {chosen: 'watanabe-badminton', chosenYear: 2024}}},
  },
  {
    id: 'women-opportunities',
    title: '从个人回看参赛规模，谁逐渐获得入场机会？',
    note: '巴黎女性占参赛记录的 49.1%，占 IOC 实际参赛人数的 49.0%。',
    evidence: '课程 CSV 为 7,312／14,892 条，IOC 为 5,300／10,813 人。两条曲线各用自己的分母。',
    preset: {year: 2024},
  },
  {
    id: 'women-country-projects',
    title: '全球比例接近一半，各队的情况怎样？',
    note: '巴黎巴西女性贡献了 54／67 条获奖记录，其中足球和排球合计 35 条。',
    evidence: '参赛和获奖分别用各队对应记录总数作分母。团体项目逐成员计条。',
    preset: {year: 2024, country: 'BRA'},
  },
  {
    id: 'age-lens',
    title: '再细看参赛者，不同项目的获奖年龄怎样分布？',
    note: '把获奖年龄放回相应的项目与年代比较，先看样本量，再读年龄分布。',
    evidence: '使用有年龄资料的获奖记录。同一运动员的兼项按相应参赛记录呈现。',
  },
  {
    id: 'sport-river',
    title: '谁能参赛之外，还有哪些项目可参加？',
    note: '拔河和艺术竞赛曾有自己的色带。巴黎霹雳舞首秀，滑板等项目自东京进入夏奥。',
    evidence: '河流带宽为当届参赛记录中的项目份额。正式设项与退出另用赛程核验。',
    preset: {year: 2024, sport: 'Breaking', lenses: {overview: {riverMode: 'share'}}},
  },
  {
    id: 'programme-lens',
    title: '项目的数量变化，怎样从赛程确认？',
    note: '正式小项从雅典 43 项增至巴黎 329 项。巴黎课程表另有 289 种 Event 文本。',
    evidence: '正式小项取 IOC 赛程。课程表保留 Men、Women 等泛化标签，其文本种类另作统计。',
    preset: {year: 2024, sport: 'Weightlifting'},
  },
  {
    id: 'dynasty-board',
    title: '同一个小项存续多年，谁持续站在最高领奖台？',
    note: '中国女子 3 米跳板从 1988 年到 2024 年连续十届夺金。',
    evidence: '按同一代表团同一小项逐届对照。空心点来自课程赛果，近两届实心点经过外部赛果核验。',
    preset: {year: 2024},
  },
  {
    id: 'sprint-lens',
    title: '追过名次之后，能直接比较不同时代的成绩吗？',
    note: '用女子百米决赛做一次对读。比秒数时，同时看当届的计时方式与风速。',
    evidence: '成绩与规则来自独立决赛资料。风速缺失或混用计时方式会影响跨届比较。',
    preset: {year: 1988, lenses: {sprint: {withinLimit: false, selected: 1988}}},
  },
  {
    id: 'paris-counting',
    title: '规则影响成绩的读法，计数也会改变排名吗？',
    note: '巴黎中美各 40 枚金牌，成员金牌记录分别为美国 131 条、中国 71 条。',
    evidence: '用课程表机械去重，美国得到 39 个金牌组。独立逐小项结果核验为 40 枚。',
    preset: {year: 2024, lenses: {overview: {experimentMetric: 'gold'}}},
  },
  {
    id: 'host-lens',
    title: '用两把尺子比较，主办奥运一定会多拿奖吗？',
    note: '美国 1996 年主办届的获奖记录由 224 条升到 259 条，奖牌由 108 枚降到 101 枚。',
    evidence: '比较 1992、1996、2000 三届的成员记录和颁发奖牌。窗口描述数据中的变化。',
    preset: {year: 1996, country: 'USA', lenses: {host: {selected: 1996, measure: 'count'}}},
  },
  {
    id: 'population-medals',
    title: '除了主办因素，怎样把奖牌放回规模背景？',
    note: '将巴黎赛果与世界银行人口、GDP 对齐，191 支代表团匹配成功，零奖牌样本也纳入比较。',
    evidence: '以 NOC 对应经济体代码，使用 2024 年人口和不变价 GDP。匹配缺口在图旁列出。',
    preset: {year: 2024, country: 'CHN'},
  },
  {
    id: 'geopolitics-lens',
    title: '比较奖牌之前，还要问哪些队当届在场？',
    note: '课程表记录的参赛代表团由 1980 年的 80 支增至 1984 年的 140 支。',
    evidence: '对照两次抵制的届次。两邻届均有参赛记录、当届无记录的代表团单独标出。',
    preset: {year: 1980},
  },
  {
    id: 'forecast-lens',
    title: '看清过去的异常之后，历史能外推多远？',
    note: '先看过去的预测误差和朴素基线，再读 2028 的估计范围。',
    evidence: '逐届回测只用被测届次之前的数据。预测区间来自历史误差的经验分位。',
    preset: {year: 2024},
  },
  {
    id: 'quality-checks',
    title: '沿着刚才的判断回查，源表里有哪些问题？',
    note: '11 项体检逐一说明发现和处理决定。近两届有 6,658 条记录的小项名称使用泛化标签。',
    evidence: '检查标记保留在原始字段旁。1906 的 1,733 条记录进入审计，主分析覆盖 30 届正式夏奥。',
    preset: {year: 2024, lenses: {overview: {qualityOpen: 'generic'}}},
  },
  {
    id: 'evidence-trail',
    title: '回到开篇，荷兰曲棍球的证据在哪里？',
    note: '巴黎曲棍球在课程表里用 Men、Women 标记小项。可以逐行核对，再对照正式赛程与赛果。',
    evidence: '原始行带源记录序号。正式赛程取自 IOC 附表，巴黎奖牌枚数取自法国体育主管部门结果。',
    preset: {year: 2024, country: 'NED', sport: 'Hockey', lenses: {evidence: {active: 'event'}}},
  },
  {
    id: 'method-sources',
    title: '从“一张榜单”读到数据出处',
    note: '回看荷兰的 67 条和 15 枚，也可以下载分析数据、项目映射和代表团逐届统计自行复算。',
    evidence: '来源页列出统计版本、外部资料及校验值。原始行与外部赛果可分别追溯。',
    preset: {year: 2024},
  },
]
