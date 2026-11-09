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
      <div><p class="eyebrow">DYNASTIES / 王朝连冠</p><h3 id="dynasty-title">单一小项的最长统治纪录</h3></div>
      <p>追踪同一代表团在单一小项上跨届连续夺金的最长序列。横轴为年份，圆点代表历次卫冕（因战停办届次顺延计算）。</p>
    </div>
    <p v-if="!chains.length" class="empty-state">当前快照未包含连冠链数据。</p>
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
      <p class="chart-source">小项金牌结果，团体及并列金按届计一次 · 仅含明确以Men's/Women's命名的小项 · 2020/2024标签泛化，链条止于2016 · 无记录或停办届次不补记卫冕</p>
      <p class="scope-note">美国男子撑杆跳高自1896年至1968年连续16届夺金，1972年终结；肯尼亚男子3000米障碍赛与韩国射箭女团的连冠延续至里约。这里只描述结果序列，不据此解释训练制度或其他原因。</p>
    </template>
  </section>
</template>
