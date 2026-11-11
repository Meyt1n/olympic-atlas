<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,onMounted,ref,watch} from 'vue'
import {ArrowUpRight,ChevronDown,RefreshCw,X} from 'lucide-vue-next'
import Chart from './Chart.vue'
import {num} from '../charts'
import {medalTotal,type JourneyPoint} from '../olympicStories'
import {readCountryMapData,readMapPodium,type CountryMapData,type MapPodium} from '../mapLens'
import type {Selection} from '../editionLens'

const props=defineProps<{noc:string;name:string;sports:Record<string,string>;unmapped:boolean}>()
const emit=defineEmits<{close:[];jump:[id:string,selection:Selection];ready:[]}>()
const {tab,metric,year,sport}=useLensState('mapCountry',{tab:'history' as 'history'|'sports'|'podium',metric:'total' as 'total'|'gold',year:2024,sport:''})
const data=ref<CountryMapData>(),busy=ref(false),failure=ref(''),retry=ref(0)
const podium=ref<MapPodium[]>([]),podiumBusy=ref(false),podiumError=ref(''),podiumRetry=ref(0)
onMounted(()=>emit('ready'))
const medalKinds=[{key:'gold',label:'金',color:'#bd9b50'},{key:'silver',label:'银',color:'#99afc1'},{key:'bronze',label:'铜',color:'#ca9475'}] as const
const sname=(id:string)=>props.sports[id]??id
const paris=computed(()=>data.value?.team.points[data.value.years.indexOf(2024)]??null)
const point=computed(()=>data.value?.team.points[data.value.years.indexOf(year.value)]??null)
const allTotals=computed(()=>data.value?.team.points.reduce((sum,p)=>sum+medalTotal(p),0)??0)
const projects=computed(()=>(data.value?.groups??[]).filter(g=>g.medals.total>0).sort((a,b)=>b.medals[metric.value]-a.medals[metric.value]||b.medals.total-a.medals.total||a.sport.localeCompare(b.sport)))
const selectedProject=computed(()=>projects.value.find(g=>g.sport===sport.value))
const podiumRows=computed(()=>podium.value.filter(row=>row.noc===props.noc&&(metric.value==='total'||row.medal===1)).sort((a,b)=>a.medal-b.medal||a.event.localeCompare(b.event)))
const peak=computed(()=>{
 if(!data.value)return null
 const ranked=data.value.years.map((y,i)=>({year:y,total:metric.value==='gold'?(data.value!.team.points[i]?.medals[0]??0):medalTotal(data.value!.team.points[i])})).sort((a,b)=>b.total-a.total)
 return ranked[0]?.total?ranked[0]:null
})
const status=(p:JourneyPoint|null)=>!p?'未见参赛证据':medalTotal(p)?'获奖':'参赛未获奖'
watch([()=>props.noc,retry],async ([noc],_,onCleanup)=>{
 const controller=new AbortController();onCleanup(()=>controller.abort())
 busy.value=true;failure.value='';data.value=undefined;podium.value=[];sport.value='';year.value=2024
 try{const result=await readCountryMapData(noc,controller.signal);if(!controller.signal.aborted){data.value=result;sport.value=projects.value[0]?.sport??''}}
 catch(error){if(!controller.signal.aborted)failure.value=(error as Error).message}
 finally{if(!controller.signal.aborted)busy.value=false}
},{immediate:true})
watch([tab,sport,()=>props.noc,podiumRetry],async ([view,project],_,onCleanup)=>{
 const controller=new AbortController();onCleanup(()=>controller.abort())
 if(view!=='podium'||!project)return
 podiumBusy.value=true;podiumError.value='';podium.value=[]
 try{const result=await readMapPodium(project,controller.signal);if(!controller.signal.aborted)podium.value=result.data}
 catch(error){if(!controller.signal.aborted)podiumError.value=(error as Error).message}
 finally{if(!controller.signal.aborted)podiumBusy.value=false}
})
const timeline=computed(()=>{
 if(!data.value)return {}
 const d=data.value
 return {tooltip:{trigger:'axis',formatter:(params:any)=>{const index=params[0]?.dataIndex??0,p=d.team.points[index];return `${d.years[index]} · ${d.cities[index]}<br/>${p?`金 ${p.medals[0]} · 银 ${p.medals[1]} · 铜 ${p.medals[2]}<br/>共 ${medalTotal(p)} 枚`:status(p)}`}},grid:{left:35,right:15,top:17,bottom:26},xAxis:{type:'category',data:d.years.map(String),boundaryGap:false,axisLabel:{interval:5,fontSize:9,showMinLabel:true,showMaxLabel:true},axisLine:{lineStyle:{color:'#cbd6d8'}},axisTick:{show:false}},yAxis:{type:'value',min:0,minInterval:1,axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#dce3df99'}}},series:[{type:'line',name:metric.value==='total'?'奖牌合计':'金牌',connectNulls:false,symbolSize:4,data:d.team.points.map(p=>p?metric.value==='gold'?p.medals[0]:medalTotal(p):null),lineStyle:{width:2,color:'#537e9c'},itemStyle:{color:'#537e9c'},areaStyle:{color:'#7299b2',opacity:.1},markLine:{symbol:'none',silent:true,label:{show:false},data:[{xAxis:String(year.value)}],lineStyle:{color:'#c19359',width:1,type:'dashed'}}}]}
})
const sportChart=computed(()=>{
 const rows=projects.value.filter(g=>g.medals[metric.value]>0).slice(0,6).reverse()
 return {tooltip:{trigger:'axis',axisPointer:{type:'shadow'},formatter:(params:any)=>{const row=rows[params[0]?.dataIndex??0];return row?`${sname(row.sport)}<br/>金 ${row.medals.gold} · 银 ${row.medals.silver} · 铜 ${row.medals.bronze}<br/>共 ${row.medals.total} 枚`:''}},grid:{left:5,right:26,top:8,bottom:22,containLabel:true},xAxis:{type:'value',minInterval:1,axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#dce3df88'}}},yAxis:{type:'category',data:rows.map(g=>sname(g.sport)),axisLabel:{fontSize:10,width:78,overflow:'truncate'},axisTick:{show:false},axisLine:{show:false}},series:medalKinds.filter(k=>metric.value==='total'||k.key==='gold').map(kind=>({type:'bar',name:kind.label,stack:'medals',barWidth:10,itemStyle:{color:kind.color},data:rows.map(g=>g.medals[kind.key])}))}
})
function selectYear(params:{name?:string}){const value=Number(params.name);if(data.value?.years.includes(value))year.value=value}
function selectSport(params:{name?:string}){const group=projects.value.find(g=>sname(g.sport)===params.name);if(group){sport.value=group.sport;tab.value='podium'}}
function jump(id:string){emit('jump',id,{country:props.noc,year:id==='country-journeys'?year.value:2024,...(sport.value&&id==='body-atlas'?{sport:sport.value}:{})})}
</script>

<template>
 <section id="map-country-lens" class="map-country-lens" role="dialog" aria-modal="false" aria-labelledby="map-lens-title" :aria-busy="busy" :data-country="noc">
  <header class="map-lens-header"><div><p class="map-lens-kicker">COUNTRY NOTES / 国家观察窗</p><h4 id="map-lens-title">{{name}}<span>{{noc}}</span></h4></div><button type="button" class="map-lens-close" aria-label="关闭国家观察窗" @click="emit('close')"><X :size="18"/></button></header>
  <div v-if="busy" class="map-lens-loading" role="status"><span></span>正在展开{{name}}的奥运档案…</div>
  <div v-else-if="failure" class="map-lens-empty" role="alert"><p>{{failure}}</p><button class="map-lens-link" @click="retry++"><RefreshCw :size="13"/>重新读取</button></div>
  <template v-else-if="data">
   <div class="map-lens-score"><div class="map-lens-total"><span>巴黎2024 · 奖牌</span><strong>{{num(medalTotal(paris))}}<small>枚</small></strong></div><div class="map-lens-medals"><div v-for="(kind,i) in medalKinds" :key="kind.key" :data-medal="kind.key"><span>{{kind.label}}</span><strong>{{num(paris?.medals[i]??0)}}</strong></div></div></div>
   <p class="map-lens-milestones">首秀 <b>{{data.team.debut}}</b><span>／</span>首奖 <b>{{data.team.firstMedal??'尚无记录'}}</b><span>／</span>历届累计 <b>{{num(allTotals)}}</b> 枚</p>
   <p v-if="unmapped" class="map-lens-unmapped">该代表团无单一地理落点，档案按代表团代码统计。</p>
   <nav class="map-lens-tabs" aria-label="国家观察窗内容"><button :aria-pressed="tab==='history'" @click="tab='history'">历届走势</button><button :aria-pressed="tab==='sports'" @click="tab='sports'">项目构成</button><button :aria-pressed="tab==='podium'" @click="tab='podium'">小项清单</button></nav>
   <div class="map-lens-body" tabindex="0" role="region" aria-label="国家奖牌图表与明细，可上下滚动">
    <div class="map-lens-toolbar"><span>{{tab==='history'?'1896—2024 · 实际举办届次':'巴黎2024 · 团体按队伍计一枚'}}</span><div role="group" aria-label="观察窗奖牌指标"><button :aria-pressed="metric==='total'" @click="metric='total'">全部</button><button :aria-pressed="metric==='gold'" @click="metric='gold'">金牌</button></div></div>
    <template v-if="tab==='history'">
     <Chart :option="timeline" compact label="历届奖牌走势" :height="150" :source="name+'（'+noc+'）· 奖牌枚数 · 历史奖牌表／巴黎政府赛果 · 历史NOC独立 · 排除1906'" interaction="点选年份查看金银铜 · 断点为未见参赛证据" @select="selectYear"/>
     <div class="map-lens-edition"><label>查看届次<select v-model.number="year" aria-label="观察窗查看届次"><option v-for="y in data.years" :key="y" :value="y">{{y}}</option></select></label><div><strong>{{year}} · {{data.cities[data.years.indexOf(year)]}}</strong><p v-if="point">金 {{point.medals[0]}} · 银 {{point.medals[1]}} · 铜 {{point.medals[2]}}<b>共 {{medalTotal(point)}} 枚</b></p><p v-else>未见参赛证据，不作0枚处理</p></div></div>
     <p class="map-lens-insight" v-if="peak">历史{{metric==='gold'?'金牌':'总牌'}}峰值 <b>{{peak.year}}</b> · <b>{{peak.total}}</b> 枚；有参赛证据 <b>{{data.team.editions}}</b> 届。</p><p v-else class="map-lens-insight">截至巴黎2024，这份夏奥奖牌表中尚无{{metric==='gold'?'金牌':'奖牌'}}记录。</p>
     <details class="map-lens-details"><summary>逐届金银铜账本 <span>{{data.years.length}}届</span><ChevronDown :size="12"/></summary><div class="map-lens-table-scroll"><table role="table" class="map-lens-table"><caption class="map-lens-sr-only">{{name}}逐届夏奥奖牌，未见参赛证据显示破折号</caption><thead><tr><th scope="col">届次</th><th scope="col">金</th><th scope="col">银</th><th scope="col">铜</th><th scope="col">合计</th></tr></thead><tbody><tr v-for="(y,i) in data.years" :key="y" :class="{'is-current':year===y}"><th scope="row"><button :aria-label="'观察'+y+'年奖牌'" @click="year=y">{{y}}</button></th><td v-for="n in [0,1,2]" :key="n">{{data.team.points[i]?.medals[n]??'—'}}</td><td>{{data.team.points[i]?medalTotal(data.team.points[i]):'—'}}</td></tr></tbody></table></div></details>
    </template>
    <template v-else-if="tab==='sports'">
     <template v-if="projects.length"><Chart :option="sportChart" compact label="奖牌来自哪些项目？" :height="165" :source="name+'（'+noc+'）· 巴黎2024奖牌枚数 · 巴黎政府赛果 · 团体按队伍计一枚 · 研究项目组（游泳含马拉松游泳）'" :interaction="'前六项 · 点条形查小项 · 下滑看全部'+projects.length+'项'" @select="selectSport"/><div class="map-lens-table-scroll"><table role="table" class="map-lens-table"><caption class="map-lens-sr-only">{{name}}巴黎2024各研究项目组奖牌</caption><thead><tr><th scope="col">研究项目</th><th scope="col">金</th><th scope="col">银</th><th scope="col">铜</th><th scope="col">合计</th></tr></thead><tbody><tr v-for="g in projects" :key="g.sport"><th scope="row"><button @click="sport=g.sport;tab='podium'">{{sname(g.sport)}}</button></th><td>{{g.medals.gold}}</td><td>{{g.medals.silver}}</td><td>{{g.medals.bronze}}</td><td>{{g.medals.total}}</td></tr></tbody></table></div><p class="map-lens-note">表格保留三色原数，按当前指标排序。游泳组含马拉松游泳。</p></template><p v-else class="map-lens-empty">该代表团巴黎2024未获奖，暂无获奖项目构成。</p>
    </template>
    <template v-else>
     <template v-if="projects.length"><label class="map-lens-project-picker">选择研究项目<select v-model="sport" aria-label="观察窗小项项目"><option v-for="g in projects" :key="g.sport" :value="g.sport">{{sname(g.sport)}} · {{g.medals.total}}枚</option></select></label><p class="map-lens-note" v-if="selectedProject">{{sname(sport)}} · 全部奖牌{{selectedProject.medals.total}}枚；当前{{metric==='gold'?'仅看金牌':'查看金银铜'}}。</p><p v-if="podiumBusy" class="map-lens-empty" role="status">正在核对小项赛果…</p><div v-else-if="podiumError" class="map-lens-empty" role="alert"><p>{{podiumError}}</p><button class="map-lens-link" @click="podiumRetry++"><RefreshCw :size="13"/>重试小项赛果</button></div><div v-else-if="podiumRows.length" class="map-lens-podiums"><article v-for="(r,i) in podiumRows" :key="[r.event,r.name,r.medal,i].join('|')"><span :data-medal="medalKinds[r.medal-1].key">{{medalKinds[r.medal-1].label}}</span><div><h5>{{r.event}}</h5><small>{{r.discipline}}</small><p>{{r.name}}</p></div></article></div><p v-else class="map-lens-empty">该项目在当前奖牌筛选下没有获奖结果。</p></template><p v-else class="map-lens-empty">巴黎2024暂无小项获奖结果。可以沿历届走势查看历史成绩。</p>
    </template>
   </div>
   <footer class="map-lens-footer"><div><button @click="jump('country-journeys')">完整时间轴<ArrowUpRight :size="13"/></button><button @click="jump('body-atlas')">人体图谱<ArrowUpRight :size="13"/></button></div><p><a :href="data.sources.paris" target="_blank" rel="noreferrer">巴黎政府赛果</a> · <a :href="data.sources.historical" target="_blank" rel="noreferrer">历史奖牌表</a><span>历史NOC独立 · 排除1906</span></p></footer>
  </template>
 </section>
</template>
