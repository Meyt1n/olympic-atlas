<script setup lang="ts">
import {useLensState} from '../observation'
import {ref,computed,onMounted,onBeforeUnmount,watch,useId} from 'vue'
import {Play,Pause,RotateCcw} from 'lucide-vue-next'
import {nameOf,num} from '../charts'
import type {JourneyData} from '../olympicStories'
import {prepareRaceFrames,raceAxis,raceFlag,RACE_COLOURS,RACE_NAMES,type RaceFrames,type RaceMode} from '../medalRace'
import '../medal-race.css'

const props=defineProps<{d:any}>()
const journeys=ref<JourneyData>(),frames=ref<RaceFrames>(),failure=ref(false),busy=ref(true)
const {mode}=useLensState('race',{mode:'cumulative' as RaceMode})
const frame=ref(0),playing=ref(false)
const el=ref<HTMLElement>(),size=ref({width:1100,height:430}),displayValues=ref<Record<string,number>>({})
const clipId='race-clip-'+useId()
let timer:ReturnType<typeof setInterval>|undefined,observer:ResizeObserver|undefined,numberFrame=0,request:AbortController|undefined
const motion=window.matchMedia('(prefers-reduced-motion: reduce)'),reduced=ref(motion.matches)
const years=computed(()=>journeys.value?.years??[])
const currentYear=computed(()=>years.value[frame.value]??2024)
const ranked=computed(()=>frames.value?.[mode.value][frame.value]??[])
const top=computed(()=>ranked.value.filter(row=>row.value>0).slice(0,10))
const rows=computed(()=>{const map=new Map(ranked.value.map(row=>[row.noc,row]));return (frames.value?.codes??[]).map(noc=>map.get(noc)!)})
const cname=(noc:string)=>RACE_NAMES[noc]??nameOf(props.d,noc)
const axis=computed(()=>raceAxis(top.value[0]?.value??0))
const layout=computed(()=>({left:size.value.width<640?110:152,right:size.value.width<640?40:58,top:14,bottom:32,band:(size.value.height-46)/10}))
const plotWidth=computed(()=>Math.max(80,size.value.width-layout.value.left-layout.value.right))
const x=(value:number)=>layout.value.left+plotWidth.value*value/axis.value.max
const shortName=(noc:string)=>{
 const name=cname(noc),max=size.value.width<640?5:8
 return Array.from(name).length>max?Array.from(name).slice(0,max-1).join('')+'…':name
}
const description=computed(()=>`${currentYear.value}年${mode.value==='cumulative'?'历史累计':'当届'}总奖牌前十：`+top.value.map(row=>`${cname(row.noc)}${row.value}枚`).join('；'))

async function load(){
 request?.abort();const controller=new AbortController();request=controller
 busy.value=true;failure.value=false
 try{
  const response=await fetch('/api/country-journeys',{signal:controller.signal})
  if(!response.ok)throw Error('奖牌序列读取失败')
  const result:JourneyData=await response.json()
  if(controller.signal.aborted)return
  journeys.value=result;frames.value=prepareRaceFrames(result);frame.value=result.years.length-1
 }catch{if(!controller.signal.aborted)failure.value=true}
 finally{if(!controller.signal.aborted)busy.value=false}
}
function animateNumbers(){
 cancelAnimationFrame(numberFrame)
 const target=Object.fromEntries(rows.value.map(row=>[row.noc,row.value]))
 if(reduced.value||!Object.keys(displayValues.value).length){displayValues.value=target;return}
 const start={...displayValues.value},time=performance.now()
 const draw=(now:number)=>{
  const progress=Math.min(1,(now-time)/650)
  displayValues.value=Object.fromEntries(rows.value.map(row=>[row.noc,Math.round((start[row.noc]??0)+(row.value-(start[row.noc]??0))*progress)]))
  if(progress<1)numberFrame=requestAnimationFrame(draw)
 }
 numberFrame=requestAnimationFrame(draw)
}
watch(rows,animateNumbers)
function stop(){if(timer)clearInterval(timer);timer=undefined;playing.value=false}
function step(){if(frame.value>=years.value.length-1){stop();return}frame.value++;if(frame.value>=years.value.length-1)stop()}
function play(){
 if(playing.value){stop();return}
 if(frame.value>=years.value.length-1)frame.value=0
 playing.value=true;timer=setInterval(step,1300)
}
function reset(){stop();frame.value=0}
function seek(event:Event){stop();frame.value=Number((event.target as HTMLSelectElement).value)}
watch(mode,()=>{stop();frame.value=years.value.length-1})
watch(el,(element,old)=>{if(old)observer?.unobserve(old);if(element){observer?.observe(element);measure()}})
function measure(){if(el.value){const {clientWidth:width,clientHeight:height}=el.value;if(width&&height)size.value={width,height}}}
function motionChanged(){reduced.value=motion.matches;if(reduced.value)animateNumbers()}
onMounted(()=>{observer=new ResizeObserver(measure);if(el.value)observer.observe(el.value);motion.addEventListener('change',motionChanged);load()})
onBeforeUnmount(()=>{stop();request?.abort();observer?.disconnect();cancelAnimationFrame(numberFrame);motion.removeEventListener('change',motionChanged)})
</script>

<template>
 <section id="medal-race" class="atlas-module medal-race" aria-labelledby="race-title" :data-race-year="currentYear" :data-race-mode="mode">
  <div class="atlas-module-heading">
   <div><p class="eyebrow">CENTURY IN MOTION / 百年追逐</p><h3 id="race-title">三十届奖牌榜，百年追逐。</h3></div>
   <p>从1896年雅典到2024年巴黎，追踪领奖台格局的更替。每支代表团保持自己的颜色；名次不变时，名称与旗帜留在原位。历史代表团代码独立统计。</p>
  </div>
  <p v-if="busy" class="small-note" role="status">正在读取百年奖牌序列…</p>
  <div v-else-if="failure" class="empty-state" role="alert">暂时无法读取奖牌序列。<button class="outline-button" @click="load">重试</button></div>
  <template v-else>
   <div class="race-controls">
    <div class="segmented" role="group" aria-label="追逐赛口径">
     <button :class="{selected:mode==='cumulative'}" :aria-pressed="mode==='cumulative'" @click="mode='cumulative'">历史累计</button>
     <button :class="{selected:mode==='edition'}" :aria-pressed="mode==='edition'" @click="mode='edition'">当届排名</button>
    </div>
    <button class="race-play" :aria-pressed="playing" @click="play"><Pause v-if="playing" :size="14"/><Play v-else :size="14"/>{{playing?'暂停':'播放全程'}}</button>
    <button class="outline-button" @click="reset"><RotateCcw :size="13"/>回到1896</button>
    <label class="race-edition-picker">查看届次<select :value="frame" aria-label="追逐赛查看届次" @change="seek"><option v-for="(year,i) in years" :key="year" :value="i">{{year}}</option></select></label>
    <span class="race-year" aria-live="polite">{{currentYear}} <small>第 {{frame+1}} / {{years.length}} 届</small></span>
   </div>
   <div ref="el" class="race-canvas" role="img" :aria-label="description">
    <svg class="race-svg" :viewBox="`0 0 ${size.width} ${size.height}`" aria-hidden="true" focusable="false">
     <defs><clipPath :id="clipId"><rect x="0" :y="layout.top" :width="size.width" :height="layout.band*10"/></clipPath></defs>
     <g class="race-grid"><g v-for="tick in axis.ticks" :key="tick"><line :x1="x(tick)" :x2="x(tick)" :y1="layout.top" :y2="size.height-layout.bottom"/><text :x="x(tick)" :y="size.height-10" text-anchor="middle">{{num(tick)}}</text></g></g>
     <g :clip-path="`url(#${clipId})`">
      <g v-for="row in rows" :key="row.noc" class="race-country-row" :data-race-noc="row.noc" :data-race-rank="row.rank" :data-race-value="row.value" :style="{transform:`translateY(${layout.top+(Math.min(row.rank,10)+.5)*layout.band}px)`,opacity:row.value>0?1:0}">
       <title>{{cname(row.noc)}} · {{row.noc}} · {{num(row.value)}}枚</title>
       <image :href="raceFlag(row.noc)" x="6" y="-9" width="28" height="18" preserveAspectRatio="xMidYMid meet"/>
       <text class="race-country-name" :x="layout.left-12" y="0" dominant-baseline="middle" text-anchor="end">{{shortName(row.noc)}}</text>
       <rect class="race-country-bar" :x="layout.left" :y="-layout.band*.31" :height="layout.band*.62" rx="3" :style="{width:(plotWidth*row.value/axis.max)+'px',fill:RACE_COLOURS[row.noc]}"/>
       <text class="race-country-value" y="0" dominant-baseline="middle" :style="{transform:`translateX(${x(row.value)+6}px)`}">{{num(displayValues[row.noc]??row.value)}}</text>
      </g>
     </g>
    </svg>
   </div>
   <p class="chart-source">奖牌 / 枚 · 独立历史奖牌表与巴黎政府结果 · 团体计一枚 · {{mode==='cumulative'?'累计到当前届次':'仅当前届次'}} · 前十 · 数量相同时延续上一届先后，首届按NOC排序</p>
   <details class="race-reading"><summary>旗帜与动画怎样读？</summary><p>这里按总牌数量排序；同数时沿用上一届次序，仅为显示顺序。颜色跟随代表团，不随名次变化。名称、旗帜与条形绑定为同一行，只有实际排名改变才上下移动。旗帜是按代表团代码选择的识别图标，不逐届复原历史旗制；苏联、东德、独联体联队和俄奥委会分别显示。澳新联合队并列澳／新旗，混合队使用中性组合标识。前十名不足十支时保留空位，不将未获奖队补入。</p><p>缺少参赛证据的届次不虚构奖牌，累计量沿用已有结果；切换到「当届排名」可看各届数量。<a href="/media/flags/manifest.json" target="_blank" rel="noreferrer">旗帜来源与许可 ↗</a></p></details>
  </template>
 </section>
</template>
