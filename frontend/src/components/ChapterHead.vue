<script setup lang="ts">
// 章节页眉：笔触页名 + 副题 + 导语，右侧一幅主插画，背后一束水彩丝带。
// 文案在 navigation.ts 的 chapterHeads；插画与丝带分别取 page.art 与 /media/backgrounds/<页>.webp。
import {computed} from 'vue'
import {chapterHeads,type AtlasPage} from '../navigation'
const props=defineProps<{page:AtlasPage}>()
const head=computed(()=>props.page.id==='home'?undefined:chapterHeads[props.page.id])
</script>

<template>
  <header v-if="head" class="chapter-head" :data-chapter="page.id">
    <div class="chapter-ribbon" aria-hidden="true"><img :src="'/media/backgrounds/'+page.id+'.webp'" alt="" decoding="async"/></div>
    <div class="chapter-head-text">
      <p class="eyebrow"><span class="chapter-no">{{head.no}}</span> / {{head.kicker}}</p>
      <h2 class="chapter-title"><span class="brush">{{page.label}}</span><span class="chapter-sub">{{head.sub}}</span></h2>
      <p class="chapter-lead">{{head.lead}}</p>
    </div>
    <figure class="chapter-art"><img :src="'/media/'+page.art+'.webp'" :alt="head.alt" loading="lazy" decoding="async"/></figure>
  </header>
</template>
