<script setup lang="ts">
import {useLensState} from '../observation'
import {computed, ref} from 'vue'
import {ArrowUpRight, MoveRight} from 'lucide-vue-next'
import OlympicRouteMap from './OlympicRouteMap.vue'
import type {VenueStory} from '../olympicStories'

const props = defineProps<{cases: VenueStory[]}>()
const emit = defineEmits<{records: [story: VenueStory]}>()
const {selected}=useLensState('venue',{selected:2024})
const story = computed(() => props.cases.find(item => item.year === selected.value))
</script>

<template>
  <section id="venue-atlas" class="atlas-module venue-atlas" aria-labelledby="venue-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">主办地与赛场 / WHERE THE GAMES HAPPENED</p><h3 id="venue-title">同一届奥运，另一座赛场。</h3></div>
      <p>对照主办城市、比赛地点和课程数据的 City 字段。点选一个案例，再打开对应原始记录。</p>
    </div>
    <div class="route-picks" role="group" aria-label="选择跨城赛场案例">
      <button v-for="item in cases" :key="item.year" :aria-pressed="selected === item.year"
        @click="selected = item.year">{{ item.year }} · {{ item.label }}</button>
    </div>
    <div v-if="story" class="venue-layout">
      <figure>
        <OlympicRouteMap :points="[story.host, story.venue]" :label="story.host.label + '到' + story.venue.label + '的场地对照'"/>
        <figcaption>绿色点是主办城市，橙色点是实际赛场。连线表示地点关系 · Natural Earth 陆地底图</figcaption>
      </figure>
      <div class="venue-reading" aria-live="polite">
        <p class="eyebrow">{{ story.year }} · {{ story.label }}</p>
        <div class="venue-cities"><span><small>主办城市</small><strong>{{ story.host.label }}</strong></span>
          <MoveRight :size="20"/><span><small>实际赛场</small><strong>{{ story.venue.label }}</strong></span></div>
        <p>{{ story.note }}</p>
        <p>课程记录写作 <code>{{ story.recordCity }}</code>，共 <b>{{ story.records }}</b> 条，涉及 <b>{{ story.teams }}</b> 支代表团。</p>
        <div class="venue-actions">
          <button class="outline-button" @click="emit('records', story)">查看对应原始记录</button>
          <a class="story-source" :href="story.source" target="_blank" rel="noreferrer">IOC 赛场依据 <ArrowUpRight :size="12"/></a>
        </div>
      </div>
    </div>
  </section>
</template>
