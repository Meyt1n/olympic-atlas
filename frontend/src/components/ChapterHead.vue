<script setup lang="ts">
// 章节页眉：小年轮标记 + 页名 + 副题 + 导语，右侧一幅主插画，背后一束水彩丝带。
// 文案在 navigation.ts 的 chapterHeads；插画与丝带分别取 page.art 与 /media/backgrounds/<页>.webp。
// 小年轮与届次读数跟着全局届次走：App 提供时间线（editionsKey），届次在 observation.year。
import {computed,inject} from 'vue'
import {chapterHeads,type AtlasPage} from '../navigation'
import {observationKey} from '../observation'
import {editionsKey} from '../home/ringGlyph'
import EditionRing from './EditionRing.vue'
const props=defineProps<{page:AtlasPage}>()
const head=computed(()=>props.page.id==='home'?undefined:chapterHeads[props.page.id])
const observation=inject(observationKey),editions=inject(editionsKey)
const list=computed(()=>editions?.value??[])
const edition=computed(()=>list.value.find(e=>e.year===observation?.year))
</script>

<template>
  <header v-if="head" class="chapter-head" :data-chapter="page.id">
    <div class="chapter-ribbon" aria-hidden="true"><img :src="'/media/backgrounds/'+page.id+'.webp'" alt="" decoding="async"/></div>
    <div class="chapter-head-text">
      <div v-if="edition" class="chapter-meta">
        <EditionRing :editions="list" :year="edition.year"/>
        <p class="chapter-edition" aria-live="polite"><b class="num">{{edition.year}}</b>{{edition.city}}</p>
      </div>
      <h2 class="chapter-title"><span class="brush">{{page.label}}</span><span class="chapter-sub">{{head.sub}}</span></h2>
      <p class="chapter-lead">{{head.lead}}</p>
    </div>
    <figure class="chapter-art"><img :src="'/media/'+page.art+'.webp'" :alt="head.alt" decoding="async"/></figure>
  </header>
</template>
