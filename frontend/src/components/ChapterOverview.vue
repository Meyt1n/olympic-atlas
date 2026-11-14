<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {ArrowUpRight} from 'lucide-vue-next'
import Chart from './Chart.vue'
import {colors,num,pct} from '../charts'
import {readEditionData,type EditionData,type ProgrammeEdition} from '../editionLens'

const props=defineProps<{mode:'medals'|'women'|'sports';year:number}>()
const emit=defineEmits<{year:[year:number];programme:[sport:string]}>()
const data=ref<EditionData>()
const failed=ref(false)
async function load(){
  failed.value=false
  try{data.value=await readEditionData()}
  catch{failed.value=true}
}
onMounted(load)

const editions=computed(()=>data.value?.editions??[])
const selected=computed(()=>editions.value.find(row=>row.year===props.year))
const previous=computed(()=>editions.value[editions.value.findIndex(row=>row.year===props.year)-1])
const change=computed(()=>selected.value&&previous.value?selected.value.events-previous.value.events:null)
const womenShare=(row:ProgrammeEdition)=>row.records?row.femaleRecords/row.records:null

function trend(series:{name:string;color:string;value:(row:ProgrammeEdition)=>number|null}[],unit:'枚'|'项'|'%',type:'line'|'bar'='line'){
  const multiple=series.length>1
  const format=(value:number)=>unit==='%'?pct(value):num(value)+' '+unit
  return {
    color:series.map(item=>item.color),
    legend:multiple?{top:0,left:6,itemWidth:12,itemHeight:8}:undefined,
    grid:{left:8,right:14,top:multiple?37:22,bottom:12,containLabel:true},
    tooltip:{trigger:'axis',valueFormatter:format},
    xAxis:{type:'category',data:editions.value.map(row=>String(row.year)),axisLabel:{interval:5,showMinLabel:true,showMaxLabel:true}},
    yAxis:{type:'value',min:0,max:unit==='%'?.5:undefined,splitNumber:4,axisLabel:{formatter:format}},
    series:series.map((item,index)=>({
      name:item.name,type,data:editions.value.map(row=>item.value(row)),
      barMaxWidth:12,symbol:'circle',symbolSize:6,lineStyle:{width:2},
      areaStyle:type==='line'?{opacity:.08}:undefined,
      markLine:index===0?{silent:true,symbol:'none',label:{show:false},lineStyle:{type:'dashed',color:'#a26b4d'},data:[{xAxis:String(props.year)}]}:undefined,
    })),
  }
}
const medals=computed(()=>trend([{name:'奖牌总量',color:colors[1],value:row=>row.medals}],'枚'))
const participation=computed(()=>trend([{name:'女性参赛记录占比',color:colors[1],value:womenShare}],'%'))
const womenEvents=computed(()=>trend([
  {name:'女子小项',color:colors[4],value:row=>row.womenEvents},
  {name:'混合小项',color:colors[3],value:row=>row.mixedEvents},
],'项','bar'))
const events=computed(()=>trend([{name:'正式小项',color:colors[2],value:row=>row.events}],'项','bar'))
function select(point:{name?:string}){
  const year=Number(point.name)
  if(editions.value.some(row=>row.year===year))emit('year',year)
}
</script>

<template>
  <section class="chapter-overview" :class="'chapter-overview--'+mode" aria-labelledby="chapter-overview-title">
    <div class="chapter-overview-heading">
      <h3 id="chapter-overview-title">{{mode==='medals'?'当届榜单与历届奖牌总量':mode==='women'?'女性参赛与设项机会':'历届正式小项数量'}}</h3>
      <label class="control-group">
        观察届次
        <select :value="year" :disabled="!data" @change="emit('year',Number(($event.target as HTMLSelectElement).value))">
          <option v-for="row in editions" :key="row.year" :value="row.year">{{row.year}}</option>
        </select>
      </label>
    </div>
    <div class="chapter-overview-grid">
      <slot v-if="mode==='medals'"/>
      <template v-if="data && selected">
        <Chart v-if="mode==='medals'" :option="medals" :label="year+' 年全球共颁发 '+num(selected.medals)+' 枚奖牌'"
          :height="280" compact source="历史奖牌表（1896—2020）与巴黎政府结果（2024） · 枚"
          interaction="点击曲线上的点，切换左侧榜单的届次。" @select="select"/>
        <template v-else-if="mode==='women'">
          <Chart :option="participation" :label="year+' 年女性参赛记录占比 '+pct(womenShare(selected)??0)"
            :height="250" compact :source="'赛题 CSV · '+num(selected.femaleRecords)+' / '+num(selected.records)+' 条参赛记录'"
            reading="每位运动员兼项时会产生多条记录。" @select="select"/>
          <Chart :option="womenEvents" label="女子与混合小项 · 逐届对照" :height="250" compact
            :source="'IOC 历史赛程附表 · '+year+' 年女子 '+selected.womenEvents+' 项，混合 '+selected.mixedEvents+' 项'"
            @select="select"/>
        </template>
        <template v-else>
          <Chart :option="events" label="历届夏奥正式小项" :height="250" compact
            source="IOC 历届正式赛程附表 · 项 · 按实际举办届次排列" @select="select"/>
          <aside class="chapter-overview-edition" :aria-label="year+' 年赛程'">
            <p class="eyebrow">{{year}} 年赛程</p>
            <p class="chapter-overview-stat">{{num(selected.events)}} <span>个正式小项</span></p>
            <p v-if="change!==null && previous" class="small-note">
              较 {{previous.year}} 年{{change===0?'持平':(change>0?'增加':'减少')+' '+Math.abs(change)+' 项'}}
            </p>
            <div class="chapter-overview-links">
              <button class="text-button" @click="emit('programme','Weightlifting')">举重级别怎么变？ <ArrowUpRight :size="14"/></button>
              <button class="text-button" @click="emit('programme','Cricket')">查看板球回归 <ArrowUpRight :size="14"/></button>
            </div>
          </aside>
        </template>
      </template>
      <div v-else class="chart-figure chapter-overview-status">
        <p v-if="failed" role="alert">历届赛程与奖牌总量暂未读取。</p>
        <p v-else role="status">正在读取历届数据…</p>
        <button v-if="failed" class="outline-button" @click="load">重新读取</button>
      </div>
    </div>
  </section>
</template>
