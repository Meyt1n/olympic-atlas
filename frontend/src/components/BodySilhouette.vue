<script setup lang="ts">
import {computed} from 'vue'
import {bodyColor,bodyValue,bodyStatus,type BodyMeta,type BodyProfile,type BodyMetric,type BodyRow,type BodyScale,type BodyTile} from '../body'
import {pct} from '../charts'

const props=defineProps<{meta:BodyMeta;profile:BodyProfile;selected:string;active:string;metric:BodyMetric;scale:BodyScale;maximum:number;name:string;uid:string}>()
const emit=defineEmits<{pick:[sport:string];hover:[sport:string]}>()

const rows=computed(()=>Object.fromEntries(props.profile.sports.map(r=>[r.sport,r])))
const value=(row:BodyRow)=>bodyValue(row,props.profile,props.metric,props.scale)
const teamTotal=computed(()=>props.profile.totals[props.metric])
const denominator=(row:BodyRow)=>props.scale==='pool'?row.pool?.[props.metric]:teamTotal.value

function tileDescription(tile:BodyTile){
 const row=rows.value[tile.sport]
 const status=`${tile.label}，${tile.part}，${bodyStatus(row,props.metric,props.profile.unit)}`
 if(props.scale==='count'||!denominator(row)||row.status==='unavailable'||row.status==='absent')return status
 const scope=props.scale==='pool'?'项目奖池':'本队'
 return `${status}，占${scope}${pct(value(row))}`
}

const silhouettePath=computed(()=>props.meta.silhouette||props.meta.regions.find(r=>r.id==='body')?.path||'')
const bodyTiles=computed(()=>props.meta.tiles.filter(t=>(t.group||t.region)!=='archive'))
const archiveTiles=computed(()=>props.meta.tiles.filter(t=>(t.group||t.region)==='archive'))
const focusedSport=computed(()=>props.active||props.selected)
const focusedTile=computed<BodyTile|undefined>(()=>props.meta.tiles.find(t=>t.sport===focusedSport.value))
const spotlight=computed(()=>Boolean(props.active))

function fill(sport:string){
 const row=rows.value[sport]
 if(!row)return '#faf6ec'
 return row.status==='unavailable'?`url(#${props.uid}-hatch)`:row.status==='absent'?`url(#${props.uid}-absent)`:bodyColor(value(row),props.maximum,props.metric)
}

interface SpandrelSlot {id:string;x:number;y:number;elbowX:number;align:'start'|'end';side:'left'|'right';tier:'top'|'mid'}
const SLOTS:SpandrelSlot[]=[
 {id:'TL',x:26,y:76,elbowX:290,align:'start',side:'left',tier:'top'},
 {id:'TR',x:998,y:76,elbowX:734,align:'end',side:'right',tier:'top'},
 {id:'ML',x:120,y:474,elbowX:318,align:'start',side:'left',tier:'mid'},
 {id:'MR',x:904,y:474,elbowX:706,align:'end',side:'right',tier:'mid'}
]

const callouts=computed(()=>{
 const top=props.profile.sports.filter(row=>value(row)>0).sort((a,b)=>value(b)-value(a)).slice(0,2).map(row=>row.sport)
 const focus=focusedSport.value
 const ordered=[...new Set([focus,...top])].filter(Boolean).slice(0,3)
 const used=new Set<string>()
 return ordered.map(sport=>{
  const t=props.meta.tiles.find(item=>item.sport===sport)
  if(!t)return null
  const [ax,ay]=t.anchor
  const preferLeft=ax<511.5
  const preferTop=ay<350
  const best=SLOTS.filter(s=>!used.has(s.id)).sort((a,b)=>{
   const score=(s:SpandrelSlot)=>{
    let cost=Math.hypot((ax-s.elbowX)*0.85,ay-s.y)
    if((s.side==='left')!==preferLeft)cost+=220
    if((s.tier==='top')!==preferTop)cost+=150
    return cost
   }
   return score(a)-score(b)
  })[0]
  if(!best)return null
  used.add(best.id)
  const slotY=best.tier==='mid'&&ay>650?610:best.y
  const elbowX=best.tier==='mid'&&ay>650?(best.side==='left'?296:728):best.elbowX
  const row=rows.value[sport]
  const count=row[props.metric]
  const number=props.scale==='count'?String(count):pct(denominator(row)?value(row):null)
  let unit=''
  if(props.scale==='count')unit=' '+props.profile.unit
  if(props.scale==='share'&&teamTotal.value)unit=`（${count}/${teamTotal.value} ${props.profile.unit}）`
  return {
   ...t,
   slot:best,
   slotY,
   elbowX,
   number,
   unit,
   current:sport===focus
  }
 }).filter((x):x is NonNullable<typeof x>=>Boolean(x))
})
</script>
<template>
 <figure class="body-figure" :data-body-figure="uid" :data-metric="metric">
  <figcaption>
   <span>{{name}}</span>
   <small>{{profile.year}} · {{profile.noc}}</small>
   <strong>{{profile.totals[metric]}}<i>{{profile.unit}}</i></strong>
  </figcaption>
  <p v-if="!profile.participated" class="body-no-entry">该届未见此代表团参赛记录</p>
  <svg class="body-svg" :viewBox="meta.viewBox" role="group" :aria-label="name+' '+profile.year+'运动项目身体图谱'" @mouseleave="emit('hover','')">
   <title>{{name}} {{profile.year}} 运动项目身体图谱</title>
   <desc>38个现代研究项目固定映射于维特鲁威人体肌群，15个早期历史项目收纳于底部外环历史弧。颜色越深，当前指标越高；点击或按键查看明细。</desc>
   <defs>
    <clipPath :id="uid+'-silhouette'"><path :d="silhouettePath"/></clipPath>
    <radialGradient :id="uid+'-paper'" cx="50%" cy="46%" r="60%">
     <stop offset="0%" stop-color="#fffef9"/>
     <stop offset="100%" stop-color="#f3ece0"/>
    </radialGradient>
    <pattern :id="uid+'-hatch'" width="12" height="12" patternUnits="userSpaceOnUse">
     <rect width="12" height="12" fill="#f7f2e7"/>
     <path d="M-2 2 10 14M4-2 16 10" stroke="#dfd4c0" stroke-width=".95" stroke-opacity=".6"/>
    </pattern>
    <pattern :id="uid+'-absent'" width="10" height="10" patternUnits="userSpaceOnUse">
     <rect width="10" height="10" fill="#f8f4ea"/>
     <circle cx="3" cy="3" r=".95" fill="#cfc2ab" fill-opacity=".65"/>
    </pattern>
    <filter :id="uid+'-glow'" x="-25%" y="-25%" width="150%" height="150%">
     <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#c97936" flood-opacity=".55"/>
    </filter>
   </defs>

   <!-- Warm museum copperplate paper ground -->
   <rect class="body-plate-bg" x="0" y="0" width="1024" height="1060" rx="22" :fill="'url(#'+uid+'-paper)'"/>
   <rect class="body-plate-frame" x="12" y="12" width="1000" height="1036" rx="16" fill="none" stroke="#dfd5c3" stroke-width="1.2" opacity=".75" pointer-events="none"/>

   <!-- Crisp uncropped vector Vitruvian Circle, Square & subtle architectural axes -->
   <g v-if="meta.frame" class="body-vitruvian-frame" fill="none" pointer-events="none">
    <circle :cx="meta.frame.cx" :cy="meta.frame.cy" :r="meta.frame.r+9" stroke="#cfc3ad" stroke-width="1" stroke-dasharray="2.5 8" opacity=".65"/>
    <circle :cx="meta.frame.cx" :cy="meta.frame.cy" :r="meta.frame.r" stroke="#625546" stroke-width="1.8" opacity=".82"/>
    <rect :x="meta.frame.square.x" :y="meta.frame.square.y" :width="meta.frame.square.width" :height="meta.frame.square.height" stroke="#625546" stroke-width="1.65" opacity=".78"/>
    <line :x1="meta.frame.cx" :y1="meta.frame.cy-meta.frame.r-14" :x2="meta.frame.cx" :y2="meta.frame.cy+meta.frame.r+14" stroke="#b9ab92" stroke-width="1" stroke-dasharray="3 7" opacity=".4"/>
   </g>

   <!-- Interactive patch groups -->
   <g class="body-patches" :class="{'is-spotlight':spotlight}">
    <!-- 15 Historical discontinued sports on outer Vitruvian chronicle arc -->
    <g class="body-archive-ring" aria-label="早期历史停办项目外环">
     <path
      v-for="tile in archiveTiles"
      :key="tile.sport"
      :d="tile.path"
      :fill="fill(tile.sport)"
      :data-sport="tile.sport"
      :data-count="rows[tile.sport][metric]"
      :data-status="rows[tile.sport].status"
      :aria-label="tileDescription(tile)"
      role="button"
      tabindex="0"
      :aria-pressed="selected===tile.sport"
      :class="{chosen:focusedSport===tile.sport}"
      class="body-patch body-patch--archive"
      stroke="#cbbca2"
      stroke-width="1.35"
      stroke-linejoin="round"
      @mouseenter="emit('hover',tile.sport)"
      @focus="emit('hover',tile.sport)"
      @blur="emit('hover','')"
      @click="emit('pick',tile.sport)"
      @keydown.enter.prevent="emit('pick',tile.sport)"
      @keydown.space.prevent="emit('pick',tile.sport)"
     >
      <title>{{tileDescription(tile)}}</title>
     </path>
     <text class="body-archive-caption" x="511.5" y="1034" text-anchor="middle" pointer-events="none">早期历史停办项目 · XV ARCHIVE</text>
    </g>

    <!-- 38 Modern Olympic sports mapped to sculpted Vitruvian anatomical muscles -->
    <g class="body-muscles" :clip-path="'url(#'+uid+'-silhouette)'">
     <path :d="silhouettePath" fill="#faf6ec" pointer-events="none"/>
     <path
      v-for="tile in bodyTiles"
      :key="tile.sport"
      :d="tile.path"
      :fill="fill(tile.sport)"
      :data-sport="tile.sport"
      :data-count="rows[tile.sport][metric]"
      :data-status="rows[tile.sport].status"
      :aria-label="tileDescription(tile)"
      role="button"
      tabindex="0"
      :aria-pressed="selected===tile.sport"
      :class="{chosen:focusedSport===tile.sport}"
      class="body-patch body-patch--muscle"
      stroke="#faf6ec"
      stroke-width="1.25"
      stroke-opacity=".75"
      stroke-linejoin="round"
      @mouseenter="emit('hover',tile.sport)"
      @focus="emit('hover',tile.sport)"
      @blur="emit('hover','')"
      @click="emit('pick',tile.sport)"
      @keydown.enter.prevent="emit('pick',tile.sport)"
      @keydown.space.prevent="emit('pick',tile.sport)"
     >
      <title>{{tileDescription(tile)}}</title>
     </path>
    </g>
   </g>

   <!-- Copperplate Vitruvian anatomical line art multiplied over watercolor mineral fills -->
   <image
    v-if="meta.artwork"
    class="body-engraving"
    :href="meta.artwork.href"
    :x="meta.artwork.x"
    :y="meta.artwork.y"
    :width="meta.artwork.width"
    :height="meta.artwork.height"
    preserveAspectRatio="xMidYMid meet"
    pointer-events="none"
   />

   <!-- Synchronized warm-gold sculpted focus contour above engraving -->
   <g v-if="focusedTile" class="body-focus-layer" pointer-events="none" :clip-path="(focusedTile.group||focusedTile.region)!=='archive'?'url(#'+uid+'-silhouette)':undefined">
    <path :d="focusedTile.path" class="body-focus-ring" fill="none" stroke="#c87430" stroke-width="4" stroke-linejoin="round" :filter="'url(#'+uid+'-glow)'"/>
    <path :d="focusedTile.path" fill="none" stroke="#fff7e8" stroke-width="1.3" stroke-linejoin="round" opacity=".8"/>
   </g>

   <!-- Four-spandrel editorial callouts (guaranteed clear of outstretched arms & bottom arc) -->
   <g v-for="label in callouts" :key="label.sport" class="body-callout" pointer-events="none" :class="{current:label.current}">
    <path :d="`M${label.anchor[0]} ${label.anchor[1]} L${label.elbowX} ${label.slotY} L${label.slot.x} ${label.slotY}`" fill="none" stroke="currentColor" :stroke-width="label.current?2.1:1.45" stroke-linejoin="round"/>
    <circle :cx="label.anchor[0]" :cy="label.anchor[1]" :r="label.current?8.5:7" fill="#fffdf8" fill-opacity=".85"/>
    <circle :cx="label.anchor[0]" :cy="label.anchor[1]" :r="label.current?5.4:4.4" fill="currentColor"/>
    <text class="body-callout-label" :x="label.slot.x" :y="label.slotY-14" :text-anchor="label.slot.align">{{label.label}}</text>
    <text class="body-callout-value" :x="label.slot.x" :y="label.slotY+48" :text-anchor="label.slot.align">{{label.number}}<tspan v-if="label.unit" class="body-callout-unit">{{label.unit}}</tspan></text>
   </g>
  </svg>
  <p class="body-card-caption">{{profile.basis==='official'?'2024政府奖牌 · 团体计一项':'CSV获奖记录 · 团体成员分别计数'}}</p>
 </figure>
</template>
