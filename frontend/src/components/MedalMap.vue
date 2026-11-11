<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,defineAsyncComponent,nextTick,onBeforeUnmount,onMounted,ref,watch} from 'vue'
import {ArrowUpRight} from 'lucide-vue-next'
import type {MedalMapData,Selection} from '../editionLens'
import '../map-country-lens.css'

const CountryMapLens=defineAsyncComponent(()=>import('./CountryMapLens.vue'))
const props=defineProps<{data:MedalMapData;names:Record<string,string>;sports:Record<string,string>;country:string;source:string}>()
const emit=defineEmits<{pick:[selection:Selection];jump:[id:string]}>()
const root=ref<HTMLElement>(),stage=ref<HTMLElement>(),mapSvg=ref<SVGSVGElement>(),panel=ref<HTMLElement>()
const lensOpen=ref(false),placement=ref({left:12,top:12,height:560,side:'right',line:''})
let observer:ResizeObserver|undefined,frame=0,trigger:Element|null=null,focusOnReady=false
const {winnersOnly,region}=useLensState('map',{winnersOnly:true as boolean,region:'world'})
const zoom=ref(1)
const regions=[
  {id:'world',label:'完整世界',bounds:[-12,-8,744,376]},
  {id:'europe',label:'欧洲',bounds:[310,25,165,100]},
  {id:'asia',label:'亚洲',bounds:[435,10,270,175]},
  {id:'africa',label:'非洲',bounds:[313,98,145,175]},
  {id:'americas',label:'美洲',bounds:[4,20,305,310]},
  {id:'caribbean',label:'加勒比海',bounds:[155,110,125,80]},
  {id:'oceania',label:'大洋洲',bounds:[570,140,150,175]},
]
const cname=(noc:string)=>props.names[noc]??noc
const teams=computed(()=>[...props.data.points,...props.data.unmapped].sort((a,b)=>cname(a.noc).localeCompare(cname(b.noc),'zh-CN')))
const active=computed(()=>teams.value.find(row=>row.noc===props.country))
const markers=computed(()=>{
  const max=Math.max(1,...props.data.points.map(row=>row.medals))
  return props.data.points.map(row=>({...row,x:(row.lon+180)*2,y:(90-row.lat)*2,r:row.medals?14*Math.sqrt(row.medals/max):1.6}))
    .sort((a,b)=>b.medals-a.medals)
})
const pin=computed(()=>markers.value.find(row=>row.noc===props.country))
const contains=(area:number[],point:{x:number;y:number})=>point.x>=area[0]&&point.x<=area[0]+area[2]&&point.y>=area[1]&&point.y<=area[1]+area[3]
const bounds=computed(()=>{
  const base=regions.find(row=>row.id===region.value)!.bounds
  const selected=pin.value&&contains(base,pin.value)?pin.value:undefined
  const width=base[2]/zoom.value,height=base[3]/zoom.value
  const centerX=zoom.value>1&&selected?selected.x:base[0]+base[2]/2
  const centerY=zoom.value>1&&selected?selected.y:base[1]+base[3]/2
  return [
    Math.max(-12,Math.min(732-width,centerX-width/2)),
    Math.max(-8,Math.min(368-height,centerY-height/2)),width,height,
  ]
})
const inFrame=computed(()=>markers.value.filter(row=>contains(bounds.value,row)))
const visible=computed(()=>inFrame.value
  .filter(row=>!winnersOnly.value||row.medals>0||row.noc===props.country)
  .sort((a,b)=>Number(a.noc===props.country)-Number(b.noc===props.country)||b.medals-a.medals))
const radius=(value:number)=>value*bounds.value[2]/744
function reset(){region.value='world';zoom.value=1}
function select(noc:string,event?:Event){
  trigger=event?.currentTarget instanceof Element?event.currentTarget:null
  focusOnReady=event instanceof KeyboardEvent
  emit('pick',{country:noc,year:2024});lensOpen.value=true
  nextTick(()=>{
    const rect=stage.value?.getBoundingClientRect()
    if(rect&&(rect.bottom<180||rect.top>window.innerHeight-100))stage.value?.scrollIntoView({block:'center',behavior:'instant'})
    schedulePosition();if(event instanceof KeyboardEvent)panel.value?.querySelector<HTMLButtonElement>('.map-lens-close')?.focus({preventScroll:true})
  })
}
function lensReady(){schedulePosition();if(focusOnReady){panel.value?.querySelector<HTMLButtonElement>('.map-lens-close')?.focus({preventScroll:true});focusOnReady=false}}
function closeLens(restoreFocus=true){
  lensOpen.value=false
  if(restoreFocus){
    const target=trigger?.isConnected?trigger:mapSvg.value?.querySelector(`[data-map-noc="${props.country}"]`)
    if(target instanceof HTMLElement||target instanceof SVGElement)target.focus({preventScroll:true})
  }
}
function jumpFromLens(id:string,selection:Selection){closeLens(false);emit('pick',selection);emit('jump',id)}
function positionLens(){
  if(!lensOpen.value||!stage.value||!mapSvg.value)return
  const rect=stage.value.getBoundingClientRect(),matrix=mapSvg.value.getScreenCTM()
  const compact=window.innerWidth<920
  const header=(document.querySelector('.site-header')?.getBoundingClientRect().bottom??80)+12
  if(!compact&&(rect.bottom<=header||rect.top>=window.innerHeight)){closeLens(false);return}
  const width=Math.min(430,rect.width-24),height=Math.min(610,Math.max(340,rect.height-24),window.innerHeight-header-12)
  const actualHeight=Math.min(panel.value?.getBoundingClientRect().height||height,height)
  const located=pin.value&&contains(bounds.value,pin.value)&&matrix
  const point=located?new DOMPoint(pin.value!.x,pin.value!.y).matrixTransform(matrix):null
  const px=point?point.x-rect.left:rect.width-12,py=point?point.y-rect.top:12
  const gap=located?radius(pin.value!.r)*Math.abs(matrix.a)+18:18
  const right=px+gap,left=px-gap-width
  const side=right+width<=rect.width-12?'right':'left'
  const x=Math.max(12,Math.min(rect.width-width-12,point?(side==='right'?right:left):rect.width-width-12))
  const minY=Math.max(12,header-rect.top),maxY=Math.min(rect.height-actualHeight-12,window.innerHeight-rect.top-actualHeight-12)
  const y=maxY>=minY?Math.max(minY,Math.min(maxY,py-66)):Math.max(header-rect.top,Math.min(window.innerHeight-rect.top-actualHeight-12,py-66))
  const endX=side==='right'?x:x+width,endY=Math.max(y+26,Math.min(y+actualHeight-26,py))
  const startX=px+(side==='right'?gap-8:-gap+8)
  placement.value={left:x,top:y,height,side,line:point&&!compact?`M${startX} ${py} C${(startX+endX)/2} ${py} ${(startX+endX)/2} ${endY} ${endX} ${endY}`:''}
}
function schedulePosition(){cancelAnimationFrame(frame);frame=requestAnimationFrame(positionLens)}
function onKey(event:KeyboardEvent){
  if(event.key==='Escape'&&lensOpen.value&&!document.querySelector('dialog[open]')){event.preventDefault();closeLens()}
}
function onOutside(event:PointerEvent){if(lensOpen.value&&event.target instanceof Node&&!root.value?.contains(event.target))closeLens(false)}
function mapBlank(event:MouseEvent){if(!(event.target as Element).closest('.medal-map-point'))closeLens(false)}
watch(()=>props.country,()=>{
  if(pin.value&&!contains(bounds.value,pin.value))reset()
})
watch(region,()=>{if(pin.value&&!contains(bounds.value,pin.value))closeLens(false)})
watch([bounds,()=>props.country,lensOpen],()=>nextTick(schedulePosition))
watch(panel,(element,previous)=>{if(previous)observer?.unobserve(previous);if(element){observer?.observe(element);schedulePosition()}})
onMounted(()=>{
  observer=new ResizeObserver(schedulePosition);if(stage.value)observer.observe(stage.value)
  window.addEventListener('resize',schedulePosition,{passive:true})
  window.addEventListener('scroll',schedulePosition,{passive:true})
  document.addEventListener('keydown',onKey);document.addEventListener('pointerdown',onOutside)
})
onBeforeUnmount(()=>{observer?.disconnect();cancelAnimationFrame(frame);window.removeEventListener('resize',schedulePosition);window.removeEventListener('scroll',schedulePosition);document.removeEventListener('keydown',onKey);document.removeEventListener('pointerdown',onOutside)})
</script>

<template>
  <section id="medal-map" ref="root" class="atlas-module" aria-labelledby="medal-map-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">PARIS / WHERE THE MEDALS WENT</p><h3 id="medal-map-title">奖牌的地理分布</h3></div>
      <p>固定巴黎 2024。圆点面积对应代表团奖牌枚数。点选圆点，在旁边展开历届走势、项目构成与小项赛果；也可从下拉框或名单选择。</p>
    </div>
    <div class="section-controls supplement-controls">
      <label class="control-group">巴黎代表团<select :value="active?.noc??''" aria-label="奖牌地图代表团" @change="select(($event.target as HTMLSelectElement).value,$event)">
        <option disabled value="">请选择</option><option v-for="row in teams" :key="row.noc" :value="row.noc">{{cname(row.noc)}} · {{row.noc}}</option>
      </select></label>
      <label class="control-group">地图范围<select v-model="region" aria-label="奖牌地图地区" @change="zoom=1"><option v-for="area in regions" :key="area.id" :value="area.id">{{area.label}}</option></select></label>
      <button class="outline-button" :aria-pressed="winnersOnly" @click="winnersOnly=!winnersOnly">{{winnersOnly?'显示所有地点':'只显示获奖地点'}}</button>
      <span class="small-note">已匹配 {{data.points.length}} / {{teams.length}} 支队伍</span>
    </div>
    <div class="map-controls" role="group" aria-label="地图缩放">
      <button class="outline-button" :disabled="zoom>=4" aria-label="放大奖牌地图" @click="zoom=Math.min(4,zoom*1.5)">＋ 放大</button>
      <button class="outline-button" :disabled="zoom<=1" aria-label="缩小奖牌地图" @click="zoom=Math.max(1,zoom/1.5)">− 缩小</button>
      <button class="text-button" @click="reset">还原世界视图</button>
      <span>欧洲与加勒比地区点位密集，可切换区域放大或从下方列表定位</span>
    </div>
    <div ref="stage" class="medal-map-stage" :class="{'has-country-lens':lensOpen}">
    <svg ref="mapSvg" class="olympic-route-map medal-world-map" :viewBox="bounds.join(' ')" preserveAspectRatio="xMidYMid meet" role="group" aria-label="巴黎奖牌世界分布地图" @click="mapBlank">
      <title>巴黎 2024 · 代表团奖牌地理分布</title>
      <image href="/media/olympic-map-land.svg" width="720" height="360"/>
      <path d="M0 180H720 M360 0V360" class="map-graticule" aria-hidden="true"/>
      <circle v-if="pin&&contains(bounds,pin)" :cx="pin.x" :cy="pin.y" :r="radius(Math.max(6,pin.r+4))" class="map-halo" aria-hidden="true"/>
      <circle v-for="row in visible" :key="row.noc" :cx="row.x" :cy="row.y" :r="radius(row.r)" class="medal-map-point" vector-effect="non-scaling-stroke"
        :class="{zero:!row.medals,selected:row.noc===country}" role="button" :tabindex="row.noc===country?0:-1"
        :data-map-noc="row.noc" :aria-label="cname(row.noc)+' '+row.medals+' 枚'" :aria-pressed="row.noc===country"
        aria-haspopup="dialog" :aria-expanded="lensOpen&&row.noc===country" :aria-controls="lensOpen&&row.noc===country?'map-country-lens':undefined"
        @click="select(row.noc,$event)" @keydown.enter.prevent="select(row.noc,$event)" @keydown.space.prevent="select(row.noc,$event)">
        <title>{{cname(row.noc)}} {{row.noc}} · {{row.medals}} 枚</title>
      </circle>
    </svg>
    <svg v-if="lensOpen&&placement.line" class="map-lens-connector" aria-hidden="true"><path :d="placement.line"/></svg>
    <div v-if="lensOpen" ref="panel" class="map-lens-anchor" :data-side="placement.side" :style="{left:placement.left+'px',top:placement.top+'px','--map-lens-height':placement.height+'px'}">
      <CountryMapLens :noc="country" :name="cname(country)" :sports="sports" :unmapped="!pin" @close="closeLens()" @jump="jumpFromLens" @ready="lensReady"/>
    </div>
    </div>
    <div class="map-key"><span><i></i>获奖 · 圆面积对应枚数</span><span><i class="zero"></i>零奖牌</span><span><i class="selected"></i>当前代表团</span></div>
    <div class="medal-map-reading" aria-live="polite">
      <span>实心圆面积编码奖牌枚数，空心小圆代表本届零奖牌。</span>
      <template v-if="active">
        <strong>{{cname(active.noc)}} · {{active.medals}} 枚<span v-if="!pin"> · 无单一地理坐标</span><span v-else-if="!contains(bounds,pin)"> · 位于当前视图外</span></strong>
        <button v-if="pin&&!contains(bounds,pin)" class="outline-button" @click="reset">定位当前代表团</button>
        <button class="outline-button" @click="emit('pick',{country:active.noc,year:2024});emit('jump','country-journeys')">查看代表团时间轴<ArrowUpRight :size="13"/></button>
      </template>
    </div>
    <details class="data-details">
      <summary>从列表定位 <span>当前范围 {{visible.length}} 支代表团</span></summary>
      <div class="map-team-list" role="group" aria-label="地图当前范围代表团">
        <button v-for="row in [...visible].sort((a,b)=>b.medals-a.medals)" :key="row.noc" :aria-pressed="row.noc===country" @click="select(row.noc,$event)"><span>{{cname(row.noc)}}</span><small>{{row.noc}} · {{row.medals}} 枚</small></button>
      </div>
    </details>
    <p class="chart-source">坐标取自Natural Earth地域标签。个人中立运动员（AIN）与难民代表团（EOR）收入列表，地图无单一落点；获奖筛选下仍保留当前所选代表团。</p>
    <p class="story-links"><a :href="data.source" target="_blank" rel="noreferrer">Natural Earth 地理数据快照 ↗</a><a :href="source" target="_blank" rel="noreferrer">巴黎奖牌结果 ↗</a></p>
  </section>
</template>
