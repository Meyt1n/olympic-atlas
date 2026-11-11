<script setup lang="ts">
import {useLensState} from '../observation'
import {computed, onMounted, ref} from 'vue'
import {ArrowUpRight} from 'lucide-vue-next'
import AtlasTable from './AtlasTable.vue'

interface PodiumRow {noc: string; medal: number; name: string}
interface AthleticsEvent {event: string; label: string; family: string; podium: PodiumRow[]}
interface AthleticsData {source: string; families: {id: string; label: string}[]; events: AthleticsEvent[]}

const props = defineProps<{countries: string[]; names: Record<string, string>}>()
const data = ref<AthleticsData>()
const {family}=useLensState('athletics',{family:''})
const error = ref(false)
const medalNames = ['','金牌','银牌','铜牌']
const teams = computed(() => [...new Set(props.countries)])
const nameOf = (noc: string) => props.names[noc] ?? noc
const rows = computed(() => (data.value?.events ?? []).flatMap(event =>
  event.podium.filter(row => teams.value.includes(row.noc)).map(row => ({
    ...row, event: event.event, family: event.family, label: event.label,
  })),
))
const families = computed(() => (data.value?.families ?? []).map(item => ({
  ...item,
  counts: teams.value.map(noc => rows.value.filter(row => row.noc === noc && row.family === item.id).length),
})))
const maximum = computed(() => Math.max(1, ...families.value.flatMap(item => item.counts)))
const visible = computed(() => family.value ? rows.value.filter(row => row.family === family.value) : rows.value)

async function load() {
  error.value = false
  try {
    const response = await fetch('/api/paris-athletics')
    if (!response.ok) throw new Error('田径小项未读取')
    data.value = await response.json() as AthleticsData
  } catch {
    error.value = true
  }
}
onMounted(load)
</script>

<template>
  <section class="athletics-details atlas-module" aria-labelledby="athletics-details-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">色块之下 / ATHLETICS · PARIS 2024</p><h4 id="athletics-details-title">田径赛场的跑、跳、投、全能</h4></div>
      <p>田径涵盖场地跑、公路跑与竞走、跳跃、投掷及全能五类。点击类别，对比两队在具体小项上的奖牌分布。</p>
    </div>
    <p v-if="error" class="empty-state" role="alert">未能读取小项。 <button class="outline-button" @click="load">重试</button></p>
    <p v-else-if="!data" class="small-note" role="status">正在读取巴黎田径小项…</p>
    <template v-else>
      <div class="athletics-legend" aria-label="图例">
        <span v-for="(noc, index) in teams" :key="noc"><i :class="{second: index === 1}"></i>{{ nameOf(noc) }} · {{ rows.filter(row => row.noc === noc).length }} 枚</span>
        <button type="button" class="text-button" :aria-pressed="family === ''" @click="family = ''">查看全部小项</button>
      </div>
      <div class="athletics-families" role="group" aria-label="田径小项类别">
        <button v-for="item in families" :key="item.id" :aria-pressed="family === item.id"
          @click="family = family === item.id ? '' : item.id">
          <strong>{{ item.label }}</strong>
          <span class="athletics-bars">
            <span v-for="(count, index) in item.counts" :key="teams[index]" class="athletics-bar-row">
              <span class="athletics-bar-track"><i :class="{second: index === 1}" :style="{width: (count / maximum * 100) + '%'}"></i></span>
              <span :aria-label="nameOf(teams[index]) + ' ' + count + ' 枚'">{{ count }}</span>
            </span>
          </span>
        </button>
      </div>
      <AtlasTable class="athletics-event-table" v-if="visible.length" title="田径小项 · 奖牌明细" kicker="PARIS / ATHLETICS" :meta="visible.length+'枚 · 当前两队'" :min-width="640" layout="stack" note="接力按队伍计一枚，类别是阅读分组。">
        <table role="table">
          <thead><tr><th>小项</th><th>代表团</th><th>奖牌</th><th>获奖运动员或队伍</th></tr></thead>
          <tbody>
            <tr v-for="row in visible" :key="[row.event, row.noc, row.medal, row.name].join('|')">
              <td data-label="小项" class="table-key table-text">{{ row.label }}</td><td data-label="代表团">{{ nameOf(row.noc) }}</td>
              <td data-label="奖牌"><span class="table-medal" :data-medal="['','gold','silver','bronze'][row.medal]">{{ medalNames[row.medal] }}</span></td>
              <td data-label="获奖运动员或队伍" class="table-text table-span">{{ row.name }}</td>
            </tr>
          </tbody>
        </table>
      </AtlasTable>
      <p v-else class="empty-state" role="status">所选代表团在该类别下未获田径奖牌。</p>
      <p class="chart-source">法国政府巴黎2024奖牌结果 · 接力按队伍计一枚 · 跑、跳、投等为阅读分组</p>
      <a class="story-source" :href="data.source" target="_blank" rel="noreferrer">核对原始小项表 <ArrowUpRight :size="12"/></a>
    </template>
  </section>
</template>
