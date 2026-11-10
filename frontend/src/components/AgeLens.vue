<script setup lang="ts">
import {computed} from 'vue'
import Chart from './Chart.vue'
import AtlasTable from './AtlasTable.vue'
import {colors,nameOf,sportName} from '../charts'

const props=defineProps<{d:any}>()
const dem=computed(()=>props.d?.demographics??null)
const SPORT_LINES=[{id:'Gymnastics',color:'#8b6cc8'},{id:'Shooting',color:'#e48b60'},{id:'Equestrian',color:'#d5a133'},{id:'Athletics',color:'#315fc5'},{id:'Swimming',color:'#13a0a7'}]

const ageChart=computed(()=>{
  const data=dem.value
  if(!data)return {}
  const years=data.editions.map((e:any)=>String(e.year))
  return {
    tooltip:{trigger:'axis',formatter:(params:any)=>{
      const list=Array.isArray(params)?params:[params]
      const year=list[0]?.axisValue
      const edition=data.editions.find((e:any)=>String(e.year)===year)
      const head=edition?`${year} 届 · 奖牌行 ${edition.n} 行<br/>中位 ${edition.median} 岁（${edition.q1}–${edition.q3}）`:`${year} 届`
      const lines=list.filter((p:any)=>!['四分位下沿','四分位距'].includes(p.seriesName)).map((p:any)=>`${p.marker}${p.seriesName}: ${p.value} 岁`)
      return [head,...lines].join('<br/>')
    }},
    legend:{top:0,left:2,data:['全部奖牌行',...SPORT_LINES.map(s=>sportName(props.d,s.id))],itemWidth:14,itemHeight:3,textStyle:{fontSize:11}},
    grid:{left:44,right:20,top:52,bottom:34},
    xAxis:{type:'category',boundaryGap:false,data:years,axisLabel:{interval:3,fontSize:10,showMinLabel:true,showMaxLabel:true},axisTick:{show:false},axisLine:{lineStyle:{color:'#c6c7c0'}}},
    yAxis:{type:'value',name:'年龄 / 岁',scale:true,splitLine:{lineStyle:{color:'#e5e5de'}}},
    series:[
      {name:'四分位下沿',type:'line',data:data.editions.map((e:any)=>e.q1),stack:'band',symbol:'none',lineStyle:{width:0},areaStyle:{opacity:0},silent:true,tooltip:{show:false}},
      {name:'四分位距',type:'line',data:data.editions.map((e:any)=>Math.round((e.q3-e.q1)*10)/10),stack:'band',symbol:'none',lineStyle:{width:0},areaStyle:{color:colors[0],opacity:.10},silent:true,tooltip:{show:false}},
      {name:'全部奖牌行',type:'line',data:data.editions.map((e:any)=>e.median),symbol:'circle',symbolSize:5,lineStyle:{width:3,color:colors[0]},itemStyle:{color:colors[0]}},
      ...SPORT_LINES.map(s=>{
        const points=new Map(data.sports.find((row:any)=>row.sport===s.id)?.points.map((p:any)=>[String(p.year),p.median])??[])
        return {name:sportName(props.d,s.id),type:'line',data:years.map((y:string)=>points.get(y)??null),connectNulls:false,symbol:'none',lineStyle:{width:1.6,color:s.color,opacity:.85},itemStyle:{color:s.color}}
      }),
    ],
  }
})

const extremes=computed(()=>{
  const data=dem.value
  if(!data)return {youngest:[],oldest:[]}
  const all=data.editions.flatMap((e:any)=>[e.youngest,e.oldest])
  return {
    youngest:[...all].sort((a,b)=>a.age-b.age).slice(0,3),
    oldest:[...all].sort((a,b)=>b.age-a.age).slice(0,3),
  }
})

const insight=computed(()=>{
  const data=dem.value
  if(!data)return ''
  const median=(id:string)=>data.sports.find((s:any)=>s.sport===id)?.points.at(-1)?.median
  const gym=median('Gymnastics'),shoot=median('Shooting')
  if(!gym||!shoot)return '选择两个项目对比年龄结构。'
  return `最近一届有数据的对比：体操奖牌行中位 ${gym} 岁，射击 ${shoot} 岁。年龄结构由项目和规则共同塑造，不说明哪个项目"更轻松"。`
})
const cname=(noc:string)=>nameOf(props.d,noc)
</script>

<template>
  <section id="age-lens" class="atlas-module age-lens" aria-labelledby="age-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">ATHLETE AGES / 年龄画像</p><h3 id="age-title">百年领奖台的年龄曲线</h3></div>
      <p>接入1896–2016公开历史数据集中的夏奥获奖记录，观察年龄中位数与四分位分布。年龄字段不在赛题CSV内，两份数据未作行级合并。</p>
    </div>
    <div v-if="!dem" class="empty-state">
      年龄对照需要外部快照 <code>data/external/athlete_events.json</code>（当前未就位）。
      在项目根目录运行 <code>python scripts/fetch_external.py</code> 下载公开数据集，再执行 <code>python scripts/analyze.py</code> 重建快照。
      本页其余功能不依赖该文件。
    </div>
    <template v-else>
      <Chart
        reading="粗线为当届全部获奖记录的年龄中位数，浅色带为四分位距（25%–75%区间）；细线对应五个代表项目的中位数（单届样本少于8条时断线）。"
        interaction="悬浮查看各届年龄中位数与四分位区间"
        :option="ageChart" label="奖牌得主年龄中位数 · 1896–2016" :height="330"
        source="Kaggle 120年奥运数据集（heesoo37） · 夏奥获奖记录 · 团体成员分别计数 · 截至2016年，未与赛题CSV行级合并"/>
      <div class="age-facts">
        <div>
          <span class="eyebrow">最年轻的获奖记录</span>
          <AtlasTable title="最年轻的获奖记录" kicker="AGES / YOUNGEST" meta="外部历史快照" :min-width="330" layout="stack" compact><table role="table"><thead><tr><th data-numeric>年龄 / 岁</th><th>姓名</th><th>代表团</th></tr></thead><tbody><tr v-for="r in extremes.youngest" :key="'y'+r.name+r.event"><td data-label="年龄 / 岁" data-numeric>{{r.age}}</td><td data-label="姓名" class="table-key table-text">{{r.name}}</td><td data-label="代表团">{{cname(r.noc)}}</td></tr></tbody></table></AtlasTable>
        </div>
        <div>
          <span class="eyebrow">最年长的获奖记录</span>
          <AtlasTable title="最年长的获奖记录" kicker="AGES / OLDEST" meta="外部历史快照" :min-width="330" layout="stack" compact><table role="table"><thead><tr><th data-numeric>年龄 / 岁</th><th>姓名</th><th>代表团</th></tr></thead><tbody><tr v-for="r in extremes.oldest" :key="'o'+r.name+r.event"><td data-label="年龄 / 岁" data-numeric>{{r.age}}</td><td data-label="姓名" class="table-key table-text">{{r.name}}</td><td data-label="代表团">{{cname(r.noc)}}</td></tr></tbody></table></AtlasTable>
        </div>
        <p class="small-note">{{insight}} 姓名沿用该数据集原文；团体成员行让集体项目在分布中权重更大，读数时先看单位。</p>
      </div>
    </template>
  </section>
</template>
