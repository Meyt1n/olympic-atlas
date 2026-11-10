<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {readJson,type MedalCounts} from '../editionLens'
import type {BodyMetric} from '../body'
import AtlasTable from './AtlasTable.vue'

interface Podium {event:string;discipline:string;noc:string;medal:1|2|3;name:string}
interface PodiumData {data:Podium[];pool:MedalCounts|null;source:string}
const props=defineProps<{sport:string;label:string;countries:string[];metric:BodyMetric}>()
const expanded=ref(false),busy=ref(false),failure=ref(''),result=ref<PodiumData>()
const medalName={1:'金',2:'银',3:'铜'}
const medalCode={gold:1,silver:2,bronze:3}
const matched=computed(()=>result.value?.data
  .filter(row=>props.countries.includes(row.noc)&&(props.metric==='total'||row.medal===medalCode[props.metric]))
  .sort((a,b)=>a.noc.localeCompare(b.noc)||a.medal-b.medal||a.event.localeCompare(b.event))??[])

watch([expanded,()=>props.sport],async ([open,sport],_,onCleanup)=>{
  if(!open)return
  result.value=undefined
  busy.value=true
  failure.value=''
  const controller=new AbortController()
  onCleanup(()=>controller.abort())
  try{
    result.value=await readJson<PodiumData>('/api/paris-sport-podium?'+new URLSearchParams({sport}),controller.signal)
  }catch(error){
    if(!controller.signal.aborted)failure.value=(error as Error).message
  }finally{
    if(!controller.signal.aborted)busy.value=false
  }
})
</script>

<template>
  <details class="data-details paris-podiums" @toggle="expanded=($event.target as HTMLDetailsElement).open">
    <summary>展开巴黎{{label}}的小项结果 <span>与当前两队及奖牌范围同步</span></summary>
    <p v-if="failure" class="api-error" role="alert">{{failure}}</p>
    <p v-else-if="busy" class="small-note" role="status">正在读取巴黎小项赛果…</p>
    <template v-else-if="result">
      <p class="small-note">当前两队匹配 {{matched.length}} 条颁奖结果。该研究组同类奖牌池共 {{result.pool?.[metric]??0}} 枚。小项沿用来源中的名称。</p>
      <AtlasTable v-if="matched.length" :title="label+' · 小项结果'" kicker="PARIS / PODIUM" :meta="matched.length+'条颁奖结果'" :min-width="660" layout="stack" note="与上方两支代表团及奖牌范围同步。"><table role="table">
        <thead><tr><th scope="col">代表团</th><th scope="col">分项与小项</th><th scope="col">奖牌</th><th scope="col">获奖实体</th></tr></thead>
        <tbody><tr v-for="(row,i) in matched" :key="i"><td data-label="代表团" class="table-code">{{row.noc}}</td><td data-label="分项与小项" class="table-key table-text">{{row.event}}<small class="event-text">{{row.discipline}}</small></td><td data-label="奖牌"><span class="table-medal" :data-medal="({1:'gold',2:'silver',3:'bronze'})[row.medal]">{{medalName[row.medal]}}</span></td><td data-label="获奖实体" class="table-text table-span">{{row.name}}</td></tr></tbody>
      </table></AtlasTable>
      <p class="story-links"><a :href="result.source" target="_blank" rel="noreferrer">巴黎独立政府结果表 ↗</a></p>
    </template>
  </details>
</template>
