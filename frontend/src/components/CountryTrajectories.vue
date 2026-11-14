<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue'
import {format} from 'echarts/core'
import Chart from './Chart.vue'
import type {ECharts} from '../chartEngine'
import {colors,nameOf,pct} from '../charts'
import type {Selection} from '../editionLens'
import {representativeNOCs} from '../profiles'
import {useLensState} from '../observation'
const props=defineProps<{data:any;country:string;overview?:boolean}>()
const emit=defineEmits<{pick:[selection:Selection]}>()
const {since}=useLensState('trajectory',{since:1896})
const root=ref<HTMLElement>(),width=ref(1000)
let observer:ResizeObserver|undefined
onMounted(()=>{observer=new ResizeObserver(([entry])=>{if(entry)width.value=entry.contentRect.width});observer.observe(root.value!)})
onBeforeUnmount(()=>observer?.disconnect())
const columns=computed(()=>width.value<700?2:4)
const height=computed(()=>props.overview?(columns.value===2?590:310):(columns.value===2?760:410))
type TrajectoryTooltipPoint={seriesIndex:number;seriesName:string;marker:string;data:{year:number;noc:string;value:number|null}}
function enableYearAxisHover(chart:ECharts){
 chart.getZr().on('mousemove',({offsetX:x,offsetY:y})=>{
  if(chart.containPixel({gridIndex:'all'},[x,y]))return
  for(const index of representativeNOCs.keys()){
   const baseline=chart.convertToPixel({yAxisIndex:index},0)
   const plotY=baseline-1
   // ECharts only triggers the axis tooltip within the plot. Project the year labels into it.
   if(y>=baseline && y<=baseline+24 && chart.containPixel({gridIndex:index},[x,plotY])){
    chart.dispatchAction({type:'updateAxisPointer',x,y:plotY})
    return
   }
  }
 })
}
const option=computed(()=>{
 const years=props.data.meta.years.filter((year:number)=>year>=since.value),nocs=representativeNOCs,rows=Math.ceil(nocs.length/columns.value)
 const max=Math.max(...props.data.countryYears.filter((r:any)=>nocs.includes(r.noc)&&r.year>=since.value).map((r:any)=>r.share))
 const grid:any[]=[],title:any[]=[],xAxis:any[]=[],yAxis:any[]=[],series:any[]=[]
 nocs.forEach((noc:string,i:number)=>{
  const col=i%columns.value,row=Math.floor(i/columns.value),cellW=100/columns.value,cellH=100/rows
  title.push({text:nameOf(props.data,noc)+' '+noc,left:(col*cellW+3)+'%',top:(row*cellH+1)+'%',textStyle:{fontSize:13,fontWeight:500,color:'#334d3e'}})
  grid.push({left:(col*cellW+3)+'%',top:(row*cellH+7)+'%',width:(cellW-7)+'%',height:(cellH-14)+'%',containLabel:true})
  xAxis.push({gridIndex:i,type:'category',data:years,axisLabel:{interval:years.length-2,showMinLabel:true,showMaxLabel:true,fontSize:11},axisTick:{show:false},axisLine:{lineStyle:{color:'#bbc7c1'}}})
  yAxis.push({gridIndex:i,type:'value',min:0,max:Math.ceil(max*10)/10,splitNumber:2,axisLabel:{fontSize:11,formatter:(v:number)=>pct(v,0)},splitLine:{lineStyle:{color:'#e2e8e3'}}})
  series.push({name:nameOf(props.data,noc),type:'line',xAxisIndex:i,yAxisIndex:i,connectNulls:false,symbolSize:4,lineStyle:{width:noc===props.country?3:2,color:noc===props.country?colors[1]:colors[0]},itemStyle:{color:noc===props.country?colors[1]:colors[0]},data:years.map((year:number)=>({year,noc,value:props.data.countryYears.find((r:any)=>r.year===year&&r.noc===noc)?.share??null}))})
 })
 return {
  title,grid,xAxis,yAxis,series,
  axisPointer:{link:[{xAxisIndex:'all'}]},
  tooltip:{
   trigger:'axis',
   axisPointer:{type:'line',axis:'x',lineStyle:{color:'#756790',type:'dashed'}},
   formatter:(points:TrajectoryTooltipPoint[])=>{
    const first=points[0]
    if(!first)return ''
    const rows=[...points].sort((a,b)=>a.seriesIndex-b.seriesIndex).map(point=>{
     const {noc,value}=point.data
     const name=format.encodeHTML(`${point.seriesName} ${noc}`)
     return `<div style="display:flex;justify-content:space-between;gap:16px"><span>${point.marker}${name}</span><span style="white-space:nowrap;font-variant-numeric:tabular-nums">${value===null?'未见参赛':pct(value,2)}</span></div>`
    })
    return `<strong>${first.data.year} 届 · 获奖记录份额</strong>${rows.join('')}`
   },
  },
 }
})
</script>
<template>
 <section :id="overview?'country-overview':'country-record-trajectories'" ref="root" class="country-record-trajectories" :class="overview?'chapter-overview':'atlas-module'">
  <div v-if="overview" class="chapter-overview-heading"><h3>八支代表团的逐届轨迹</h3></div>
  <div v-else class="atlas-module-heading"><div><p class="eyebrow">B / 从课程数据看国家兴衰</p><h3>八条轨迹，先用同一个分母比较。</h3></div><p>每条曲线可直接从课程CSV复算。成员获奖记录占当届总量的比例，用来区分“记录增加”与“份额提高”。</p></div>
  <div class="section-controls"><div class="segmented" role="group" aria-label="八国轨迹时间范围"><button :class="{selected:since===1896}" :aria-pressed="since===1896" @click="since=1896">完整历史</button><button :class="{selected:since===1948}" :aria-pressed="since===1948" @click="since=1948">1948年以来</button></div></div>
  <Chart :compact="overview" :option="option" :height="height" :label="since+'—2024 八支代表团轨迹 · 课程获奖记录份额'" interaction="沿年份轴悬浮对比同届八支代表团；点击数据点联动代表团与届次；右上角可放大或导出" source="课程CSV直接聚合 · 排除1906 · 历史NOC独立，不合并两德或苏联继承队" @ready="enableYearAxisHover" @select="p=>{if(p.data?.noc)emit('pick',{country:p.data.noc,year:p.data.year})}"/>
 </section>
</template>
