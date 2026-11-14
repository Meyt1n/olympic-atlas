<script setup lang="ts">
import {computed} from 'vue'
import {RotateCcw} from 'lucide-vue-next'
import {useLensState} from '../observation'
import Chart from './Chart.vue'
import {colors,num,pct} from '../charts'
import type {EditionData,HostPoint,Selection} from '../editionLens'

const props=defineProps<{data:EditionData;names:Record<string,string>}>()
const emit=defineEmits<{pick:[selection:Selection]}>()
const {selected,measure}=useLensState('host',{selected:1996,measure:'count' as 'count'|'share'})
const window=computed(()=>props.data.hosts.find(row=>row.year===selected.value)??props.data.hosts.find(row=>row.year===1996)!)
const axes=['主办前','主办届','主办后']
const labels=computed(()=>window.value.points.map((point,i)=>axes[i]+'\n'+(point?.year??'待观测')))
const fields=[
  {key:'records',share:'recordShare',color:colors[1],label:'成员获奖记录',unit:'条'},
  {key:'medals',share:'medalShare',color:colors[0],label:'颁发奖牌枚数',unit:'枚'},
] as const
function format(point:HostPoint|null,field:typeof fields[number]){
  if(!point)return '—'
  return measure.value==='share'?pct(point[field.share]):num(point[field.key])+' '+field.unit
}
function chart(field:typeof fields[number]){
  const share=measure.value==='share'
  return {
    color:[field.color],grid:{left:15,right:25,top:30,bottom:15,containLabel:true},
    tooltip:{trigger:'axis',valueFormatter:(v:number)=>share?pct(v):num(v)+' '+field.unit},
    xAxis:{type:'category',data:labels.value,axisLabel:{interval:0}},
    yAxis:{type:'value',min:0,axisLabel:{formatter:(v:number)=>share?Math.round(v*100)+'%':num(v)},splitLine:{lineStyle:{color:'#e2e6df'}}},
    series:[{type:'line',data:window.value.points.map(point=>point?(share?point[field.share]:point[field.key]):null),
      showSymbol:true,symbolSize:8,lineStyle:{width:2},areaStyle:{opacity:.10}}],
  }
}
function pick(point:{dataIndex:number}){
  const edition=window.value.points[point.dataIndex]
  if(edition)emit('pick',{year:edition.year,country:window.value.noc})
}
</script>

<template>
  <section id="host-lens" class="atlas-module" aria-labelledby="host-lens-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">S1 / BEFORE AND AFTER</p><h3 id="host-lens-title">主办那年，峰值在哪里？</h3></div>
    </div>
    <div class="section-controls supplement-controls host-controls">
      <label class="control-group">主办案例<select v-model.number="selected" aria-label="主办对照案例"><option v-for="row in data.hosts" :key="row.year" :value="row.year">{{row.year}} · {{names[row.noc]??row.noc}}</option></select></label>
      <div class="segmented" role="group" aria-label="主办对照指标">
        <button :class="{selected:measure==='count'}" :aria-pressed="measure==='count'" @click="measure='count'">各自数量</button>
        <button :class="{selected:measure==='share'}" :aria-pressed="measure==='share'" @click="measure='share'">占当届总量</button>
      </div>
      <button type="button" class="outline-button" @click="selected=1996;measure='count'">
        <RotateCcw :size="15" aria-hidden="true" />
        重置本图选择
      </button>
    </div>
    <div class="chart-grid">
      <Chart v-for="field in fields" :key="field.key" :interaction="false" :option="chart(field)" :label="(names[window.noc]??window.noc)+' '+window.year+'主办窗口 · '+field.label+' · '+(measure==='share'?'当届份额':field.unit)" :height="190"
        :source="field.key==='medals'?'历史奖牌表与巴黎政府结果':'课程 CSV · 团体成员逐条计数'" @select="pick"/>
    </div>
    <div class="journey-milestones supplement-stats supplement-stats-three" aria-live="polite">
      <article v-for="(point,i) in window.points" :key="i"><span>{{axes[i]}} · {{point?.year??'待观测'}}</span><strong>{{format(point,fields[0])}}</strong><small>{{format(point,fields[1])}}</small></article>
    </div>
    <div class="reading-note"><span>读图</span><p>以美国 1996 年为例，成员获奖记录是 224 → 259 → 242 条，主办届居高。实际发放给美国的奖牌是 108 → 101 → 93 枚，主办届低于前一届。同一组比较随统计单位变化。这个窗口反映相邻三届表现，也同时受赛程、代表团结构与比赛结果影响。法国巴黎之后的届次在本数据中留空。</p></div>
    <p class="story-links"><a :href="data.sources.historical" target="_blank" rel="noreferrer">历史奖牌表 ↗</a><a :href="data.sources.paris" target="_blank" rel="noreferrer">巴黎奖牌结果 ↗</a></p>
  </section>
</template>

<style scoped>
.host-controls {
  align-items: flex-end;
}

.host-controls :is(select, .segmented, .outline-button) {
  min-height: 48px;
}
</style>
