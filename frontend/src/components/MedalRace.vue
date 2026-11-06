<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount,watch} from 'vue'
import * as echarts from 'echarts'
import {Play,Pause,RotateCcw} from 'lucide-vue-next'
import {colors,nameOf,num} from '../charts'

const props=defineProps<{d:any}>()
const journeys=ref<any>(null),failure=ref(false),busy=ref(true)
const mode=ref<'cumulative'|'edition'>('cumulative')
const frame=ref(0),playing=ref(false)
const el=ref<HTMLElement>()
let chart:echarts.ECharts|undefined,timer:ReturnType<typeof setInterval>|undefined,observer:ResizeObserver|undefined

const years=computed<number[]>(()=>journeys.value?.years??[])
const currentYear=computed(()=>years.value[frame.value]??2024)
const editionIndex=computed(()=>frame.value+1)
const cname=(noc:string)=>nameOf(props.d,noc)

async function load(){
  busy.value=true;failure.value=false
  try{
    const r=await fetch('/api/country-journeys')
    if(!r.ok)throw Error('奖牌序列读取失败')
    journeys.value=await r.json()
  }catch{failure.value=true}finally{busy.value=false}
}

function frameRows(i:number){
  const teams:any[]=journeys.value.teams
  const rows=teams.map((t:any)=>{
    let value=0
    if(mode.value==='cumulative'){
      for(let k=0;k<=i;k++){const p=t.points[k];if(p)value+=p.medals[0]+p.medals[1]+p.medals[2]}
    }else{
      const p=t.points[i]
      if(p)value=p.medals[0]+p.medals[1]+p.medals[2]
    }
    return {noc:t.noc as string,name:cname(t.noc) as string,value:value as number}
  }).filter((r:{value:number})=>r.value>0).sort((a:{value:number;name:string},b:{value:number;name:string})=>a.value-b.value||a.name.localeCompare(b.name,'zh-CN')).slice(-10)
  return rows
}

function option(){
  const rows=frameRows(frame.value)
  return {
    grid:{left:8,right:64,top:14,bottom:30,containLabel:true},
    tooltip:{show:false},
    xAxis:{type:'value',max:'dataMax',axisLabel:{formatter:(v:number)=>num(v),fontSize:11,color:'#68765f'},splitLine:{lineStyle:{color:'#e6e8df'}}},
    yAxis:{type:'category',data:rows.map((r:{name:string})=>r.name),inverse:false,axisTick:{show:false},axisLine:{show:false},
      axisLabel:{fontSize:12,color:'#334d3e',formatter:(name:string)=>name.length>7?name.slice(0,7)+'…':name},animationDuration:300,animationDurationUpdate:300},
    series:[{realtimeSort:true,type:'bar',barWidth:'62%',data:rows.map((r:{noc:string;value:number})=>({value:r.value,itemStyle:{color:r.noc==='CHN'?colors[1]:colors[0]}})),
      label:{show:true,position:'right',valueAnimation:true,formatter:(p:any)=>num(p.value),fontSize:11,color:'#344439'},
      itemStyle:{borderRadius:[0,3,3,0],opacity:.92},
      animationDuration:0,animationDurationUpdate:400,animationEasing:'linear'}],
  }
}

function render(){if(chart)chart.setOption(option(),true)}

function step(){
  if(frame.value>=years.value.length-1){stop();return}
  frame.value++;render()
}

function play(){
  if(playing.value){stop();return}
  if(frame.value>=years.value.length-1)frame.value=0
  playing.value=true;render()
  timer=setInterval(step,1100)
}
function stop(){if(timer)clearInterval(timer);timer=undefined;playing.value=false}
function reset(){stop();frame.value=0;render()}

watch(mode,()=>{stop();frame.value=years.value.length-1;render()})
function init(){
  if(chart||!el.value?.clientWidth||!journeys.value)return
  chart=echarts.init(el.value,undefined,{renderer:'svg'})
  frame.value=years.value.length-1
  render()
}
onMounted(async()=>{
  await load()
  init()
  observer=new ResizeObserver(()=>{chart?.resize()})
  observer.observe(el.value!)
})
onBeforeUnmount(()=>{stop();observer?.disconnect();chart?.dispose()})
</script>

<template>
  <section id="medal-race" class="atlas-module medal-race" aria-labelledby="race-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">CENTURY IN MOTION / 百年追逐</p><h3 id="race-title">三十届奖牌榜，一场追逐赛。</h3></div>
      <p>从雅典 1896 到巴黎 2024，看领奖台上的名字如何更替。历史代码分别保留：苏联、独联体、俄罗斯不是一条线。</p>
    </div>
    <p v-if="busy" class="small-note" role="status">正在读取百年奖牌序列…</p>
    <div v-else-if="failure" class="empty-state" role="alert">暂时无法读取奖牌序列。<button class="outline-button" @click="load">重试</button></div>
    <template v-else>
      <div class="race-controls">
        <div class="segmented" role="group" aria-label="追逐赛口径">
          <button :class="{selected:mode==='cumulative'}" @click="mode='cumulative'">历史累计</button>
          <button :class="{selected:mode==='edition'}" @click="mode='edition'">当届排名</button>
        </div>
        <button class="race-play" @click="play"><Pause v-if="playing" :size="14"/><Play v-else :size="14"/>{{playing?'暂停':'播放全程'}}</button>
        <button class="outline-button" @click="reset"><RotateCcw :size="13"/>回到1896</button>
        <span class="race-year" aria-live="polite">{{currentYear}} <small>第 {{editionIndex}} / {{years.length}} 届</small></span>
      </div>
      <div ref="el" class="race-canvas" role="img" aria-label="代表团奖牌数追逐动画"></div>
      <p class="chart-source">奖牌 / 枚 · 独立历史奖牌表与巴黎政府结果 · 团体计一枚 · {{mode==='cumulative'?'累计到当前届次':'仅当前届次'}} · 排名前十 · 空缺届次不补零</p>
    </template>
  </section>
</template>
