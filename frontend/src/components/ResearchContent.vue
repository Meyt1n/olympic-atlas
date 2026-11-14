<script setup lang="ts">
import {nextTick,onMounted,ref} from 'vue'
import {ArrowDown} from 'lucide-vue-next'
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
const emit=defineEmits<{pick:[selection:Selection];records:[scope:RecordsScope];jump:[id:string];ready:[];play:[];guide:[]}>()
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
        <h3>荷兰的第3名，<br/>为何变为第6名？</h3>
        <div><p>从两份榜单的排名差出发，串联赛程供给、人体色块与代表团首奖轨迹。</p><div class="story-links"><button class="outline-button" @click="emit('guide')">开启导读路线 <ArrowDown :size="14"/></button></div></div>
      </div>
      <RankBridge v-if="show('rank-bridge')" v-model="metric" :country="context.country" :sport="context.sport" :names="context.names" :sports="context.sports"
        @pick="emit('pick',$event)" @records="emit('records',$event)" @jump="emit('jump',$event)"/>
      <MedalLedger v-if="show('medal-ledger')" :year="context.year" :country="context.country" :years="context.years" :names="context.names" :playing="Boolean(playing)" @pick="emit('pick',$event)" @play="emit('play')"/>
      <EditionLens v-if="show('award-supply')" :data="editions" :year="context.year" :names="context.names" :noc="context.country" mode="supply" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
      <MedalMap v-if="show('medal-map')" :data="editions.medalMap" :names="context.names" :sports="context.sports" :country="context.country" :source="editions.sources.paris" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
    </template>
    <AthleteArchive v-else-if="chapter==='countries'&&show('athlete-archive')" :names="context.names" :sports="context.sports" @pick="emit('pick',$event)" @records="emit('records',$event)" @jump="emit('jump',$event)"/>
    <EditionLens v-else-if="chapter==='women'&&editions" :data="editions" :year="context.year" mode="women" @pick="emit('pick',$event)"/>
    <template v-else-if="chapter==='sports'&&editions">
      <EditionLens v-if="show('programme-lens')" :data="editions" :year="context.year" mode="programme" @pick="emit('pick',$event)"/>
      <SprintLens v-if="show('sprint-lens')" :data="editions.sprints" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
    </template>
    <HostLens v-else-if="chapter==='lab'&&editions" :data="editions" :names="context.names" @pick="emit('pick',$event)"/>
    <EvidenceTrail v-else-if="chapter==='quality'&&editions" :data="editions" :venues="context.venues" @records="emit('records',$event)" @jump="emit('jump',$event)"/>
  </div>
</template>
