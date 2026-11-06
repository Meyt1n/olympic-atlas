<script setup lang="ts">
import {computed,ref} from 'vue'
import Chart from './Chart.vue'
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
    xAxis:{type:'log',name:'参赛行 / 条（对数）',nameLocation:'middle',nameGap:32,logBase:10,
      axisLabel:{formatter:(v:number)=>v>=1000?(v/1000)+'k':String(v)},splitLine:{lineStyle:{color:'#e4e5de'}}},
    yAxis:{type:'log',name:'获奖行 / 条',logBase:10,splitLine:{lineStyle:{color:'#e4e5de'}}},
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
      <div><p class="eyebrow">SMALL DELEGATIONS / 效率奇迹</p><h3 id="efficiency-title">36 条参赛记录，能换来几行奖牌？</h3></div>
      <p>大国用规模换奖牌，小代表团用浓度。横轴纵轴都是记录行（条），团体成员分别计入；对角线之上，是"参赛行转化为获奖行"的效率。</p>
    </div>
    <div v-if="!scatter.length" class="empty-state">当前快照没有效率数据。</div>
    <template v-else>
      <div class="analysis-split">
        <div>
          <p class="eyebrow">2024 巴黎 / 获奖率排行</p>
          <h3>朝鲜的参赛行，44% 变成了奖牌行。</h3>
          <table class="efficiency-table">
            <thead><tr><th>代表团</th><th>参赛行</th><th>获奖行</th><th>转化率</th></tr></thead>
            <tbody>
              <tr v-for="r in ranked" :key="r.noc"><td>{{cname(r.noc)}} <small>{{r.noc}}</small></td><td>{{num(r.rows)}}</td><td>{{num(r.medalRows)}}</td><td><b>{{pct(r.rate)}}</b></td></tr>
            </tbody>
          </table>
          <p class="small-note">对照：美国 854 行 / 321 行（37.6%），中国 460 行 / 168 行。转化率高不等于奖牌多——斐济 {{fiji?num(fiji.rows):36}} 行参赛换来 {{fiji?fiji.medalRows:14}} 行银牌，全部来自一枚男子七人制橄榄球团体银牌；按枚数口径，斐溪巴黎是 1 枚银牌。</p>
        </div>
        <Chart reading="每点是一支 2024 参赛代表团，两轴均为对数坐标；越靠左上，参赛行转化为获奖行的比例越高。橙色点可点击查看。" interaction="触碰查看该队两个读数 · 滑块可放大小代表团区域" :option="option" label="参赛规模与获奖行 · 2024" :height="340" source="赛题 CSV · 排除1906 · 成员记录口径（条），非奖牌枚数"/>
      </div>
      <div class="crowded-podiums">
        <div><p class="eyebrow">史上最拥挤的领奖台</p><p>一枚团体金牌，最多被拆成多少行记录？</p></div>
        <button v-for="(p,i) in podiums" :key="p.year+p.event" :class="{selected:hoveredPodium===i}" @mouseenter="hoveredPodium=i">
          <strong>{{p.rows}}行</strong><span>{{p.year}} {{p.event.replace(/^.*?Men's |^.*?Women's /,'')}}</span>
        </button>
      </div>
      <p class="chart-source">1908 伦敦男子体操团体全能：38 行记录共享 1 枚金牌——"条"与"枚"差异的历史极值。棒垒球三届 24 行次之。拥挤榜按金牌行数排序 · 团体成员行分别计入</p>
    </template>
  </section>
</template>
