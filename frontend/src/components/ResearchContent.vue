<script setup lang="ts">
import {nextTick,onMounted,ref} from 'vue'
import {ArrowDown,ArrowUpRight} from 'lucide-vue-next'
import AthleteArchive from './AthleteArchive.vue'
import EditionLens from './EditionLens.vue'
import EvidenceTrail from './EvidenceTrail.vue'
import HostLens from './HostLens.vue'
import MedalLedger from './MedalLedger.vue'
import MedalMap from './MedalMap.vue'
import RankBridge from './RankBridge.vue'
import SprintLens from './SprintLens.vue'
import {readEditionData,type EditionData,type MedalMetric,type RecordsScope,type ResearchChapter,type ResearchContext,type Selection} from '../editionLens'
import '../edition-lens.css'

const props=defineProps<{chapter:ResearchChapter;context:ResearchContext;playing?:boolean;slices?:string[]}>()
const metric=defineModel<MedalMetric>('metric',{required:true})
const emit=defineEmits<{pick:[selection:Selection];records:[scope:RecordsScope];jump:[id:string];ready:[];play:[];guide:[];pool:[]}>()
const show=(id:string)=>!props.slices||props.slices.includes(id)
const editions=ref<EditionData>(),busy=ref(false),failure=ref('')
async function load(){
  if(props.chapter!=='countries'){
    busy.value=true
    failure.value=''
    try{
      editions.value=await readEditionData()
    }catch(error){
      failure.value=(error as Error).message
    }finally{
      busy.value=false
    }
  }
  await nextTick()
  if(!failure.value)emit('ready')
}
onMounted(load)
</script>

<template>
  <div class="research-content">
    <p v-if="busy" class="small-note" role="status">正在读取本章分析…</p>
    <div v-else-if="failure" class="api-error" role="alert">{{failure}} <button class="outline-button" @click="load">重试</button></div>
    <template v-else-if="chapter==='landscape'&&editions">
      <div v-if="!slices" class="editorial-aside supplement-opening">
        <span>导读 / 01</span>
        <h3>荷兰的第 3 名，<br/>怎样变成第 6 名？</h3>
        <div><p>从两张奖牌榜出发，沿赛程、人体色块和代表团首奖继续读。</p><div class="story-links"><button class="outline-button" @click="emit('guide')">跟着这条线索走 <ArrowDown :size="14"/></button></div></div>
      </div>
      <RankBridge v-if="show('rank-bridge')" v-model="metric" :country="context.country" :sport="context.sport" :names="context.names" :sports="context.sports"
        @pick="emit('pick',$event)" @records="emit('records',$event)" @jump="emit('jump',$event)"/>
      <MedalLedger v-if="show('medal-ledger')" :year="context.year" :country="context.country" :years="context.years" :names="context.names" :playing="Boolean(playing)" @pick="emit('pick',$event)" @play="emit('play')"/>
      <EditionLens v-if="show('award-supply')" :data="editions" :year="context.year" :names="context.names" mode="supply" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
      <MedalMap v-if="show('medal-map')" :data="editions.medalMap" :names="context.names" :country="context.country" :source="editions.sources.paris" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
    </template>
    <template v-else-if="chapter==='countries'">
      <section v-if="show('eight-profiles')" id="eight-profiles" class="atlas-module curated-profiles" aria-labelledby="profiles-title">
        <div class="atlas-module-heading">
          <div><p class="eyebrow">B / EIGHT DELEGATIONS</p><h3 id="profiles-title">八支代表团，八条阅读路线</h3></div>
          <p>小图共用奖牌枚数纵轴。对照首秀、首奖和断点，再跳回本章原有的时间轴和人体图谱。</p>
        </div>
        <div class="section-controls"><button class="outline-button" @click="emit('pool')">在本章身体图谱比较游泳与跳水奖池 <ArrowUpRight :size="13"/></button></div>
        <div class="journey-grid">
          <article v-for="item in context.profiles" :key="item.row.noc" class="curated-card">
            <button class="journey-thumbnail" :aria-pressed="context.country===item.row.noc" @click="emit('pick',{country:item.row.noc,year:item.profile.year});emit('jump','country-journeys')">
              <span><strong>{{item.row.name}}</strong><small>{{item.row.noc}}</small></span>
              <svg viewBox="0 0 152 42" preserveAspectRatio="none" aria-hidden="true">
                <path class="spark-baseline" d="M4 37H148"/><path class="spark-line" :d="item.path"/>
                <circle :cx="item.start.x" :cy="item.start.y" r="2.8" class="spark-debut"/>
                <circle v-if="item.win" :cx="item.win.x" :cy="item.win.y" r="3.1" class="spark-medal"/>
              </svg>
              <span class="journey-thumbnail-notes">首秀 {{item.row.debut}} <i></i>首奖 {{item.row.firstMedal??'—'}}</span>
            </button>
            <p>{{item.profile.note}}</p>
            <button class="curated-link" @click="emit('pick',{country:item.row.noc,year:item.profile.year,sport:item.profile.sport});emit('jump','body-atlas')">{{item.profile.year}} · {{item.profile.label}}色块 <ArrowUpRight :size="12"/></button>
          </article>
        </div>
        <div class="reading-note"><span>读图</span><p>把苏联、东德、西德和德国各画一条线，可以先从时间轴的断点看到代表团代码如何随历史改变。对照 1988 届东德游泳、西德田径，再切到 1992 届德国赛艇，观察各自参与过的项目。折线按历史结果的奖牌枚数绘制，未见参赛证据的届次留空。点到身体图谱后，历史项目用课程获奖记录展开。柔道、乒乓球和跆拳道的文化资料提供教育、交流和传播背景，奖牌数量本身无法衡量这些因素的作用。</p></div>
        <p class="story-links"><a href="https://www.olympics.com/ioc/news/barcelona-1992-a-city-turning-towards-the-sea-and-winning-the-hearts-of-the-world" target="_blank" rel="noreferrer">IOC 巴塞罗那届次背景 ↗</a></p>
      </section>
      <AthleteArchive v-if="show('athlete-archive')" :names="context.names" :sports="context.sports" @pick="emit('pick',$event)" @records="emit('records',$event)" @jump="emit('jump',$event)"/>
    </template>
    <EditionLens v-else-if="chapter==='women'&&editions" :data="editions" :year="context.year" mode="women" @pick="emit('pick',$event)"/>
    <template v-else-if="chapter==='sports'&&editions">
      <EditionLens v-if="show('programme-lens')" :data="editions" :year="context.year" mode="programme" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
      <SprintLens v-if="show('sprint-lens')" :data="editions.sprints" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
    </template>
    <HostLens v-else-if="chapter==='lab'&&editions" :data="editions" :names="context.names" @pick="emit('pick',$event)"/>
    <EvidenceTrail v-else-if="chapter==='quality'&&editions" :data="editions" :venues="context.venues" @records="emit('records',$event)" @jump="emit('jump',$event)"/>
  </div>
</template>
