<script setup lang="ts">
import {useLensState} from '../observation'
import {computed, ref} from 'vue'
import {ArrowUpRight} from 'lucide-vue-next'
import type {OlympicStories, WeightEdition} from '../olympicStories'

const props = defineProps<{sport: string; story: OlympicStories}>()
const emit = defineEmits<{pick: [sport: string]}>()
const {gender,chosen}=useLensState('programme',{gender:'men' as 'men'|'women',chosen:''})
const editions = computed(() => props.story.weightlifting)
const isCricket = computed(() => props.sport === 'Cricket')
const genderLabel = computed(() => gender.value === 'men' ? '男子' : '女子')
const groups = ['men', 'women'] as const
const eventCount = (edition: WeightEdition) => edition.men.length + edition.women.length
const retained = computed(() => groups.reduce((sum, group) =>
  sum + editions.value[1][group].filter(weight => editions.value[2][group].includes(weight)).length, 0))
const links = computed(() => editions.value.slice(0, -1).flatMap((edition, column) =>
  edition[gender.value].flatMap((weight, index) => {
    const nextIndex = editions.value[column + 1][gender.value].indexOf(weight)
    if (nextIndex < 0) return []
    const x = 100 + column * 200, y = 21 + index * 29, end = 21 + nextIndex * 29
    return [{weight, path: `M${x},${y} C${x + 80},${y} ${x + 120},${end} ${x + 200},${end}`}]
  }),
))

function selectGender(value: 'men'|'women') {
  gender.value = value
  chosen.value = ''
}
</script>

<template>
  <section id="sport-programme" class="atlas-module sport-programme" aria-labelledby="sport-programme-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">赛程微调与重返 / PROGRAMME NOTES</p><h3 id="sport-programme-title">赛场菜单的重写：缩编与回归</h3></div>
      <div class="route-picks" role="group" aria-label="选择项目变迁案例">
        <button :aria-pressed="!isCricket" @click="emit('pick', 'Weightlifting')">举重级别演变</button>
        <button :aria-pressed="isCricket" @click="emit('pick', 'Cricket')">板球百年回归</button>
      </div>
    </div>
    <template v-if="!isCricket">
      <p class="programme-intro">从2016年里约到2024年巴黎，举重奖牌小项由<b>{{ eventCount(editions[0]) }}</b>项减至<b>{{ eventCount(editions[2]) }}</b>项，东京与巴黎仅有<b>{{ retained }}</b>个同组同名级别。点击公斤级按钮，沿细线查看跨届保留情况。</p>
      <div class="section-controls"><div class="segmented" role="group" aria-label="举重性别组">
        <button :class="{selected: gender === 'men'}" :aria-pressed="gender === 'men'" @click="selectGender('men')">男子</button>
        <button :class="{selected: gender === 'women'}" :aria-pressed="gender === 'women'" @click="selectGender('women')">女子</button>
      </div></div>
      <div class="programme-headings">
        <div v-for="edition in editions" :key="edition.year">
          <span>{{ edition.city }} {{ edition.year }}</span><strong>{{ eventCount(edition) }} <small>项</small></strong>
        </div>
      </div>
      <div class="programme-lanes">
        <svg viewBox="0 0 600 240" preserveAspectRatio="none" aria-hidden="true">
          <path v-for="link in links" :key="link.path" :d="link.path"
            :class="{active: chosen === link.weight}" vector-effect="non-scaling-stroke"/>
        </svg>
        <div v-for="edition in editions" :key="edition.year" class="programme-classes">
          <button v-for="weight in edition[gender]" :key="weight" :aria-pressed="chosen === weight"
            :aria-label="`${edition.year} ${genderLabel} ${weight} 公斤级`" @click="chosen = chosen === weight ? '' : weight">{{ weight }} kg</button>
        </div>
      </div>
      <p v-if="chosen" class="programme-selection" aria-live="polite">
        <b>{{ genderLabel }} {{ chosen }} kg</b>
        <span v-for="edition in editions" :key="edition.year">{{ edition.year }} {{ edition[gender].includes(chosen) ? '设有该级别' : '未设该级别' }}</span>
      </p>
      <p class="story-links">
        <a v-for="edition in editions" :key="edition.year" :href="edition.source" target="_blank" rel="noreferrer">{{ edition.city }}级别资料 <ArrowUpRight :size="12"/></a>
      </p>
    </template>
    <template v-else>
      <div class="cricket-return">
        <div><span class="eyebrow">历史举办</span><strong>{{ story.cricket.pastYear }}</strong><h4>巴黎 · 板球首秀</h4><p>{{ story.cricket.teams }}支代表团参赛 · {{ story.cricket.records }}条赛题记录</p></div>
        <div class="cricket-gap">
          <svg viewBox="0 0 180 46" preserveAspectRatio="none" aria-hidden="true"><path d="M3 39 Q90 0 177 39" fill="none" stroke="currentColor" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/></svg>
          <span>相隔 {{ story.cricket.futureYear - story.cricket.pastYear }} 年</span>
        </div>
        <div><span class="eyebrow">已确认赛程</span><strong>{{ story.cricket.futureYear }}</strong><h4>洛杉矶 · 板球重返奥运</h4><p>已确认设项：{{ story.cricket.futureEvents.join('、') }}</p></div>
      </div>
      <p class="story-links"><a :href="story.cricket.source" target="_blank" rel="noreferrer">IOC 洛杉矶2028板球资格与赛制公告 <ArrowUpRight :size="12"/></a></p>
    </template>
  </section>
</template>
