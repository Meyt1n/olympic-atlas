<script setup lang="ts">
import {defineAsyncComponent} from 'vue'
import type {MedalMetric,RecordsScope,ResearchChapter,ResearchContext,Selection} from '../editionLens'

defineProps<{chapter:ResearchChapter;context:ResearchContext;playing?:boolean}>()
const open=defineModel<boolean>('open',{required:true})
const metric=defineModel<MedalMetric>('metric',{default:'gold'})
const emit=defineEmits<{pick:[selection:Selection];records:[scope:RecordsScope];jump:[id:string];ready:[chapter:ResearchChapter];play:[];guide:[];pool:[]}>()
const ResearchContent=defineAsyncComponent(()=>import('./ResearchContent.vue'))
const labels:Record<ResearchChapter,string>={
  landscape:'双口径连线、累计榜、奖牌供给分解和地图',
  countries:'八队精选、项目奖池和人物档案',
  women:'IOC 参赛人数与女子、混合小项',
  sports:'正式赛程与女子百米决赛',
  lab:'东道主前、中、后三届对照',
  quality:'从检查规则追到原始记录',
}
</script>

<template>
  <details :id="'research-'+chapter" class="data-details research-panel" :open="open" @toggle="open=($event.currentTarget as HTMLDetailsElement).open">
    <summary>本章延伸分析 <span>{{labels[chapter]}}</span></summary>
    <ResearchContent v-if="open" v-model:metric="metric" :chapter="chapter" :context="context" :playing="playing"
      @pick="emit('pick',$event)" @records="emit('records',$event)" @jump="emit('jump',$event)" @ready="emit('ready',chapter)"
      @play="emit('play')" @guide="emit('guide')" @pool="emit('pool')"/>
  </details>
</template>

<style scoped>
.research-panel { scroll-margin-top: 126px; }
@media (max-width: 640px) {
  .research-panel { scroll-margin-top: 108px; }
}
</style>
