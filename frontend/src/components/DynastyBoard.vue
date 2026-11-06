<script setup lang="ts">
import {computed} from 'vue'
import {sportColor,nameOf,sportName} from '../charts'

const props=defineProps<{d:any}>()
interface DynastyChain{noc:string;event:string;sport:string;start:number;end:number;editions:number;wins:number[]}
const chains=computed<DynastyChain[]>(()=>props.d?.dynasties??[])
const WIDTH=1072,LEFT=236,RIGHT=970
const rowHeight=40
const viewHeight=computed(()=>chains.value.length*rowHeight+52)
const x=(year:number)=>LEFT+(year-1896)/(2024-1896)*(RIGHT-LEFT)

function nocColor(noc:string){
  if(noc==='CHN')return '#e66b46'
  if(noc==='USA')return '#315fc5'
  return ['#13a0a7','#d5a133','#8b6cc8','#50a27f','#ca6ba3','#6e8dcc','#bd8e57','#72adbb'][noc.charCodeAt(0)%8]||'#b5aca0'
}
function eventName(chain:any){
  const sport=sportName(props.d,chain.sport)
  const detail=chain.event.replace(/^.*? (?:Men's|Women's) /,'')
  return {sport,detail}
}
const ticks=[1896,1920,1948,1972,1996,2024]
</script>

<template>
  <section id="dynasty-board" class="atlas-module dynasty-board" aria-labelledby="dynasty-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">DYNASTIES / 王朝链</p><h3 id="dynasty-title">一个小项，被同一支代表团统治多久？</h3></div>
      <p>同一小项在连续实际届次中由同一代表团夺金的最长纪录。横轴是年份，圆点是每一次卫冕；停办届次自动跳过。</p>
    </div>
    <p v-if="!chains.length" class="empty-state">当前快照没有连冠链结果。</p>
    <template v-else>
      <div class="dynasty-scroll">
        <svg :viewBox="`0 0 ${WIDTH} ${viewHeight}`" role="img" aria-label="小项连冠链时间条">
          <g v-for="tick in ticks" :key="tick">
            <line :x1="x(tick)" :x2="x(tick)" y1="30" :y2="viewHeight-18" stroke="#dfe3d8" stroke-width="1"/>
            <text :x="x(tick)" y="16" text-anchor="middle" font-size="12" fill="#68765f">{{tick}}</text>
          </g>
          <g v-for="(chain,i) in chains" :key="chain.event+chain.noc" :transform="`translate(0 ${i*rowHeight+44})`">
            <text x="0" y="10" font-size="13" fill="#334d3e">{{nameOf(d,chain.noc)}} · {{eventName(chain).sport}}</text>
            <text x="0" y="26" font-size="11" fill="#8a968b">{{eventName(chain).detail}}</text>
            <rect :x="x(chain.start)" :y="-6" :width="Math.max(x(chain.end)-x(chain.start),2)" height="16" rx="8"
              :fill="nocColor(chain.noc)" opacity="0.85"/>
            <circle v-for="win in chain.wins" :key="win" :cx="x(win)" cy="2" r="3.4" fill="#fffdf7" :stroke="nocColor(chain.noc)" stroke-width="1.6"/>
            <text :x="RIGHT+14" y="8" font-size="12" fill="#334d3e">{{chain.editions}}连冠</text>
            <text :x="RIGHT+14" y="23" font-size="10.5" fill="#8a968b">{{chain.start}}–{{chain.end}}</text>
          </g>
        </svg>
      </div>
      <p class="chart-source">小项金牌结果 · 团体与并列金按届收敛为一枚 · 仅含以 Men's/Women's 命名的小项，2020/2024 泛化小项不参与连冠，因此链条止于 2016 · 空缺届次（含战停）不中断计数也不补记卫冕</p>
      <p class="scope-note">美国的男子撑杆跳从 1896 到 1968 连赢 16 届，直到 1972 慕尼黑才被打破；肯尼亚 3000 米障碍与韩国射箭女团的王朝延续到里约。连冠描述结果序列，不解释为训练制度或基因优势。</p>
    </template>
  </section>
</template>
