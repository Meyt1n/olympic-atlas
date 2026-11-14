<script setup lang="ts">
import {useLensState} from '../observation'
import {computed, nextTick, onMounted, ref, watch, toRefs} from 'vue'
import {ArrowUpRight, ChevronLeft, ChevronRight, Flag, Sparkles} from 'lucide-vue-next'
import Chart from './Chart.vue'
import AtlasTable from './AtlasTable.vue'
import AthleteRoute from './AthleteRoute.vue'
import ExplorationPanel from './ExplorationPanel.vue'
import {useObservation} from '../observation'
import {colors, num} from '../charts'
import type {Selection} from '../editionLens'
import {medalMetrics, medalTotal, type AthleteStory, type Journey, type JourneyData, type JourneyPoint, type MedalMetric, type ProfileCase} from '../olympicStories'

const props = defineProps<{country: string; year: number; names: Record<string, string>; athlete?: AthleteStory; research?: boolean}>()
const emit = defineEmits<{inspect: [value: {country: string; year: number; sport?: string}];pick:[value:Selection]}>()
const data = ref<JourneyData>()
const busy = ref(true)
const failure = ref(false)
const observation = useObservation()
const country = ref(observation.journeyCountry || props.country)
const year = ref(props.year)
const {journeyMetric: metric} = toRefs(observation)
const {query,filter,page}=useLensState('journeys',{query:'',filter:'all',page:1})
const pageSize = 8
const detail = ref<HTMLElement>()
const recommended = ['CHN', 'USA', 'ALB', 'LCA', 'DMA', 'CPV', 'SMR', 'EOR']
const selectedProfiles = [
  {noc:'USA',year:2024,sport:'Swimming',label:'游泳',note:'追踪大学培养网络与跨国参赛经历。'},
  {noc:'CHN',year:2024,sport:'Table Tennis',label:'乒乓球',note:'从当届小项回看乒乓外交与项目记忆。'},
  {noc:'URS',year:1988,sport:'Gymnastics',label:'体操',note:'保留苏联代表团自身轨迹，1992 年独联体队另列。'},
  {noc:'GDR',year:1988,sport:'Swimming',label:'游泳',note:'用 1988 届和西德做同期对照。'},
  {noc:'FRG',year:1988,sport:'Athletics',label:'田径',note:'与东德平行阅读，代码分别计数。'},
  {noc:'GER',year:1992,sport:'Rowing',label:'赛艇',note:'定位德国重统一后的首届夏奥。'},
  {noc:'JPN',year:1964,sport:'Judo',label:'柔道',note:'从东京主办届读柔道进入奥运的历史。'},
  {noc:'KOR',year:2000,sport:'Taekwondo',label:'跆拳道',note:'从正式奖牌项目起点追问跨国传播。'},
]

const team = computed(() => data.value?.teams.find(row => row.noc === country.value))
const firstTeams = computed(() => data.value?.teams.filter(row => !row.special && row.firstMedal === 2024) ?? [])
const pointIndex = computed(() => data.value?.years.indexOf(year.value) ?? -1)
const point = computed(() => team.value?.points[pointIndex.value] ?? null)
const canInspect = computed(() => Boolean(point.value?.recordNoc && props.names[point.value.recordNoc]))
const previouslyAwarded = computed(() => data.value?.teams.filter(row => row.points.at(-1) && !medalTotal(row.points.at(-1)) && row.firstMedal !== null).length ?? 0)
const stillWaiting = computed(() => data.value?.teams.filter(row => row.points.at(-1) && row.firstMedal === null).length ?? 0)
const results = computed(() => {
  const search = query.value.trim().toLowerCase()
  const aliases = data.value?.aliases ?? {}
  return (data.value?.teams ?? []).filter(row => {
    if (search && ![row.noc, row.name, ...Object.keys(aliases).filter(key => aliases[key] === row.noc)].some(value => value.toLowerCase().includes(search))) return false
    if (filter.value === 'first') return !row.special && row.firstMedal === 2024
    if (filter.value === 'waiting') return !!row.points.at(-1) && row.firstMedal === null
    if (filter.value === 'return') return !!row.points.at(-1) && !medalTotal(row.points.at(-1)) && row.firstMedal !== null
    return true
  }).sort((a, b) => priority(a.noc) - priority(b.noc) || a.name.localeCompare(b.name, 'zh-CN'))
})
const pageCount = computed(() => Math.max(1, Math.ceil(results.value.length / pageSize)))
function thumbnail(row: Journey, sharedMax?: number) {
  const totals = row.points.map(value => value ? medalTotal(value) : null)
  const max = sharedMax ?? Math.max(1, ...totals.map(value => value ?? 0))
  const location = (index: number) => ({x: 4 + index * 144 / Math.max(1, totals.length - 1), y: 37 - (totals[index] ?? 0) / max * 32})
  let drawing = false
  const path = totals.map((value, index) => {
    if (value === null) {
      drawing = false
      return ''
    }
    const {x, y} = location(index)
    const xy = `${x.toFixed(1)},${y.toFixed(1)}`
    const segment = (drawing ? 'L' : 'M') + xy
    drawing = true
    return segment
  }).join('')
  const firstIndex = row.points.findIndex(value => value !== null)
  const winIndex = totals.findIndex(value => (value ?? 0) > 0)
  return {row, path, max, start: location(firstIndex), win: winIndex >= 0 ? location(winIndex) : null}
}
const thumbnails = computed(() => results.value.slice((page.value - 1) * pageSize, page.value * pageSize).map(row => thumbnail(row)))
const middleEdition = computed(() => {
  const years = data.value?.years ?? []
  const index = Math.floor((years.length - 1) / 2)
  return years.length > 2 ? {year: years[index], fraction: index / (years.length - 1)} : null
})
const profiles = computed<ProfileCase[]>(() => {
  const teams = selectedProfiles.flatMap(profile => {
    const row = data.value?.teams.find(team => team.noc === profile.noc)
    return row ? [{profile,row}] : []
  })
  const max = Math.max(1,...teams.flatMap(({row}) => row.points.map(medalTotal)))
  return teams.map(({profile,row}) => ({profile,...thumbnail(row,max)}))
})

function priority(noc: string) {
  const index = recommended.indexOf(noc)
  return index < 0 ? recommended.length : index
}

function updateCountry(noc: string) {
  const canonical = data.value?.aliases[noc] ?? noc
  if (data.value?.teams.some(row => row.noc === canonical)) country.value = canonical
}

async function load() {
  busy.value = true
  failure.value = false
  try {
    const response = await fetch('/api/country-journeys')
    if (!response.ok) throw new Error('旅程数据读取失败')
    data.value = await response.json() as JourneyData
    updateCountry(observation.journeyCountry || props.country)
  } catch {
    failure.value = true
  } finally {
    busy.value = false
  }
}

onMounted(load)
watch(() => props.country, value => {if(value !== (point.value?.recordNoc ?? country.value))updateCountry(value)})
watch(() => observation.journeyCountry, value => {if(value)updateCountry(value)})
watch(() => props.year, value => { year.value = value })
watch(() => props.research, enabled => {
  if(enabled){
    updateCountry(props.country)
    year.value=props.year
  }
})
watch([query, filter], () => { page.value = 1 })
defineExpose({profiles})

async function openJourney(noc: string, edition?: number) {
  updateCountry(noc)
  if (edition !== undefined) year.value = edition
  syncSelection()
  await nextTick()
  detail.value?.scrollIntoView({behavior: 'auto', block: 'start'})
}

function syncSelection(){
  observation.journeyCountry=country.value
  const noc=point.value?.recordNoc??team.value?.noc
  emit('pick',{year:year.value,country:noc&&props.names[noc]?noc:undefined})
}
function selectJourneyYear(edition:number){
  year.value=edition
  syncSelection()
}

function labelFor(row: Journey, edition: number, value: JourneyPoint | null) {
  if (edition === row.debut && edition === row.firstMedal) return '首秀即获奖'
  if (edition === row.debut) return '首次参赛'
  if (edition === row.firstMedal) return '首次获奖'
  if (!value) return '未见参赛记录'
  return medalTotal(value) ? '获奖' : '参赛未获奖'
}

function valueFor(value: JourneyPoint) {
  if (metric.value === 'total') return medalTotal(value)
  return value.medals[metric.value === 'gold' ? 0 : metric.value === 'silver' ? 1 : 2]
}

const chart = computed(() => {
  if (!team.value || !data.value) return {}
  const selected = team.value
  const years = data.value.years
  const values = selected.points.map(value => value === null ? null : valueFor(value))
  const landmarkIndexes = [selected.debut, selected.firstMedal].flatMap(edition => edition === null ? [] : [years.indexOf(edition)])
  const labelEdition = (index: number) => landmarkIndexes.includes(index)
    || index === 0 || index === years.length - 1
    || (index % 4 === 0 && landmarkIndexes.every(landmark => Math.abs(landmark - index) > 3))
  const milestone = (edition: number, symbol: string, color: string, caption: string) => {
    const index = years.indexOf(edition)
    return {
      name: String(edition), coord: [String(edition), values[index]], symbol, symbolSize: 13,
      itemStyle: {color, borderColor: '#fffdf7', borderWidth: 1.5},
      label: {show: true, formatter: caption, color, fontSize: 11, distance: 5,
        position: index < 2 ? 'right' : index >= years.length - 2 ? 'left' : 'top'},
    }
  }
  const markers = [
    ...(selected.debut === selected.firstMedal ? [] : [milestone(selected.debut, 'circle', '#1d847a', '首秀')]),
    ...(selected.firstMedal === null ? [] : [milestone(selected.firstMedal, 'diamond', '#b65c32', selected.debut === selected.firstMedal ? '首秀即获奖' : '首奖')]),
  ]
  const tooltip = (value: unknown) => {
    const edition = Number(value)
    const index = years.indexOf(edition)
    if (index < 0) return ''
    const item = selected.points[index]
    return [`${edition} · ${labelFor(selected, edition, item)}`,
      item ? `共 ${num(medalTotal(item))} 枚 · 金 ${item.medals[0]} / 银 ${item.medals[1]} / 铜 ${item.medals[2]}` : '该届无参赛或奖牌记录'].join('\n')
  }
  return {
    grid: {left: 12, right: 22, top: 34, bottom: 51, containLabel: true},
    tooltip: {trigger: 'axis', renderMode: 'richText', formatter: (params: {axisValue?: string}[]) => tooltip(params[0]?.axisValue)},
    xAxis: {type: 'category', data: years.map(String), boundaryGap: true,
      axisLabel: {interval: labelEdition, hideOverlap: true, showMinLabel: true, showMaxLabel: true, fontSize: 11},
      axisTick: {show: false}, axisLine: {lineStyle: {color: '#c1c8c8'}}},
    yAxis: {type: 'value', name: '枚', min: 0, minInterval: 1, max: values.some(value => (value ?? 0) > 0) ? undefined : 1,
      splitNumber: 4, splitLine: {lineStyle: {color: '#e4e5de'}}},
    dataZoom: [{type: 'slider', height: 13, bottom: 10, filterMode: 'none', showDataShadow: false}],
    series: [{
      name: medalMetrics.find(item => item.id === metric.value)?.label, type: 'line', data: values,
      connectNulls: false, showSymbol: true, symbol: 'circle', symbolSize: 6, smooth: false,
      lineStyle: {color: colors[0], width: 2.4}, itemStyle: {color: colors[0]},
      markPoint: {data: markers, tooltip: {formatter: (params: {name: string}) => tooltip(params.name)}},
    }],
  }
})

function pickPoint(params: {name?: string}) {
  const edition = Number(params.name)
  if (data.value?.years.includes(edition)) selectJourneyYear(edition)
}

function inspect() {
  if (point.value?.recordNoc && canInspect.value) emit('inspect', {country: point.value.recordNoc, year: year.value})
}
</script>

<template>
  <section id="country-journeys" class="atlas-module country-journeys" aria-labelledby="journey-title" :aria-busy="busy">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">一队一条时间轴 / ROAD TO THE PODIUM</p><h3 id="journey-title">从奥运首秀，到首登领奖台。</h3></div>
      <p>沿着三十届夏奥时间线，观察各代表团何时首次亮相、历经几届夺得首牌，以及突破之后的长期走势。</p>
    </div>
    <p v-if="busy" class="small-note" role="status">正在读取代表团奥运时间轴…</p>
    <div v-else-if="failure" class="empty-state" role="alert">暂时无法读取代表团时间轴。 <button class="outline-button" @click="load">重试</button></div>
    <template v-else-if="data && team">
      <div ref="detail" class="journey-detail">
        <div class="journey-controls">
          <label class="control-group">代表团
            <select v-model="country" aria-label="时间轴代表团" @change="syncSelection">
              <option v-for="row in data.teams" :key="row.noc" :value="row.noc">{{ row.name }} · {{ row.noc }}</option>
            </select>
          </label>
          <div class="segmented" role="group" aria-label="时间轴奖牌类别">
            <button v-for="item in medalMetrics" :key="item.id" :class="{selected: metric === item.id}"
              :aria-pressed="metric === item.id" @click="metric = item.id">{{ item.label }}</button>
          </div>
        </div>
        <div class="journey-milestones">
          <article>
            <Flag :size="17"/><span>资料中首次参赛</span><strong>{{ team.debut }}</strong>
            <small>累计 {{ team.editions }} 个有参赛证据的届次</small>
          </article>
          <article>
            <Sparkles :size="17"/><span>首次获奖</span><strong>{{ team.firstMedal ?? '尚未获奖' }}</strong>
            <small>{{ team.firstMedalEdition ? `第 ${team.firstMedalEdition} 次参赛获奖` : '统计至巴黎 2024' }}</small>
          </article>
        </div>
        <Chart interaction="点击年份查看当届金银铜明细 · 拖动滑块缩放历史区间" :option="chart" :label="team.name+' · 历届夏奥奖牌走势'" :height="320"
          source="奖牌 / 枚 · 历史奖牌表与巴黎政府结果 · 圆点为首秀、菱形为首奖 · 断点表示未见参赛证据"
          @select="pickPoint"/>
        <div class="journey-stations" role="group" aria-label="查看各届参赛和奖牌状态">
          <button v-for="(edition, index) in data.years" :key="edition"
            :class="{missing: !team.points[index], awarded: medalTotal(team.points[index]), debut: edition === team.debut, breakthrough: edition === team.firstMedal}"
            :aria-label="`${edition} 年，${labelFor(team, edition, team.points[index])}`" :aria-pressed="year === edition" @click="selectJourneyYear(edition)">
            <i aria-hidden="true"></i><span>{{ edition }}</span>
          </button>
        </div>
        <div class="journey-readout" aria-live="polite">
          <div>
            <strong>{{ year }} · {{ data.cities[pointIndex] }}</strong>
            <span>{{ labelFor(team, year, point) }}</span>
            <p v-if="point">共 {{ medalTotal(point) }} 枚 · 金 {{ point.medals[0] }} · 银 {{ point.medals[1] }} · 铜 {{ point.medals[2] }}</p>
            <p v-if="point && point.records === null">该届参赛记录见于历史奖牌表，赛题 CSV 未载入明细。</p>
          </div>
          <button v-if="canInspect" class="outline-button" @click="inspect">查看同届身体图谱 <ArrowUpRight :size="13"/></button>
        </div>
        <details class="method-details journey-method">
          <summary>查看逐届明细与统计口径</summary>
          <p>参赛状态综合赛题CSV与历史奖牌表核定，奖牌数统一用「枚」（团体按小项结果计一枚）。1956年合并墨尔本与斯德哥尔摩，东京沿用届次年份2020。</p>
          <p>缺少参赛证据时留空，有参赛证据且未获奖时记0。</p>
          <p class="story-links"><a :href="data.sources.historical" target="_blank" rel="noreferrer">历史奖牌表 <ArrowUpRight :size="12"/></a><a :href="data.sources.paris" target="_blank" rel="noreferrer">巴黎政府结果 <ArrowUpRight :size="12"/></a></p>
          <AtlasTable :title="team.name+' · 逐届奖牌账本'" kicker="JOURNEY / EDITION INDEX" meta="奖牌 / 枚 · 实际举办届次" :active-row="year" :min-width="570" note="圆点标首秀、菱形标首奖；「—」为未见参赛证据，0为参赛无奖。">
            <table role="table">
              <thead><tr><th>届次</th><th>参赛状态</th><th data-numeric data-medal="gold">金</th><th data-numeric data-medal="silver">银</th><th data-numeric data-medal="bronze">铜</th><th data-numeric>共 / 枚</th></tr></thead>
              <tbody><tr v-for="(edition, index) in data.years" :key="edition" :class="{'table-current':edition===year,'table-muted':!team.points[index]}">
                <td class="table-key"><span class="table-milestone" :class="{'table-milestone--first':edition===team.firstMedal,'table-milestone--debut':edition===team.debut&&edition!==team.firstMedal}">{{ edition }}</span></td><td><span class="table-status" :class="{'table-status--first':edition===team.firstMedal}">{{ labelFor(team, edition, team.points[index]) }}</span></td>
                <td data-numeric data-medal="gold">{{ team.points[index]?.medals[0] ?? '—' }}</td>
                <td data-numeric data-medal="silver">{{ team.points[index]?.medals[1] ?? '—' }}</td>
                <td data-numeric data-medal="bronze">{{ team.points[index]?.medals[2] ?? '—' }}</td>
                <td data-numeric class="table-key">{{ team.points[index] ? medalTotal(team.points[index]) : '—' }}</td>
              </tr></tbody>
            </table>
          </AtlasTable>
        </details>
        <section id="first-medal-followup" class="journey-followup" aria-labelledby="followup-title">
          <div class="atlas-module-heading"><div><p class="eyebrow">AFTER THE FIRST / 首奖之后</p><h4 id="followup-title">零的突破之后，奖牌能否延续？</h4></div><p>追踪首奖之后的两次实际参赛，跳过未见参赛证据的届次。此处固定统计全部奖牌枚数，区分再次获奖、参赛无奖与观察不足。</p></div>
          <div class="route-picks" role="group" aria-label="首奖之后的案例"><button v-for="noc in ['FIJ','KOS','LCA','SMR']" :key="noc" :aria-pressed="country===noc" @click="openJourney(noc,2024)">{{data.teams.find(t=>t.noc===noc)?.name ?? noc}}</button></div>
          <p v-if="!team.firstMedal" class="scope-note">{{team.name}}截至巴黎2024未见夏奥获奖记录，尚不能观察首奖后的延续。</p>
          <template v-else>
            <div class="followup-stops" :data-followup-country="team.noc">
              <button class="followup-stop breakthrough" @click="selectJourneyYear(team.firstMedal!)"><small>首次获奖</small><strong>{{team.firstMedal}}</strong><span>{{medalTotal(team.points[data.years.indexOf(team.firstMedal)])}} 枚</span></button>
              <template v-for="index in [0,1]" :key="index">
                <button v-if="team.followup.participations[index]" class="followup-stop" :class="{zero:!team.followup.participations[index].total}" @click="selectJourneyYear(team.followup.participations[index].year)"><small>之后第 {{index+1}} 次实际参赛</small><strong>{{team.followup.participations[index].year}}</strong><span>{{team.followup.participations[index].total}} 枚</span><em v-if="!team.followup.participations[index].total">参赛，未获奖</em></button>
                <article v-else class="followup-stop pending"><small>之后第 {{index+1}} 次实际参赛</small><strong>待观察</strong><span>截至2024无后续观测</span></article>
              </template>
            </div>
          </template>
        </section>
        <AthleteRoute v-if="athlete && team.noc === athlete.noc" :story="athlete"/>
      </div>
      <div class="first-medal-notes">
        <p class="eyebrow">巴黎 2024 / 首奖新军</p>
        <p>巴黎2024有<b>{{ previouslyAwarded + stillWaiting }}</b>支参赛代表团未获奖：其中<b>{{ previouslyAwarded }}</b>支曾有奖牌记录，<b>{{ stillWaiting }}</b>支截至巴黎未在这份夏奥奖牌表中获奖。同届有四支代表团迎来首枚奖牌，可点下方案例查看。</p>
        <div class="route-picks" role="group" aria-label="巴黎首奖故事">
          <button v-for="row in firstTeams" :key="row.noc" :aria-pressed="team.noc === row.noc"
            @click="openJourney(row.noc, 2024)">{{ row.name }} · 第 {{ row.firstMedalEdition }} 次参赛获奖 <ArrowUpRight :size="12"/></button>
        </div>
      </div>
      <ExplorationPanel name="journey-index" label="全部代表团的时间轴图集">
      <div class="journey-index">
        <div class="atlas-module-heading">
          <div><p class="eyebrow">代表团图集 / {{ data.teams.length }} 条轨迹</p><h4>232 支代表团的百年轨迹</h4></div>
          <p>横轴为夏奥届次，纵轴为奖牌总数（枚），各队独立缩放。点击卡片查看逐届明细。</p>
        </div>
        <div class="journey-controls">
          <label class="control-group">查找代表团<input v-model="query" type="search" placeholder="输入名称或代码" aria-label="搜索代表团"/></label>
          <label class="control-group">筛选轨迹<select v-model="filter" aria-label="筛选首奖或未获奖代表团">
            <option value="all">全部代表团</option><option value="first">巴黎首夺奖牌</option>
            <option value="waiting">巴黎参赛，夏奥尚无奖牌记录</option><option value="return">历史曾获奖，巴黎零奖牌</option>
          </select></label>
        </div>
        <div v-if="thumbnails.length" class="journey-grid">
          <button v-for="item in thumbnails" :key="item.row.noc" class="journey-thumbnail" :aria-pressed="team.noc === item.row.noc"
            :aria-label="`查看${item.row.name}的奥运时间轴`"
            :aria-description="`${data.years[0]} 至 ${data.years.at(-1)} 年，纵轴范围为 0 至 ${item.max} 枚`" @click="openJourney(item.row.noc)">
            <span><strong>{{ item.row.name }}</strong><small>{{ item.row.noc }}</small></span>
            <span class="journey-thumbnail-chart" aria-hidden="true">
              <span class="spark-values"><span>{{ item.max }}</span><span>0</span></span>
              <svg viewBox="4 5 144 32" preserveAspectRatio="none">
                <path class="spark-guide" d="M4 5H148"/>
                <path class="spark-axis" d="M4 5V37H148M148 37v2"/>
                <path v-if="middleEdition" class="spark-axis spark-middle-tick" :d="`M${4 + middleEdition.fraction * 144} 37v2`"/>
                <path class="spark-line" :d="item.path"/>
                <circle :cx="item.start.x" :cy="item.start.y" r="2.8" class="spark-debut"/>
                <circle v-if="item.win" :cx="item.win.x" :cy="item.win.y" r="3.1" class="spark-medal"/>
              </svg>
              <span class="spark-years">
                <span>{{ data.years[0] }}</span>
                <span v-if="middleEdition" class="spark-middle-year" :style="{left: `${middleEdition.fraction * 100}%`}">{{ middleEdition.year }}</span>
                <span>{{ data.years.at(-1) }}</span>
              </span>
            </span>
            <span class="journey-thumbnail-notes">首秀 {{ item.row.debut }} <i></i>{{ item.row.firstMedal ? '首奖 '+item.row.firstMedal : '尚未获奖' }}</span>
          </button>
        </div>
        <p v-else class="empty-state" role="status">未找到符合筛选条件的代表团。</p>
        <div v-if="results.length" class="journey-pagination">
          <span aria-live="polite">共 {{ results.length }} 队 · 第 {{ page }} / {{ pageCount }} 页</span>
          <button class="outline-button" :disabled="page === 1" @click="page--"><ChevronLeft :size="15"/>上一页</button>
          <button class="outline-button" :disabled="page >= pageCount" @click="page++">下一页<ChevronRight :size="15"/></button>
        </div>
      </div>
      </ExplorationPanel>
    </template>
  </section>
</template>
