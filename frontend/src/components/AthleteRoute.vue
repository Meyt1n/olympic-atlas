<script setup lang="ts">
import {computed, ref} from 'vue'
import {ArrowUpRight} from 'lucide-vue-next'
import OlympicRouteMap from './OlympicRouteMap.vue'
import type {AthleteStory} from '../olympicStories'

const props = defineProps<{story: AthleteStory}>()
const selected = ref(0)
const activePoint = computed(() => props.story.points[selected.value])
</script>

<template>
  <article class="athlete-route" aria-labelledby="athlete-route-title">
    <div>
      <p class="eyebrow">首奖之路 / ATHLETE ROUTE</p>
      <h4 id="athlete-route-title">{{ story.name }} <small>{{ story.latin }}</small></h4>
      <p>{{ story.result }}</p>
      <div class="route-picks" role="group" aria-label="训练路线站点">
        <button v-for="(point, index) in story.points" :key="point.label" type="button"
          :aria-pressed="selected === index" @click="selected = index">{{ point.label }}</button>
      </div>
      <p class="route-note" aria-live="polite"><strong>{{ activePoint.role }}</strong> {{ activePoint.note }}</p>
      <p class="story-links">
        <a v-for="source in story.sources" :key="source.url" :href="source.url" target="_blank" rel="noreferrer">
          {{ source.label }} <ArrowUpRight :size="12"/>
        </a>
      </p>
    </div>
    <figure>
      <OlympicRouteMap :points="story.points" :active="selected" region="caribbean" label="圣卢西亚、牙买加、奥斯汀三地成长与训练路线"/>
      <figcaption>依次连接成长地、求学地与训练地 · 点击上方站点切换详情 · Natural Earth 底图</figcaption>
    </figure>
  </article>
</template>
