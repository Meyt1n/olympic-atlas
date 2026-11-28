<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
import {ArrowLeft,ArrowRight} from 'lucide-vue-next'
import {nameOf,sportName} from '../charts'

const props=defineProps<{d:any}>()
interface DynastyChain{noc:string;event:string;sport:string;start:number;end:number;editions:number;wins:number[];verifiedThrough:number;continuations:{year:number;url:string;publisher:string;evidence:string}[]}
const chains=computed<DynastyChain[]>(()=>props.d?.dynasties??[])
const verified=computed(()=>chains.value.filter(c=>c.continuations?.length))
const WIDTH=1072,LEFT=236,RIGHT=970
const rowHeight=40
const viewHeight=computed(()=>chains.value.length*rowHeight+52)
const x=(year:number)=>LEFT+(year-1896)/(2024-1896)*(RIGHT-LEFT)

// 连冠时间线里各代表团的颜色：中国珊瑚、美国冰蓝，其余按国家代码在分类色板里取
function nocColor(noc:string){
  if(noc==='CHN')return 'var(--c2)'
  if(noc==='USA')return 'var(--c1)'
  return ['var(--c3)','var(--c8)','var(--c4)','var(--c5)','var(--c10)','var(--c9)','var(--c6)','var(--c11)'][noc.charCodeAt(0)%8]||'var(--c12)'
}
function eventName(chain:any){
  const sport=sportName(props.d,chain.sport)
  const detail=chain.event.replace(/^.*? (?:Men's|Women's) /,'')
  return {sport,detail}
}
const ticks=[1896,1920,1948,1972,1996,2024]
const timeline=ref<HTMLElement>(),scrollable=ref(false),atStart=ref(true),atEnd=ref(true)
let resize:ResizeObserver|undefined
function updateScroll(){const el=timeline.value;if(!el)return;scrollable.value=el.scrollWidth>el.clientWidth+2;atStart.value=el.scrollLeft<2;atEnd.value=el.scrollLeft+el.clientWidth>=el.scrollWidth-2}
function move(direction:number){timeline.value?.scrollBy({left:direction*timeline.value.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
onMounted(()=>{resize=new ResizeObserver(updateScroll);if(timeline.value)resize.observe(timeline.value);void document.fonts.ready.then(updateScroll)})
onBeforeUnmount(()=>resize?.disconnect())
</script>

<template>
  <section id="dynasty-board" class="atlas-module dynasty-board" aria-labelledby="dynasty-title">
    <div class="atlas-module-heading">
      <div><h3 id="dynasty-title">一个小项，跨多少届守住金牌？</h3></div>
    </div>
    <p v-if="!chains.length" class="empty-state">当前快照未包含连冠链数据。</p>
    <template v-else>
      <div v-if="scrollable" class="timeline-scroll-tools"><span>左右滑动，查看1896—2024完整时间线</span><button :disabled="atStart" aria-label="连冠时间线向左查看" @click="move(-1)"><ArrowLeft :size="16"/></button><button :disabled="atEnd" aria-label="连冠时间线向右查看" @click="move(1)"><ArrowRight :size="16"/></button></div>
      <div ref="timeline" class="dynasty-scroll" :tabindex="scrollable?0:undefined" :role="scrollable?'region':undefined" :aria-label="scrollable?'小项连冠链，可左右滚动':undefined" @scroll.passive="updateScroll">
        <svg :viewBox="`0 0 ${WIDTH} ${viewHeight}`" role="img" aria-label="小项连冠链时间条">
          <g v-for="tick in ticks" :key="tick">
            <line :x1="x(tick)" :x2="x(tick)" y1="30" :y2="viewHeight-18" stroke="var(--line)" stroke-width="1"/>
            <text :x="x(tick)" y="16" text-anchor="middle" font-size="12" fill="var(--mute)">{{tick}}</text>
          </g>
          <g v-for="(chain,i) in chains" :key="chain.event+chain.noc" :transform="`translate(0 ${i*rowHeight+44})`">
            <text x="0" y="10" font-size="13" fill="var(--fg)">{{nameOf(d,chain.noc)}} · {{eventName(chain).sport}}</text>
            <text x="0" y="26" font-size="12" fill="var(--mute)">{{eventName(chain).detail}}</text>
            <rect :x="x(chain.start)" :y="-6" :width="Math.max(x(chain.end)-x(chain.start),2)" height="16" rx="8"
              :fill="nocColor(chain.noc)" opacity="0.85"/>
            <circle v-for="win in chain.wins" :key="win" :cx="x(win)" cy="2" :r="win>2016?4.4:3.4" :fill="win>2016?nocColor(chain.noc):'var(--bg)'" :stroke="win>2016?'var(--bg)':nocColor(chain.noc)" stroke-width="1.6"><title>{{nameOf(d,chain.noc)}} · {{eventName(chain).detail}} · {{win}}{{win>2016?' · 外部来源核验续接':''}}</title></circle>
            <text :x="RIGHT+14" y="8" font-size="12" fill="var(--fg)">{{chain.editions}}连冠</text>
            <text :x="RIGHT+14" y="23" font-size="12" fill="var(--mute)">{{chain.start}}–{{chain.end}}</text>
          </g>
        </svg>
      </div>
      <p class="chart-source">空心点：课程明确小项结果；实心点：2020/2024外部来源核验 · 同队同小项每届计一次</p>
      <p class="scope-note">韩国射箭女团、中国女子3米跳板、中国乒乓女单均由1988延续至2024，共十届。美国男子撑杆跳高1896至1968连续16届夺金。</p>
      <details class="method-details"><summary>查看三条续接链的逐届来源</summary><div v-for="chain in verified" :key="chain.event" class="dynasty-evidence"><h4>{{nameOf(d,chain.noc)}} · {{eventName(chain).sport}} · {{eventName(chain).detail}}</h4><p v-for="source in chain.continuations" :key="source.year"><a :href="source.url" target="_blank" rel="noreferrer">{{source.year}} · {{source.publisher}} ↗</a> {{source.evidence}}</p></div></details>
    </template>
  </section>
</template>
