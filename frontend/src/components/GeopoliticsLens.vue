<script setup lang="ts">
import {computed} from 'vue'
import Chart from './Chart.vue'
import {colors,nameOf,num} from '../charts'

interface Boycott{year:number;participating:number;absent:number;absentList:string[];absentTotal:number}
const props=defineProps<{d:any}>()
const geo=computed(()=>props.d?.geopolitics)
const boycotts=computed<Boycott[]>(()=>geo.value?.boycotts??[])
const merge=computed(()=>geo.value?.mergeHypothesis)
const cname=(noc:string)=>nameOf(props.d,noc)

const option=computed(()=>{
  if(!boycotts.value.length)return {}
  const series=boycotts.value.map(b=>({year:b.year,participating:b.participating,absent:b.absent}))
  const hostCity:Record<number,string>={1980:'莫斯科',1984:'洛杉矶'}
  return {
    tooltip:{trigger:'axis',axisPointer:{type:'shadow'}},
    legend:{top:0,data:['参赛代表团','两邻届均在场却缺席'],itemWidth:12,itemHeight:8,textStyle:{fontSize:11}},
    grid:{left:8,right:16,top:44,bottom:30,containLabel:true},
    xAxis:{type:'category',data:series.map(s=>`${s.year} ${hostCity[s.year]??''}`),
      axisLabel:{fontSize:12,color:'#334d3e'},axisTick:{show:false}},
    yAxis:{type:'value',name:'代表团 / 支',splitLine:{lineStyle:{color:'#e4e5de'}}},
    series:[
      {name:'参赛代表团',type:'bar',barWidth:34,data:series.map(s=>s.participating),
        label:{show:true,position:'top',fontSize:12,color:'#334d3e'},
        itemStyle:{color:colors[0],borderRadius:[3,3,0,0]}},
      {name:'两邻届均在场却缺席',type:'bar',barWidth:34,data:series.map(s=>s.absent),
        label:{show:true,position:'top',fontSize:12,color:'#b65c32'},
        itemStyle:{color:'#e8a37c',borderRadius:[3,3,0,0]}},
    ],
  }
})
</script>

<template>
  <section id="geopolitics-lens" class="atlas-module geopolitics-lens" aria-labelledby="geo-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">GEO SHIFTS / 地缘的投影</p><h3 id="geo-title">两次抵制，奖牌版图上的断层。</h3></div>
      <p>1980 莫斯科与 1984 洛杉矶互相缺席：参赛代表团数先跌到 80 再冲上 140。"缺席"用前后两邻届均在场的代表团衡量，不把自然退出算作抵制。</p>
    </div>
    <div v-if="!boycotts.length" class="empty-state">当前快照没有地缘数据。</div>
    <template v-else>
      <Chart reading="两根柱比较 1980 与 1984 的参赛代表团数；橙色是前后两邻届都在场、唯独该届缺席的代表团数量。" :option="option" label="抵制潮前后的参赛断层 · 1980 / 1984" :height="300" source="赛题 CSV · 排除1906 · 参赛代表团=该届有课程参赛记录的 NOC"/>
      <div class="boycott-lists">
        <div v-for="b in boycotts" :key="b.year">
          <p class="eyebrow">{{b.year}} 缺席 {{b.absent}} 支</p>
          <p class="boycott-names">{{b.absentList.map(cname).join('、')}}<template v-if="b.absent>b.absentList.length"> 等 {{b.absent}} 支</template></p>
        </div>
      </div>
      <div v-if="merge" class="analysis-split merge-block">
        <div>
          <p class="eyebrow">假设的镜子 / MERGE TEST</p>
          <h3>把苏联一脉全部合并，也追不上美国。</h3>
          <p>将 URS＋EUN＋RUS＋ROC 的 {{num(merge.sovietLineRecords)}} 行获奖记录全部加总，只有美国 {{num(merge.usaRecords)}} 行的 {{(merge.sovietLineRecords/merge.usaRecords*100).toFixed(0)}}%。冷战叙事里"苏联与美国势均力敌"的直觉，在百年累计口径下并不成立——势均力敌的是 1952–1988 的特定窗口，不是整部奥运史。</p>
          <p class="small-note">{{merge.note}} 政体变迁线索：URS（1952–1988）→ EUN（1992）→ RUS → ROC（2020）。合并仅为思想实验，各代码在所有正式图表中始终分列。</p>
        </div>
        <div class="merge-bars">
          <div class="merge-row"><span>美国 · 1896–2024</span><i :style="{width:'100%'}"></i><b>{{num(merge.usaRecords)}}</b></div>
          <div class="merge-row soviet"><span>苏联一脉（4 个代码合并）</span><i :style="{width:(merge.sovietLineRecords/merge.usaRecords*100)+'%'}"></i><b>{{num(merge.sovietLineRecords)}}</b></div>
          <p class="chart-source">获奖记录行口径（条），团体成员分别计入 · 排除1906 · 思想实验，不替代任何正式口径</p>
        </div>
      </div>
    </template>
  </section>
</template>
