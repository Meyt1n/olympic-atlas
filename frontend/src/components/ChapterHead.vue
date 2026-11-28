<script setup lang="ts">
// 章节页眉：小年轮标记 + 页名 + 副题 + 导语；右侧一幅主插画（脚下一团暖光），再往后一束压成背景光的丝带。
// 文案在 navigation.ts 的 chapterHeads；插画与丝带分别取 page.art 与 /media/backgrounds/<页>.webp。
// 小年轮与届次读数跟着全局届次走：App 提供时间线（editionsKey），届次在 observation.year。
// 动效（都在 styles/chapter.css）：首次载入时文字与插画依次浮现（站内切换由 View Transitions 负责，这里不重复）；
// 鼠标移动时插画与丝带反向各挪一点（--px / --py，-1…1，指数阻尼，帧率无关）；静止时插画缓缓起伏。
import {computed,inject,onBeforeUnmount,onMounted,ref} from 'vue'
import {chapterHeads,type AtlasPage} from '../navigation'
import {observationKey} from '../observation'
import {editionsKey} from '../home/ringGlyph'
import EditionRing from './EditionRing.vue'
const props=defineProps<{page:AtlasPage}>()
const head=computed(()=>props.page.id==='home'?undefined:chapterHeads[props.page.id])
const observation=inject(observationKey),editions=inject(editionsKey)
const list=computed(()=>editions?.value??[])
const edition=computed(()=>list.value.find(e=>e.year===observation?.year))

const root=ref<HTMLElement>()
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches||/[?&]static\b/.test(location.search)
let raf=0,last=0,tx=0,ty=0,cx=0,cy=0
function settle(now:number){
  const dt=Math.min(0.05,(now-last)/1000);last=now
  const k=1-Math.exp(-dt/0.16)
  cx+=(tx-cx)*k;cy+=(ty-cy)*k
  const s=root.value?.style
  s?.setProperty('--px',cx.toFixed(3));s?.setProperty('--py',cy.toFixed(3))
  raf=Math.abs(tx-cx)+Math.abs(ty-cy)>0.003?requestAnimationFrame(settle):0
}
const kick=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(settle)}}
function move(e:PointerEvent){
  if(calm||e.pointerType!=='mouse'||document.documentElement.classList.contains('vt'))return
  const r=root.value!.getBoundingClientRect()
  tx=Math.max(-1,Math.min(1,((e.clientX-r.left)/r.width-0.5)*2));ty=Math.max(-1,Math.min(1,((e.clientY-r.top)/r.height-0.5)*2));kick()
}
function leave(){tx=0;ty=0;kick()}
onMounted(()=>{
  // 站内切换时 <html> 带 vt 类（transition.ts）：浏览器正在交叠新旧画面，页眉不放自己的入场动画
  if(!calm&&!document.documentElement.classList.contains('vt'))root.value?.classList.add('is-entering')
})
onBeforeUnmount(()=>cancelAnimationFrame(raf))
</script>

<template>
  <header v-if="head" ref="root" class="chapter-head" :data-chapter="page.id" @pointermove="move" @pointerleave="leave">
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
