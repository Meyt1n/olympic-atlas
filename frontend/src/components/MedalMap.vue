<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {ArrowUpRight} from 'lucide-vue-next'
import type {MedalMapData,Selection} from '../editionLens'

const props=defineProps<{data:MedalMapData;names:Record<string,string>;country:string;source:string}>()
const emit=defineEmits<{pick:[selection:Selection];jump:[id:string]}>()
const winnersOnly=ref(true)
const region=ref('world'),zoom=ref(1)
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
function select(noc:string){emit('pick',{country:noc,year:2024})}
watch(()=>props.country,()=>{
  if(pin.value&&!contains(bounds.value,pin.value))reset()
})
</script>

<template>
  <section id="medal-map" class="atlas-module" aria-labelledby="medal-map-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">PARIS / WHERE THE MEDALS WENT</p><h3 id="medal-map-title">奖牌的地理分布</h3></div>
      <p>固定巴黎 2024。圆点面积对应代表团奖牌枚数。可按区域缩放，点击代表团查看其首秀与首奖轨迹。</p>
    </div>
    <div class="section-controls supplement-controls">
      <label class="control-group">巴黎代表团<select :value="active?.noc??''" aria-label="奖牌地图代表团" @change="select(($event.target as HTMLSelectElement).value)">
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
    <svg class="olympic-route-map medal-world-map" :viewBox="bounds.join(' ')" preserveAspectRatio="xMidYMid meet" role="group" aria-label="巴黎奖牌世界分布地图">
      <title>巴黎 2024 · 代表团奖牌地理分布</title>
      <image href="/media/olympic-map-land.svg" width="720" height="360"/>
      <path d="M0 180H720 M360 0V360" class="map-graticule" aria-hidden="true"/>
      <circle v-if="pin&&contains(bounds,pin)" :cx="pin.x" :cy="pin.y" :r="radius(Math.max(6,pin.r+4))" class="map-halo" aria-hidden="true"/>
      <circle v-for="row in visible" :key="row.noc" :cx="row.x" :cy="row.y" :r="radius(row.r)" class="medal-map-point" vector-effect="non-scaling-stroke"
        :class="{zero:!row.medals,selected:row.noc===country}" role="button" :tabindex="row.noc===country?0:-1"
        :aria-label="cname(row.noc)+' '+row.medals+' 枚'" :aria-pressed="row.noc===country"
        @click="select(row.noc)" @keydown.enter.prevent="select(row.noc)" @keydown.space.prevent="select(row.noc)">
        <title>{{cname(row.noc)}} {{row.noc}} · {{row.medals}} 枚</title>
      </circle>
    </svg>
    <div class="map-key"><span><i></i>获奖 · 圆面积对应枚数</span><span><i class="zero"></i>零奖牌</span><span><i class="selected"></i>当前代表团</span></div>
    <div class="medal-map-reading" aria-live="polite">
      <span>实心圆面积编码奖牌枚数，空心小圆代表本届零奖牌。</span>
      <template v-if="active">
        <strong>{{cname(active.noc)}} · {{active.medals}} 枚<span v-if="!pin"> · 无单一地理坐标</span><span v-else-if="!contains(bounds,pin)"> · 位于当前视图外</span></strong>
        <button v-if="pin&&!contains(bounds,pin)" class="outline-button" @click="reset">定位当前代表团</button>
        <button class="outline-button" @click="select(active.noc);emit('jump','country-journeys')">查看代表团时间轴<ArrowUpRight :size="13"/></button>
      </template>
    </div>
    <details class="data-details">
      <summary>从列表定位 <span>当前范围 {{visible.length}} 支代表团</span></summary>
      <div class="map-team-list" role="group" aria-label="地图当前范围代表团">
        <button v-for="row in [...visible].sort((a,b)=>b.medals-a.medals)" :key="row.noc" :aria-pressed="row.noc===country" @click="select(row.noc)"><span>{{cname(row.noc)}}</span><small>{{row.noc}} · {{row.medals}} 枚</small></button>
      </div>
    </details>
    <p class="chart-source">坐标取自Natural Earth地域标签。个人中立运动员（AIN）与难民代表团（EOR）收入列表，地图无单一落点；获奖筛选下仍保留当前所选代表团。</p>
    <p class="story-links"><a :href="data.source" target="_blank" rel="noreferrer">Natural Earth 地理数据快照 ↗</a><a :href="source" target="_blank" rel="noreferrer">巴黎奖牌结果 ↗</a></p>
  </section>
</template>
