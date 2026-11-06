<script setup lang="ts">
import {computed,ref} from 'vue'
import Chart from './Chart.vue'
import {colors} from '../charts'
import type {Selection,SprintData,SprintResult} from '../editionLens'

const props=defineProps<{data:SprintData}>()
const emit=defineEmits<{pick:[selection:Selection];jump:[id:string]}>()
const withinLimit=ref(false),selected=ref(1988)
const visible=computed(()=>props.data.finals.filter(row=>!withinLimit.value||row.wind<=props.data.windLimit))
const current=computed(()=>visible.value.find(row=>row.year===selected.value)??visible.value.at(-1)!)
const wind=(v:number)=>(v>0?'+':'')+v.toFixed(1)+' m/s'
const chart=computed(()=>({
  grid:{left:12,right:24,top:42,bottom:19,containLabel:true},
  legend:{top:0,itemHeight:9,itemWidth:12,textStyle:{fontSize:10}},
  xAxis:{type:'value',min:1964,max:2028,interval:16,axisLabel:{formatter:(value:number)=>String(value),fontSize:10}},
  yAxis:{type:'value',name:'用时 / 秒',min:10.4,max:11.2,interval:.2,
    axisLabel:{formatter:(v:number)=>v.toFixed(1)},splitLine:{lineStyle:{color:'#e1e5df'}}},
  tooltip:{trigger:'item',renderMode:'richText',formatter:(p:{data:{result:SprintResult}})=>{
    const row=p.data.result
    return row.year+' '+row.city+'\n'+row.name+' · '+row.time.toFixed(2)+' 秒\n风速 '+wind(row.wind)
  }},
  series:[
    {name:'风速在上限内',symbol:'circle',color:colors[0],rows:visible.value.filter(row=>row.wind<=props.data.windLimit)},
    {name:'顺风超过上限',symbol:'diamond',color:colors[1],rows:visible.value.filter(row=>row.wind>props.data.windLimit)},
  ].filter(series=>series.rows.length).map(series=>({
    name:series.name,type:'scatter',symbol:series.symbol,
    data:series.rows.map(row=>({value:[row.year,row.time],result:row,
      symbolSize:row.year===current.value.year?15:9,itemStyle:{color:series.color,borderColor:'#fffdf9',borderWidth:1}})),
  })),
}))
function pick(row:SprintResult){
  selected.value=row.year
  emit('pick',{year:row.year,country:row.noc,sport:'Athletics'})
}
function pickPoint(point:{data?:{result?:SprintResult}}){
  if(point.data?.result)pick(point.data.result)
}
</script>

<template>
  <section id="sprint-lens" class="atlas-module" aria-labelledby="sprint-lens-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">EVENT FILE / WOMEN'S 100 M</p><h3 id="sprint-lens-title">同一个百米，读懂计时和风速</h3></div>
      <p>选取七届女子 100 米决赛，比较冠军时间和当场风速。每个点可打开原赛果并联动届次。</p>
    </div>
    <div class="section-controls supplement-controls"><label class="wind-control"><input v-model="withinLimit" type="checkbox"/>仅显示顺风 ≤ {{data.windLimit.toFixed(1)}} m/s 的决赛</label></div>
    <div class="bridge-workbench">
      <Chart reading="每点是一届女子百米决赛冠军。横轴按实际年份定位，纵轴为秒，越低越快。菱形表示决赛顺风超过纪录认可上限。" interaction="点击点查看姓名、风速和赛果来源" :option="chart" label="女子百米冠军成绩 · 七个实际观测" :height="245" source="世界田联 · 选取届次的决赛冠军，按年份定位，使用电子计时" @select="pickPoint"/>
      <div class="sprint-readout" aria-live="polite">
        <p class="eyebrow">{{current.year}} · {{current.city}} · {{current.noc}}</p>
        <h4>{{current.name}}</h4>
        <strong>{{current.time.toFixed(2)}}<small>秒</small></strong>
        <p>决赛风速 {{wind(current.wind)}}</p>
        <p class="story-links"><a :href="current.source" target="_blank" rel="noreferrer">世界田联成绩资料 ↗</a></p>
        <button class="outline-button" @click="pick(current);emit('jump','country-journeys')">查看冠军代表团的轨迹 ↗</button>
      </div>
    </div>
    <div class="route-picks athlete-stations" role="group" aria-label="选择女子百米决赛">
      <button v-for="row in visible" :key="row.year" :class="{selected:current.year===row.year}" :aria-pressed="current.year===row.year" @click="pick(row)"><strong>{{row.year}}</strong><span>{{row.time.toFixed(2)}} 秒</span></button>
    </div>
    <div class="reading-note"><span>读图</span><p>1988 年格里菲斯-乔伊纳在决赛跑出 10.54 秒并夺冠，当时顺风为 +3.0 m/s。东京的汤普森-赫拉跑出 10.61 秒，风速为 −0.6 m/s，成绩获认可为奥运纪录。读冠军用时还要看风速，世界田联的百米纪录认可要求顺风不高于 +2.0 m/s。墨西哥城 1968 的点取电子计时 11.08 秒。</p></div>
    <p class="story-links"><a :href="data.rules" target="_blank" rel="noreferrer">世界田联百米与风速规则 ↗</a></p>
  </section>
</template>
