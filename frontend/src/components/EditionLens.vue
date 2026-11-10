<script setup lang="ts">
import {computed} from 'vue'
import Chart from './Chart.vue'
import AwardSupply from './AwardSupply.vue'
import MedalGrowth from './MedalGrowth.vue'
import GenderEventAudit from './GenderEventAudit.vue'
import {colors,num,pct} from '../charts'
import type {EditionData,ProgrammeEdition,Selection} from '../editionLens'

const props=defineProps<{data:EditionData;year:number;mode:'supply'|'women'|'programme';names?:Record<string,string>;noc?:string}>()
const emit=defineEmits<{pick:[selection:Selection];jump:[id:string]}>()
const current=computed(()=>props.data.editions.find(row=>row.year===props.year)!)
const headings={
  supply:{id:'award-supply',kicker:'A / PODIUMS AND SHARE',title:'领奖台变多之后',intro:'正式小项、实际颁发、获奖队伍和头部份额，放在同一条夏奥时间线上。'},
  women:{id:'women-opportunities',kicker:'C / ACCESS TO THE GAMES',title:'多少人来了，又有多少小项可比？',intro:'用两幅图分别读参赛与赛程。逐届切换可查看分子、分母和资料表。'},
  programme:{id:'programme-lens',kicker:'D / PROGRAMME AND LABELS',title:'赛程的尺度，字段的尺度',intro:'把 IOC 的正式小项总量放在原始 Event 字段旁边，看看项目之河里的名字能够解释什么。'},
}
const heading=computed(()=>headings[props.mode])
const seriesYears=computed(()=>props.data.editions.map(row=>String(row.year)))
type SeriesDef={name:string;get:(row:ProgrammeEdition)=>number;color:string;kind?:'bar';dash?:boolean}
function plot(series:SeriesDef[],unit:string,percentage=false){
  return {
    color:series.map(item=>item.color),animationDurationUpdate:220,
    grid:{left:12,right:19,top:series.length>1?53:28,bottom:18,containLabel:true},
    legend:series.length>1?{top:2,left:3,itemWidth:14,itemHeight:8,textStyle:{fontSize:11}}:undefined,
    tooltip:{trigger:'axis',valueFormatter:(v:number)=>percentage?pct(v):num(v)+' '+unit},
    xAxis:{type:'category',data:seriesYears.value,axisLabel:{interval:5,showMinLabel:true,showMaxLabel:true,fontSize:10},axisTick:{show:false}},
    yAxis:{type:'value',min:0,max:percentage?(props.mode==='women'?.55:1):undefined,
      axisLabel:{formatter:(v:number)=>percentage?Math.round(v*100)+'%':num(v),fontSize:10},splitNumber:4,splitLine:{lineStyle:{color:'#e2e6df'}}},
    series:series.map((item,i)=>({
      name:item.name,type:item.kind??'line',data:props.data.editions.map(row=>item.get(row)),
      stack:item.kind==='bar'?'events':undefined,barMaxWidth:17,symbolSize:5,showSymbol:true,
      lineStyle:{width:2,type:item.dash?'dashed':'solid'},
      areaStyle:series.length===1?{opacity:.09}:undefined,
      markLine:i===0?{silent:true,symbol:'none',label:{show:false},lineStyle:{color:'#b77a55',type:'dotted'},data:[{xAxis:String(props.year)}]}:undefined,
    })),
  }
}
const supply=[
  {name:'正式小项',unit:'项',color:colors[2],get:(r:ProgrammeEdition)=>r.events},
  {name:'颁发奖牌',unit:'枚',color:colors[1],get:(r:ProgrammeEdition)=>r.medals},
  {name:'获奖代表团',unit:'队',color:colors[5],get:(r:ProgrammeEdition)=>r.winners},
  {name:'前五奖牌份额',unit:'%',color:colors[4],get:(r:ProgrammeEdition)=>r.top5Share},
]
const womenShare=computed(()=>plot([
  {name:'IOC 实际人数',color:colors[4],get:r=>r.female/r.athletes},
  {name:'CSV 参赛记录',color:colors[1],get:r=>r.femaleRecords/r.records,dash:true},
],'% ',true))
const womenEvents=computed(()=>plot([
  {name:'女子小项',color:colors[4],get:r=>r.womenEvents,kind:'bar'},
  {name:'混合小项',color:colors[3],get:r=>r.mixedEvents,kind:'bar'},
],'项'))
const programmePlot=computed(()=>plot([
  {name:'IOC 正式小项',color:colors[2],get:r=>r.events},
  {name:'CSV 不同 Event 文本',color:colors[1],get:r=>r.eventLabels,dash:true},
],'项'))
function select(point:{name?:string}){
  const year=Number(point.name)
  if(props.data.editions.some(row=>row.year===year))emit('pick',{year})
}
</script>

<template>
  <section :id="heading.id" class="atlas-module" :aria-labelledby="heading.id+'-title'">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">{{heading.kicker}}</p><h3 :id="heading.id+'-title'">{{heading.title}}</h3></div><p>{{heading.intro}}</p>
    </div>
    <div class="section-controls supplement-controls">
      <label class="control-group">观察届次<select :value="year" :aria-label="heading.title+'届次'" @change="emit('pick',{year:Number(($event.target as HTMLSelectElement).value)})"><option v-for="row in data.editions" :key="row.year" :value="row.year">{{row.year}}</option></select></label>
      <span class="small-note">点击折线或柱形可切换全站届次</span>
    </div>
    <template v-if="mode==='supply'">
      <div class="journey-milestones supplement-stats" aria-live="polite">
        <article v-for="item in supply" :key="item.name"><span>{{item.name}}</span><strong>{{item.unit==='%'?pct(item.get(current)):num(item.get(current))}}<small v-if="item.unit!=='%'">{{item.unit}}</small></strong></article>
      </div>
      <div class="chart-grid">
        <Chart v-for="item in supply" :key="item.name" reading="横轴为实际举办的夏奥届次，纵轴指标见图名。虚线标示当前所选届次。" interaction="点击年份切换全局届次" :option="plot([item],item.unit,item.unit==='%')" :label="item.name+' · 逐届'" :height="158"
          :source="item.unit==='项'?'IOC 赛程附表 / 项':'历史奖牌表与巴黎政府结果 / '+(item.unit==='%'?'份额':item.unit)" @select="select"/>
      </div>
      <div class="reading-note"><span>读图</span><p>从2000年悉尼到2024年巴黎，正式小项由300项增至329项，颁发奖牌由927枚增至1,044枚，获奖代表团由80支增至92支。两届各自前五名的合计奖牌份额均约38.2%。这是一对端点的比较，中间各届的波动需沿曲线查看。前五按当届奖牌总数选取，分母为当届全部已颁发奖牌。</p></div>
      <p class="story-links"><a :href="data.sources.programme.url" target="_blank" rel="noreferrer">IOC 历届赛程，第 4 页 ↗</a><a :href="data.sources.historical" target="_blank" rel="noreferrer">历史奖牌表 ↗</a><a :href="data.sources.paris" target="_blank" rel="noreferrer">巴黎奖牌结果 ↗</a></p>
      <AwardSupply :names="names??{}" @pick="emit('pick',$event)" @jump="emit('jump',$event)"/>
      <MedalGrowth :years="data.editions.map(e=>e.year)" :names="names??{}" :noc="noc" @pick="emit('pick',$event)"/>
    </template>
    <template v-else-if="mode==='women'">
      <div class="journey-milestones supplement-stats" aria-live="polite">
        <article><span>女性参赛记录</span><strong>{{pct(current.femaleRecords/current.records)}}</strong><small>{{num(current.femaleRecords)}} / {{num(current.records)}} 条</small></article>
        <article><span>IOC 女性参赛人数</span><strong>{{pct(current.female/current.athletes)}}</strong><small>{{num(current.female)}} / {{num(current.athletes)}} 人</small></article>
        <article><span>女子小项</span><strong>{{current.womenEvents}}<small>项</small></strong><small>共 {{current.events}} 个正式小项</small></article>
        <article><span>混合小项</span><strong>{{current.mixedEvents}}<small>项</small></strong><small>采用 IOC 历史附表分类</small></article>
      </div>
      <div class="chart-grid">
        <Chart reading="双线分别呈现 IOC 实际女性参赛人数占比与赛题 CSV 女性参赛记录占比。" :option="womenShare" label="女性参与度 · 实际人数占比与参赛记录占比" :height="230" source="IOC 赛程附表（人） vs 赛题 CSV（运动员–小项记录条数）" @select="select"/>
        <Chart reading="堆叠柱展示历届女子小项（紫）与混合小项（金）的数量演进。" :option="womenEvents" label="女子与混合小项 · 历届赛程演进" :height="230" source="IOC 女性参与报告第 6 页附表 · 1896年为 0 项" @select="select"/>
      </div>
      <p v-if="year===2024" class="first-medal-notes">巴黎在同一份 IOC 资料里有两种分类。第 {{data.sources.women.page}} 页附表列女子 {{current.womenEvents}} 项、混合 {{current.mixedEvents}} 项。第 {{data.parisText.page}} 页正文列女子 {{data.parisText.womenEvents}} 项、混合 {{data.parisText.mixedEvents}} 项。总小项均为 {{current.events}}，历届图统一采用附表；下方逐项表对照结果代码与赛程方案，保留附表尚不能唯一归因的差异。</p>
      <div class="reading-note"><span>读图</span><p>巴黎2024，CSV女性参赛记录占49.1%，IOC实际女性参赛人数占约49.0%；这届两种口径的比例接近，不代表整条历史曲线吻合。两者分别以记录总条数和参赛总人数为分母。按IOC历史附表，东京至巴黎女子小项从156项变为151项，混合小项从18项增至22项。小项设置、实际人数与参赛记录分别描述赛程机会、参加者与参赛活动。</p></div>
      <p class="story-links"><a :href="data.sources.women.url" target="_blank" rel="noreferrer">IOC 女性参与资料，第 3、6 页 ↗</a><a :href="data.sources.programme.url" target="_blank" rel="noreferrer">IOC 参赛人数，第 4 页 ↗</a></p>
      <GenderEventAudit/>
    </template>
    <template v-else>
      <div class="journey-milestones supplement-stats supplement-stats-three" aria-live="polite">
        <article><span>IOC 正式小项</span><strong>{{current.events}}<small>项</small></strong></article>
        <article><span>不同 Event 文本</span><strong>{{current.eventLabels}}<small>种</small></strong></article>
        <article><span>泛化小项标记</span><strong>{{num(current.genericRows)}}<small>条</small></strong></article>
      </div>
      <Chart reading="横轴为届次，两条线分别表示IOC正式小项数与赛题CSV中不同Event文本数；两者统计对象不同。" :option="programmePlot" label="IOC 正式小项数与源数据 Event 文本数对照" :height="260" source="IOC 正式赛程附表 vs 赛题 CSV 不同 Event 字符串数量（排除停办年份）" @select="select"/>
      <div class="reading-note"><span>读图</span><p>东京与巴黎正式小项分别为339项与329项；赛题CSV中巴黎仅有289种Event文本，3,535条记录使用了泛化标签。多个大项可能共用Men或Women，同一小项也可能存在不同拼写，差值不能直接换算为漏录小项数。河流带宽描述参赛记录结构；正式规则变化可继续查看举重级别与板球回归专题。</p></div>
      <div class="section-controls supplement-controls">
        <button class="outline-button" @click="emit('pick',{sport:'Weightlifting'});emit('jump','sport-programme')">下钻举重公斤级变迁 ↗</button>
        <button class="outline-button" @click="emit('pick',{sport:'Cricket'});emit('jump','sport-programme')">查看板球百年回归 ↗</button>
      </div>
      <p class="story-links"><a :href="data.sources.programme.url" target="_blank" rel="noreferrer">IOC 历届正式赛程，第 4 页 ↗</a></p>
    </template>
  </section>
</template>
