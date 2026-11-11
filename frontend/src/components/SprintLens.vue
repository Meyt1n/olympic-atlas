<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,ref} from 'vue'
import Chart from './Chart.vue'
import {colors} from '../charts'
import type {Selection,SprintData,SprintResult} from '../editionLens'

const props=defineProps<{data:SprintData}>()
const emit=defineEmits<{pick:[selection:Selection];jump:[id:string]}>()
const {withinLimit,selected}=useLensState('sprint',{withinLimit:false,selected:1988})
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
      <div><p class="eyebrow">EVENT FILE / WOMEN'S 100 M</p><h3 id="sprint-lens-title">女子百米：计时与风速对读</h3></div>
      <p>选取七届女子100米决赛，同图对照夺冠成绩与当场风速。点击数据点切换届次，冠军卡片可打开世界田联官方赛果。</p>
    </div>
    <div class="section-controls supplement-controls"><label class="wind-control"><input v-model="withinLimit" type="checkbox"/>仅显示顺风 ≤ {{data.windLimit.toFixed(1)}} m/s 的决赛</label></div>
    <div class="bridge-workbench">
      <Chart reading="横轴为年份，纵轴为夺冠用时（秒，越低越快）。菱形标示决赛顺风超出世界田联纪录认可上限（+2.0 m/s）。" interaction="点击数据点查看冠军姓名、风速与官方赛果" :option="chart" label="女子百米决赛冠军成绩 · 七届典型观测" :height="245" source="世界田联官方赛果 · 统一采用电子计时" @select="pickPoint"/>
      <div class="sprint-readout" aria-live="polite">
        <p class="eyebrow">{{current.year}} · {{current.city}} · {{current.noc}}</p>
        <h4>{{current.name}}</h4>
        <strong>{{current.time.toFixed(2)}}<small>秒</small></strong>
        <p>决赛风速 {{wind(current.wind)}}</p>
        <p class="story-links"><a :href="current.source" target="_blank" rel="noreferrer">世界田联官方赛果 ↗</a></p>
        <button class="outline-button" @click="pick(current);emit('jump','country-journeys')">查看冠军所属代表团轨迹 ↗</button>
      </div>
    </div>
    <div class="route-picks athlete-stations" role="group" aria-label="选择女子百米决赛">
      <button v-for="row in visible" :key="row.year" :class="{selected:current.year===row.year}" :aria-pressed="current.year===row.year" @click="pick(row)"><strong>{{row.year}}</strong><span>{{row.time.toFixed(2)}} 秒</span></button>
    </div>
    <div class="reading-note"><span>读图</span><p>1988年汉城奥运会上，格里菲斯-乔伊纳跑出10.54秒夺冠，但当场顺风达 +3.0 m/s，超出世界田联 +2.0 m/s 的纪录认证上限。2020年东京奥运会上，汤普森-赫拉在 −0.6 m/s 逆风下跑出10.61秒，正式刷新奥运会纪录（1968年墨西哥城采用11.08秒电子计时）。</p></div>
    <p class="story-links"><a :href="data.rules" target="_blank" rel="noreferrer">世界田联百米与风速规则 ↗</a></p>
  </section>
</template>
