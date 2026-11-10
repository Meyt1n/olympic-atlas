<script setup lang="ts">
import {computed,ref} from 'vue'
import Chart from './Chart.vue'
import AtlasTable from './AtlasTable.vue'
import {colors,nameOf,num,pct} from '../charts'

interface EfficiencyPoint{noc:string;rows:number;medalRows:number;rate:number}
interface Podium{year:number;sport:string;event:string;rows:number}
const props=defineProps<{d:any}>()
const scatter=computed<EfficiencyPoint[]>(()=>props.d?.efficiency?.scatter??[])
const podiums=computed<Podium[]>(()=>props.d?.efficiency?.crowdedPodiums??[])
const cname=(noc:string)=>nameOf(props.d,noc)

const ranked=computed(()=>[...scatter.value].sort((a,b)=>b.rate-a.rate).slice(0,6))
const fiji=computed(()=>scatter.value.find(r=>r.noc==='FIJ'))

const option=computed(()=>{
  if(!scatter.value.length)return {}
  const highlight=['FIJ','PRK','BOT','KGZ','USA','CHN']
  return {
    tooltip:{formatter:(p:any)=>{
      const r=p.data?.row as EfficiencyPoint|undefined
      if(!r)return ''
      return [`${cname(r.noc)}（${r.noc}）`,`参赛 ${num(r.rows)} 行`,`获奖 ${num(r.medalRows)} 行 · ${pct(r.rate)}`].join('<br/>')
    }},
    grid:{left:52,right:24,top:30,bottom:46,containLabel:true},
    xAxis:{type:'log',name:'参赛记录 / 条（对数）',nameLocation:'middle',nameGap:32,logBase:10,
      axisLabel:{formatter:(v:number)=>v>=1000?(v/1000)+'k':String(v)},splitLine:{lineStyle:{color:'#e4e5de'}}},
    yAxis:{type:'log',name:'获奖记录 / 条（对数）',logBase:10,splitLine:{lineStyle:{color:'#e4e5de'}}},
    dataZoom:[{type:'slider',height:13,bottom:5,filterMode:'filter',showDataShadow:false,showDetail:false,xAxisIndex:0}],
    series:[{type:'scatter',symbolSize:(v:number[])=>Math.max(6,Math.sqrt(v[0])/2.2),
      data:scatter.value.map(r=>({value:[r.rows,r.medalRows],row:r,
        symbolSize:highlight.includes(r.noc)?14:undefined,
        label:{show:highlight.includes(r.noc),formatter:cname(r.noc),position:'top',fontSize:11,color:'#334d3e'},
        itemStyle:{color:r.noc==='CHN'?colors[1]:colors[0],opacity:highlight.includes(r.noc)?.95:.4}}))}],
  }
})
const hoveredPodium=ref<number>(0)
</script>

<template>
  <section id="efficiency-lens" class="atlas-module efficiency-lens" aria-labelledby="efficiency-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">SMALL DELEGATIONS / 小队伍的记录构成</p><h3 id="efficiency-title">36条参赛记录，对应多少条获奖记录？</h3></div>
      <p>同看参赛记录与获奖记录，比较各队记录构成。两轴均以「条」计数，团体成员分别计入；比例较高不等于奖牌更多，也不能直接解释为训练或投入效率。</p>
    </div>
    <div v-if="!scatter.length" class="empty-state">当前快照未包含参赛与获奖记录对照。</div>
    <template v-else>
      <div class="analysis-split">
        <div>
          <p class="eyebrow">2024 巴黎 / 获奖记录占比</p>
          <h3>朝鲜参赛记录中，约44%有获奖标记。</h3>
          <AtlasTable title="小代表团 · 记录构成" kicker="PARIS / RECORD SHARE" meta="2024 · 条 / %" :min-width="440" compact><table role="table" class="efficiency-table">
            <thead><tr><th>代表团</th><th data-numeric>参赛记录</th><th data-numeric>获奖记录</th><th data-numeric>获奖占比</th></tr></thead>
            <tbody>
              <tr v-for="r in ranked" :key="r.noc"><td class="table-key">{{cname(r.noc)}} <small>{{r.noc}}</small></td><td data-numeric>{{num(r.rows)}}</td><td data-numeric>{{num(r.medalRows)}}</td><td data-numeric><span class="table-meter"><b>{{pct(r.rate)}}</b><span class="table-meter-track" aria-hidden="true"><i :style="{width:r.rate*100+'%'}"></i></span></span></td></tr>
            </tbody>
          </table></AtlasTable>
          <p class="small-note">对照：美国 854 行 / 321 行（37.6%），中国 460 行 / 168 行。记录占比高不等于奖牌多：斐济 {{fiji?num(fiji.rows):36}} 行参赛换来 {{fiji?fiji.medalRows:14}} 行银牌，全部来自一枚男子七人制橄榄球团体银牌；按枚数口径，斐济巴黎为1枚银牌。</p>
        </div>
        <Chart reading="每点为一支2024参赛代表团，两轴均为对数坐标。相同参赛记录数下，点越靠上，获奖记录占比越高；无获奖记录的队伍不能显示在对数纵轴上。" interaction="触碰查看该队两个读数 · 滑块可放大小代表团区域" :option="option" label="参赛记录与获奖记录 · 2024" :height="340" source="赛题 CSV · 排除1906 · 成员记录口径（条），非奖牌枚数"/>
      </div>
      <div class="crowded-podiums">
        <div><p class="eyebrow">团体金牌的成员记录</p><p>本数据中，一枚团体金牌对应多少条成员记录？</p></div>
        <button v-for="(p,i) in podiums" :key="p.year+p.event" :class="{selected:hoveredPodium===i}" @mouseenter="hoveredPodium=i">
          <strong>{{p.rows}}行</strong><span>{{p.year}} {{p.event.replace(/^.*?Men's |^.*?Women's /,'')}}</span>
        </button>
      </div>
      <p class="chart-source">1908年伦敦男子体操团体全能：38条成员记录对应1枚团体金牌，是本数据中的较大差异案例。按金牌记录条数排序，团体成员分别计入；不能据此判断领奖台实际站了多少人。</p>
    </template>
  </section>
</template>
