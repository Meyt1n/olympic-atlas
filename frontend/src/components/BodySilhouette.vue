<script setup lang="ts">
import {computed} from 'vue'
import {bodyColor,bodyValue,bodyStatus,type BodyMeta,type BodyProfile,type BodyMetric,type BodyScale} from '../body'
import {pct} from '../charts'
const props=defineProps<{meta:BodyMeta;profile:BodyProfile;selected:string;active:string;metric:BodyMetric;scale:BodyScale;maximum:number;name:string;uid:string}>()
const emit=defineEmits<{pick:[sport:string];hover:[sport:string]}>()
const rows=computed(()=>Object.fromEntries(props.profile.sports.map(r=>[r.sport,r])))
const value=(row:BodyProfile['sports'][number])=>bodyValue(row,props.profile,props.metric,props.scale)
const calloutValue=(row:BodyProfile['sports'][number])=>props.scale==='pool'?value(row):row[props.metric]
function fill(sport:string){const row=rows.value[sport];return row.status==='unavailable'?`url(#${props.uid}-hatch)`:row.status==='absent'?`url(#${props.uid}-absent)`:bodyColor(value(row),props.maximum)}
const callouts=computed(()=>{
 const top=[...props.profile.sports].filter(r=>calloutValue(r)>0).sort((a,b)=>calloutValue(b)-calloutValue(a)).slice(0,2).map(r=>r.sport)
 const sports=[...new Set([props.active||props.selected,...top])].slice(0,3)
 const labels=sports.map(sport=>{const t=props.meta.tiles.find(t=>t.sport===sport)!;const left=t.anchor[0]<180;return {...t,left,y:Math.max(34,Math.min(514,t.anchor[1])),value:calloutValue(rows.value[sport])}}).sort((a,b)=>a.y-b.y)
 for(let i=1;i<labels.length;i++)if(labels[i].left===labels[i-1].left&&labels[i].y-labels[i-1].y<43)labels[i].y=labels[i-1].y+43
 return labels
})
</script>
<template>
 <figure class="body-figure" :data-body-figure="uid">
  <figcaption><span>{{name}}</span><small>{{profile.year}} · {{profile.noc}}</small><strong>{{profile.totals[metric]}}<i>{{profile.unit}}</i></strong></figcaption>
  <p v-if="!profile.participated" class="body-no-entry">该届未见此代表团参赛记录</p>
  <svg class="body-svg" :viewBox="meta.viewBox" role="group" :aria-label="name+' '+profile.year+'运动项目身体图谱'" @mouseleave="emit('hover','')">
   <title>{{name}} {{profile.year}} 运动项目身体图谱</title>
   <desc>53个研究项目组固定映射于人体色块。颜色越深，当前指标越高；点击色块查看明细。部位与面积是视觉隐喻，不编码数量。</desc>
   <defs>
    <clipPath v-for="r in meta.regions" :key="r.id" :id="uid+'-'+r.id"><path :d="r.path"/></clipPath>
    <pattern :id="uid+'-hatch'" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f8f7f2"/><path d="M-1 1 5 7M3-1 9 5" stroke="#dbdcd7" stroke-width=".6"/></pattern>
    <pattern :id="uid+'-absent'" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#edeee9"/><circle cx="2" cy="2" r=".65" fill="#c8cec9"/></pattern>
   </defs>
   <g class="body-orbit" fill="none" stroke="#c3d4da" stroke-width=".7" aria-hidden="true"><ellipse cx="180" cy="280" rx="135" ry="239" stroke-dasharray="2 6"/><path d="M39 327Q180 372 321 327M92 100Q180 72 268 100"/><circle cx="44" cy="337" r="3" fill="#b9cfd3"/><path d="m295 86 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#cfaa63" stroke="none"/></g>
   <path v-for="region in meta.regions" :key="region.id" :d="region.path" fill="#f0f2ec" stroke="#8097a2" stroke-width=".85"/>
   <g v-for="region in meta.regions" :key="region.id" :clip-path="'url(#'+uid+'-'+region.id+')'">
    <path v-for="tile in meta.tiles.filter(t=>t.region===region.id)" :key="tile.sport" :d="tile.path" :fill="fill(tile.sport)" :data-sport="tile.sport" :data-count="rows[tile.sport][metric]" :data-status="rows[tile.sport].status" :aria-label="tile.label+'，'+tile.part+'，'+bodyStatus(rows[tile.sport],metric,profile.unit)" role="button" tabindex="0" :aria-pressed="selected===tile.sport" :class="{chosen:active===tile.sport||(!active&&selected===tile.sport)}" class="body-patch" stroke="#fffdf8" stroke-width="1.3" @mouseenter="emit('hover',tile.sport)" @focus="emit('hover',tile.sport)" @blur="emit('hover','')" @click="emit('pick',tile.sport)" @keydown.enter.prevent="emit('pick',tile.sport)" @keydown.space.prevent="emit('pick',tile.sport)">
     <title>{{tile.label}} · {{tile.part}} · {{bodyStatus(rows[tile.sport],metric,profile.unit)}}</title>
    </path>
   </g>
   <path v-for="region in meta.regions" :key="'outline'+region.id" :d="region.path" class="body-region-outline" fill="none" stroke="#6f8794" stroke-width=".65" pointer-events="none"/>
   <g v-for="label in callouts" :key="label.sport" class="body-callout" pointer-events="none" :class="{current:label.sport===(active||selected)}">
    <path :d="`M${label.anchor[0]} ${label.anchor[1]}C${label.left?85:275} ${label.anchor[1]},${label.left?90:270} ${label.y},${label.left?11:349} ${label.y}`" fill="none" stroke="currentColor" stroke-width=".65"/>
    <circle :cx="label.anchor[0]" :cy="label.anchor[1]" r="2" fill="currentColor"/>
    <text :x="label.left?10:350" :y="label.y-7" :text-anchor="label.left?'start':'end'">{{label.label}}</text><text class="body-callout-value" :x="label.left?10:350" :y="label.y+15" :text-anchor="label.left?'start':'end'">{{scale==='pool'?pct(label.value):label.value}}<tspan v-if="scale!=='pool'" font-size="8"> {{profile.unit}}</tspan></text>
   </g>
  </svg>
  <p class="body-card-caption">{{profile.basis==='official'?'2024政府奖牌 · 团体计一项':'CSV获奖记录 · 团体成员分别计数'}}</p>
 </figure>
</template>
