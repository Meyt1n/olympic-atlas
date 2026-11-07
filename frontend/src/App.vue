<script setup lang="ts">
import {ref,reactive,toRefs,provide,computed,onMounted,onBeforeUnmount,watch,nextTick,defineAsyncComponent} from 'vue'
import {ArrowUpRight,ArrowRight,ArrowDown,Download,Database,Check,ChevronRight,Menu,X,Info,ExternalLink,Search,RefreshCw} from 'lucide-vue-next'
import Chart from './components/Chart.vue'
import EditorialOrnament from './components/EditorialOrnament.vue'
import ResearchCharts from './components/ResearchCharts.vue'
import DeepDiveCharts from './components/DeepDiveCharts.vue'
import CountryBodyAtlas from './components/CountryBodyAtlas.vue'
import CountryJourneys from './components/CountryJourneys.vue'
import ResearchContent from './components/ResearchContent.vue'
import TopicNav from './components/TopicNav.vue'
import MotionCard from './components/MotionCard.vue'
import PageBackdrop from './components/PageBackdrop.vue'
import {pages,getPage,firstTopic,topicValid,anchorDestination,type PageId} from './navigation'
import {buildProfiles} from './profiles'
import SportProgramme from './components/SportProgramme.vue'
import VenueAtlas from './components/VenueAtlas.vue'
import ExplorationPanel from './components/ExplorationPanel.vue'
import MedalRace from './components/MedalRace.vue'
import DynastyBoard from './components/DynastyBoard.vue'
import AgeLens from './components/AgeLens.vue'
import ForecastLens from './components/ForecastLens.vue'
import EfficiencyLens from './components/EfficiencyLens.vue'
import WatchmenBoard from './components/WatchmenBoard.vue'
import NameTraps from './components/NameTraps.vue'
import GeopoliticsLens from './components/GeopoliticsLens.vue'
import {defaults,readObservation,observationURL,observationKey} from './observation'
import type {ProfileCase,OlympicStories} from './olympicStories'
import type {MedalMetric,RecordsScope,ResearchChapter,ResearchContext,Selection} from './editionLens'
import {colors,nameOf,sportName,pct,num,baseGrid,lineOption,rankOption,fingerprintOption,riverOption} from './charts'

const ReaderTools=defineAsyncComponent(()=>import('./components/ReaderTools.vue'))
const observation=reactive(readObservation(new URL(location.href)))
provide(observationKey,observation)
const {year,country,basis,rankBasis,rankMetric,sport:selectedSport,bridgeMetric,page,topic}=toRefs(observation)
const data=ref<any>(null),error=ref(''),loading=ref(true),riverMode=ref('share'),active=ref('intro'),menuOpen=ref(false),qualityOpen=ref('duplicates'),sourceOpen=ref(false),experimentMetric=ref('gold'),detailOpen=ref(false),detailRows=ref<any[]>([]),detailTotal=ref(0),detailOffset=ref(0),detailError=ref(''),detailIssue=ref(''),detailBusy=ref(false)
const shareMessage=ref(''),basisMessage=ref('')
const siteHeader=ref<HTMLElement>()
function updateHeaderSurface(){siteHeader.value?.toggleAttribute('data-scrolled',window.scrollY>16)}
let restoring=true,historyTimer:ReturnType<typeof setTimeout>|undefined
const teamInfo=ref<any>({members:[]}),deepData=ref<any>(null)
const stories=ref<OlympicStories>()
const detailScope=ref<RecordsScope>()
const detailYear=computed(()=>detailScope.value?.year??year.value)
const detailClose=ref<HTMLButtonElement>()
const showRawId=computed(()=>Boolean(detailScope.value?.name))
let detailRequest:AbortController|undefined
const currentPage=computed(()=>{
 const selected=getPage(page.value)
 return selected.id==='women'&&!data.value?.demographics?{...selected,topics:selected.topics.filter(t=>t.id!=='age')}:selected
})
const topicPages=pages.filter(p=>p.id!=='home')
const pageIndex=computed(()=>pages.findIndex(p=>p.id===page.value))
const previousPage=computed(()=>pages[pageIndex.value-1])
const nextPage=computed(()=>pages[pageIndex.value+1])
const profileCases=ref<ProfileCase[]>([]),profileFailure=ref('')
let profileRequest:Promise<void>|undefined
async function ensureProfiles(){
 if(profileCases.value.length)return
 if(!profileRequest)profileRequest=fetch('/api/country-journeys').then(async response=>{
  if(!response.ok)throw Error('代表团资料暂未读取')
  profileCases.value=buildProfiles(await response.json());profileFailure.value=''
 }).catch(error=>{profileFailure.value=error.message}).finally(()=>{profileRequest=undefined})
 await profileRequest
}
watch([page,topic],()=>{
 const selected=getPage(page.value),label=selected.topics.find(t=>t.id===topic.value)?.label
 document.title=page.value==='home'?'百年奥运 · 机会与版图':selected.label+(label?' · '+label:'')+' | 百年奥运'
 if(page.value==='countries'&&topic.value==='people')void ensureProfiles()
 if(page.value==='quality'&&topic.value==='sources')sourceOpen.value=true
},{immediate:true})
function pageHref(id:PageId,tab=firstTopic(id)){
 const target=getPage(id)
 const url=observationURL({...observation,page:id,topic:tab,anchor:target.anchor},[])
 return url.pathname+url.search+url.hash
}
async function openPage(id:PageId,tab=firstTopic(id)){
 stopPlayback();guideStep.value=-1;page.value=id;topic.value=tab;observation.anchor=getPage(id).anchor
 menuOpen.value=false;active.value=observation.anchor;shareMessage.value=''
 await nextTick();window.scrollTo({top:0,behavior:'instant'})
}
function openTopic(tab:string){if(topicValid(page.value,tab))void openPage(page.value,tab)}
const topicHref=(tab:string)=>pageHref(page.value,tab)

const chapters=[{id:'landscape',no:'01',name:'奖牌版图'},{id:'countries',no:'02',name:'国家指纹'},{id:'women',no:'03',name:'她的奥运'},{id:'sports',no:'04',name:'项目之河'},{id:'lab',no:'05',name:'口径实验'},{id:'quality',no:'06',name:'数据体检'}] as const
const researchOpen=ref<Record<ResearchChapter,boolean>>({landscape:false,countries:false,women:false,sports:false,lab:false,quality:false})
const journeyAtlas=ref<InstanceType<typeof CountryJourneys>>()
const bodyAtlas=ref<InstanceType<typeof CountryBodyAtlas>>()
const researchAnchors:Partial<Record<string,ResearchChapter>>={
  'rank-bridge':'landscape','medal-ledger':'landscape','award-supply':'landscape','medal-map':'landscape',
  'award-rules':'landscape',
  'eight-profiles':'countries','athlete-archive':'countries','women-opportunities':'women',
  'programme-lens':'sports','sprint-lens':'sports','host-lens':'lab','evidence-trail':'quality',
}
const guide=[
  {id:'rank-bridge',title:'榜单为什么换位'},
  {id:'programme-lens',title:'项目机会怎样变化'},
  {id:'body-atlas',title:'代表团强在哪里'},
  {id:'country-journeys',title:'第一枚奖牌怎么来'},
]
const guideStep=ref(-1),currentStop=computed(()=>guide[guideStep.value])
type PlaybackSource='body'|'ledger'
const playing=ref<PlaybackSource>()
let playbackTimer:ReturnType<typeof setInterval>|undefined
let pendingJump:{id:string;chapter:ResearchChapter;instant:boolean}|undefined
let jumpRevision=0
const d=computed(()=>data.value)
const researchContext=computed<ResearchContext>(()=>({
  year:year.value,country:country.value,sport:selectedSport.value,
  years:d.value?.meta.years??[],names:d.value?.meta.names??{},sports:d.value?.meta.sports??{},
  profiles:profileCases.value,venues:stories.value?.venues,
}))
const cname=(n:string)=>data.value?nameOf(data.value,n):n
const sname=(s:string)=>data.value?sportName(data.value,s):s
const current=computed(()=>d.value?.timeline.find((r:any)=>r.year===year.value))
const profile=computed(()=>d.value?.countryYears.find((r:any)=>r.year===year.value&&r.noc===country.value))
const isOfficial=computed(()=>basis.value==='official'&&year.value===2024)
const composition=computed(()=>{if(!d.value)return [];return isOfficial.value?d.value.officialCompositions.filter((r:any)=>r.noc===country.value):d.value.compositions.filter((r:any)=>r.year===year.value&&r.noc===country.value)})
const structure=computed(()=>{if(!d.value)return null;return isOfficial.value?d.value.officialStructures.find((r:any)=>r.noc===country.value):d.value.structures.find((r:any)=>r.year===year.value&&r.noc===country.value)})
const countryOfficial=computed(()=>d.value?.official.find((r:any)=>r.noc===country.value))
const rankings=computed(()=>{if(!d.value)return [];const official=rankBasis.value==='official'&&year.value===2024;const rows=official?d.value.official.map((r:any)=>({...r,value:rankMetric.value==='gold'?r.gold:r.total})):d.value.countryYears.filter((r:any)=>r.year===year.value).map((r:any)=>({...r,value:rankMetric.value==='gold'?r.gold:r.medalRecords}));return rows.sort((a:any,b:any)=>b.value-a.value||a.noc.localeCompare(b.noc))})
const qdetail=computed(()=>d.value?.quality.find((q:any)=>q.id===qualityOpen.value))
const sportRows=computed(()=>d.value?.flow.filter((r:any)=>r.sport===selectedSport.value)||[])
const visibleCountries=computed(()=>d.value?.meta.focus||[])
const decomposition=computed(()=>d.value?.decompositions.find((r:any)=>r.noc===country.value))
const sensitivity=computed(()=>d.value?.sensitivity.find((r:any)=>r.noc===country.value))
const opportunity=computed(()=>d.value?.opportunity.filter((r:any)=>r.year===2024)||[])
const experiment=computed(()=>{if(!d.value)return [];return ['USA','CHN','NED','GBR','IND'].map(noc=>{const r=d.value.countryYears.find((r:any)=>r.year===2024&&r.noc===noc);const o=d.value.official.find((r:any)=>r.noc===noc);return {noc,record:experimentMetric.value==='gold'?r.gold:r.medalRecords,official:experimentMetric.value==='gold'?o.gold:o.total}})})
const economyCoverage=computed(()=>d.value?.meta.economyCoverage)
const rankOfficial=computed(()=>rankBasis.value==='official'&&year.value===2024)
watch(year,()=>{if(year.value!==2024){
 if(basis.value==='official'||rankBasis.value==='official')basisMessage.value='当前届次已统一切换为成员获奖记录；巴黎专题仍固定2024。'
 basis.value='records';rankBasis.value='records'
}else basisMessage.value=''})
watch(()=>researchOpen.value.landscape,open=>{if(!open)stopPlayback('ledger')})
watch(country,value=>{if(!restoring)observation.journeyCountry=value})
function researchChapter(id:string){
  if(Object.hasOwn(researchAnchors,id))return researchAnchors[id]
  return chapters.find(chapter=>'research-'+chapter.id===id)?.id
}
function scrollToSection(target:HTMLElement,instant=false){
  target.scrollIntoView({behavior:instant||window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  active.value=target.closest('.chapter')?.id??target.id
}
async function jump(id:string,instant=false){
  const legacy:Record<string,string>={'research-landscape':'rank-bridge','research-countries':'athlete-archive','research-women':'women-opportunities','research-sports':'programme-lens','research-lab':'host-lens','research-quality':'evidence-trail'}
  id=legacy[id]??id
  const destination=anchorDestination(id)
  if(destination){
    const keepTopic=destination.page===page.value&&id===getPage(destination.page).anchor
    if(page.value!==destination.page||(!keepTopic&&topic.value!==destination.topic))stopPlayback()
    page.value=destination.page;if(!keepTopic)topic.value=destination.topic
    active.value=getPage(destination.page).anchor
  }
  observation.anchor=id
  const expanded:Record<string,string>={'eight-profiles':'profiles','watchmen-board':'journey-waiting','dilution-lens':'lab-counts','efficiency-lens':'lab-counts','name-traps':'quality-identity'}
  if(expanded[id]&&!observation.explorations.includes(expanded[id]))observation.explorations.push(expanded[id])
  const revision=++jumpRevision
  pendingJump=undefined
  menuOpen.value=false
  const chapter=researchChapter(id)
  if(chapter){
    researchOpen.value[chapter]=true
    await nextTick()
  }
  if(revision!==jumpRevision)return
  const target=document.getElementById(id)
  if(target)scrollToSection(target,instant)
  else if(chapter){
    pendingJump={id,chapter,instant}
    const panel=document.getElementById('research-'+chapter)
    if(panel)scrollToSection(panel,instant)
  }
}
function finishResearchJump(chapter:ResearchChapter){
  if(pendingJump?.chapter!==chapter)return
  const target=document.getElementById(pendingJump.id)
  if(target&&researchOpen.value[chapter])scrollToSection(target,pendingJump.instant)
  pendingJump=undefined
}
async function followResearch(id:string){
  await jump(id)
}
async function goGuide(step:number){
  guideStep.value=step
  if(currentStop.value)await followResearch(currentStop.value.id)
}
function startGuide(){
  stopPlayback()
  applyResearch({year:2024,country:'NED',sport:'Hockey'})
  bridgeMetric.value='gold'
  void goGuide(0)
}
async function comparePools(){
  stopPlayback();await jump('body-atlas');await nextTick();bodyAtlas.value?.comparePools()
}

function stopPlayback(source?:PlaybackSource){
  if(source&&playing.value!==source)return
  clearInterval(playbackTimer)
  playbackTimer=undefined
  playing.value=undefined
}
function playEditions(source:PlaybackSource){
  const pause=playing.value===source
  stopPlayback()
  if(pause)return
  const years:number[]=d.value.meta.years
  if(year.value===years.at(-1))year.value=years[0]
  playing.value=source
  playbackTimer=setInterval(()=>{
    const next=years[years.indexOf(year.value)+1]
    if(next)year.value=next
    else stopPlayback()
  },1600)
}
function chooseCountry(noc:string){country.value=noc}
function applyResearch(value:Selection){
  if(value.country)country.value=value.country
  if(value.sport)selectedSport.value=value.sport
  if(value.year&&value.year!==year.value){stopPlayback();year.value=value.year}
}
function selectEdition(p:any){const y=Number(p.name);if(d.value.meta.years.includes(y))applyResearch({year:y})}
function resetSelection(){const selectedPage=page.value,selectedTopic=topic.value;stopPlayback();guideStep.value=-1;shareMessage.value='';Object.assign(observation,{...defaults,page:selectedPage,topic:selectedTopic,anchor:getPage(selectedPage).anchor,explorations:[]})}
function normalizeObservation(){
 const meta=data.value.meta
 if(page.value!=='home'&&!currentPage.value.topics.some(t=>t.id===topic.value)){
  topic.value=currentPage.value.topics[0].id;observation.anchor=currentPage.value.anchor
 }
 if(!meta.years.includes(year.value))year.value=2024
 if(!meta.years.includes(observation.compareYear))observation.compareYear=2016
 if(!meta.names[country.value])country.value='CHN'
 if(!meta.names[observation.compareCountry])observation.compareCountry='JPN'
 if(!meta.sports[selectedSport.value])selectedSport.value='Swimming'
 if(year.value!==2024){basis.value='records';rankBasis.value='records'}
}
function updateAddress(replace=false){
 if(restoring||!data.value)return
 const panels=chapters.filter(c=>researchOpen.value[c.id]).map(c=>c.id)
 const url=observationURL(observation,panels)
 if(url.href!==location.href)history[replace||playing.value?'replaceState':'pushState'](null,'',url)
}
watch([observation,researchOpen],()=>{
 if(restoring)return
 clearTimeout(historyTimer);historyTimer=setTimeout(()=>updateAddress(),80)
},{deep:true})
async function restoreAddress(){
 clearTimeout(historyTimer);restoring=true;stopPlayback();shareMessage.value=''
 Object.assign(observation,readObservation(new URL(location.href)))
 normalizeObservation()
 const panels=(new URL(location.href).searchParams.get('panels')??'').split(',')
 for(const c of chapters)researchOpen.value[c.id]=panels.includes(c.id)
 await nextTick()
 if(document.getElementById(observation.anchor)||researchChapter(observation.anchor))await jump(observation.anchor,true)
 await nextTick();restoring=false
}
function markObservationSection(event:Event){
 const target=(event.target as Element)?.closest('.country-body-atlas[id],.award-rules[id],.atlas-module[id],.chapter[id]')
 if(target?.id)observation.anchor=target.id
}
async function copyObservation(){
 clearTimeout(historyTimer)
 if(!document.getElementById(observation.anchor))observation.anchor=currentPage.value.anchor
 updateAddress(true)
 try{await navigator.clipboard.writeText(location.href);shareMessage.value='已复制当前页面链接，重新打开可恢复筛选。'}
 catch{shareMessage.value='筛选已保存到地址栏，可直接复制当前网址。'}
}
async function load(){
  loading.value=true;error.value=''
  const storyRequest=fetch('/api/olympic-stories').then(async response=>{
    if(response.ok)stories.value=await response.json()
  }).catch(()=>{})
  try{
    const r=await fetch('/api/atlas')
    if(!r.ok)throw new Error('数据接口返回 '+r.status)
    data.value=await r.json()
    const t=await fetch('/api/team')
    if(t.ok)teamInfo.value=await t.json()
    const deep=await fetch('/api/deep')
    if(deep.ok)deepData.value=await deep.json()
  }catch(e:any){error.value=e.message||'无法连接分析服务'}
  finally{await storyRequest;loading.value=false}
}
onMounted(async()=>{
  window.addEventListener('scroll',updateHeaderSurface,{passive:true})
  await load();await nextTick();if(!data.value)return
  normalizeObservation()
  const savedPanels=(new URL(location.href).searchParams.get('panels')??'').split(',')
  for(const c of chapters)researchOpen.value[c.id]=savedPanels.includes(c.id)
  const legacyResearch=new URLSearchParams(location.search).get('view')==='research'
  await jump(legacyResearch&&!location.hash?'rank-bridge':observation.anchor,true)
  await nextTick();restoring=false;updateAddress(true)
  updateHeaderSurface()
  window.addEventListener('popstate',restoreAddress);window.addEventListener('hashchange',restoreAddress)
})
onBeforeUnmount(()=>{clearTimeout(historyTimer);window.removeEventListener('scroll',updateHeaderSurface);window.removeEventListener('popstate',restoreAddress);window.removeEventListener('hashchange',restoreAddress);detailRequest?.abort();stopPlayback()})
watch(detailOpen,async open=>{
  if(open){await nextTick();detailClose.value?.focus({preventScroll:true})}
  else detailRequest?.abort()
})
async function showDetails(reset=true){
  detailOpen.value=true
  if(reset)detailOffset.value=0
  detailRequest?.abort()
  const request=new AbortController()
  detailRequest=request
  detailBusy.value=true
  detailError.value=''
  try{
    const params=new URLSearchParams({year:String(detailYear.value),limit:'15',offset:String(detailOffset.value)})
    if(detailIssue.value)params.set('issue',detailIssue.value)
    if(detailScope.value){
      const {sport,recordCity,noc,name,medal}=detailScope.value
      for(const [key,value] of Object.entries({sport,city:recordCity,noc,name,medal})){
        if(value)params.set(key,value)
      }
    }
    const r=await fetch('/api/records?'+params,{signal:request.signal})
    if(!r.ok)throw new Error('明细查询失败')
    const result=await r.json()
    if(request!==detailRequest)return
    detailRows.value=result.data
    detailTotal.value=result.total
  }catch(e:any){if(request===detailRequest&&e.name!=='AbortError')detailError.value=e.message}
  finally{if(request===detailRequest)detailBusy.value=false}
}
function openRecords(scope?:RecordsScope){
  detailScope.value=scope
  detailIssue.value=scope?.issue??''
  showDetails()
}
function inspectJourney(selection:Selection){
  applyResearch(selection)
  jump('body-atlas')
}

const landscapeLine=computed(()=>{if(!d.value)return {};return lineOption(d.value,'top5Share','前五代表团份额')})
const dilutionChart=computed(()=>{if(!d.value)return {};return {tooltip:{trigger:'axis',formatter:(p:any)=>{const r=p[0];const row=d.value.dilution[r.dataIndex];return `${row.year} 届<br/>${p[0].marker}获奖行占参赛行 ${pct(row.medalShare)}<br/>平均每个获奖席位 ${row.rowsPerAward.toFixed(1)} 行参赛`}},legend:{top:0,data:['获奖行占参赛行','平均每席位参赛行'],itemWidth:12,itemHeight:8,textStyle:{fontSize:11}},grid:{...baseGrid,top:48,left:52,right:58},xAxis:{type:'category',boundaryGap:false,data:d.value.dilution.map((r:any)=>r.year),axisLabel:{interval:4,showMinLabel:true,showMaxLabel:true,fontSize:11},axisLine:{lineStyle:{color:'#c6c7c0'}}},yAxis:[{type:'value',name:'获奖行占比',min:0,max:.4,axisLabel:{formatter:(v:number)=>(v*100).toFixed(0)+'%'},splitLine:{lineStyle:{color:'#e3e5dc'}}},{type:'value',name:'行 / 席位',min:0,max:10,splitLine:{show:false},axisLabel:{formatter:(v:number)=>v.toFixed(0)}}],series:[{name:'获奖行占参赛行',type:'line',data:d.value.dilution.map((r:any)=>r.medalShare),symbol:'circle',symbolSize:5,lineStyle:{width:2.5,color:colors[0]},itemStyle:{color:colors[0]},areaStyle:{color:colors[0],opacity:.06}},{name:'平均每席位参赛行',type:'line',yAxisIndex:1,data:d.value.dilution.map((r:any)=>r.rowsPerAward),symbol:'none',lineStyle:{width:1.8,type:'dashed',color:colors[1]}}]}})
const heroChart=computed(()=>{if(!d.value)return {};return {grid:{top:15,right:10,left:5,bottom:27,containLabel:true},tooltip:{trigger:'axis',formatter:(p:any)=>`${p[0].axisValue} 届<br/>${num(p[0].value)} 条参赛记录`},xAxis:{type:'category',boundaryGap:false,data:d.value.timeline.map((r:any)=>r.year),axisLabel:{color:'#d0d9bf',interval:9,fontSize:10},axisLine:{show:false},axisTick:{show:false}},yAxis:{show:false,type:'value'},series:[{type:'line',data:d.value.timeline.map((r:any)=>r.records),smooth:false,showSymbol:false,lineStyle:{color:'#c5d6a3',width:2},areaStyle:{color:'#c5d6a3',opacity:.12}}]}})
const coverChart=computed(()=>({color:['#7e9fd4','#e87665'],tooltip:{trigger:'axis'},legend:{top:0,left:2,data:['男性参赛记录','女性参赛记录'],itemWidth:15,itemHeight:7,textStyle:{fontSize:11}},grid:{left:45,right:20,top:45,bottom:32},xAxis:{type:'category',boundaryGap:false,data:d.value.timeline.map((r:any)=>r.year),axisLabel:{interval:4,fontSize:11,showMinLabel:true,showMaxLabel:true},axisTick:{show:false},axisLine:{lineStyle:{color:'#c6c7c0'}}},yAxis:{type:'value',name:'记录 / 条',splitLine:{lineStyle:{color:'#e5e5de'}},axisLabel:{formatter:(v:number)=>v>=1000?(v/1000)+'k':String(v)}},series:[{name:'女性参赛记录',type:'line',stack:'records',areaStyle:{opacity:.9},lineStyle:{width:1,color:'#e87665'},itemStyle:{color:'#e87665'},data:d.value.timeline.map((r:any)=>r.femaleRecords),showSymbol:false},{name:'男性参赛记录',type:'line',stack:'records',areaStyle:{opacity:.8},lineStyle:{width:1,color:'#7e9fd4'},itemStyle:{color:'#7e9fd4'},data:d.value.timeline.map((r:any)=>r.records-r.femaleRecords),showSymbol:false}]}))
const fingerprint=computed(()=>fingerprintOption(composition.value,d.value,isOfficial.value))
const scatter=computed(()=>{if(!d.value)return {};const rows=isOfficial.value?d.value.officialStructures:d.value.structures.filter((r:any)=>r.year===year.value);return {tooltip:{formatter:(p:any)=>`${cname(p.data.noc)}<br/>获奖项目组 ${p.value[0]}<br/>有效项目数 ${p.value[1].toFixed(2)}`},grid:baseGrid,xAxis:{type:'value',name:'获奖项目组数',nameLocation:'middle',nameGap:30,min:0,splitLine:{lineStyle:{color:'#e4e5de'}}},yAxis:{type:'value',name:'有效项目数',min:0,splitLine:{lineStyle:{color:'#e4e5de'}}},dataZoom:[{type:'slider',height:13,bottom:5,filterMode:'filter',showDataShadow:false,showDetail:false}],series:[{type:'scatter',data:rows.map((r:any)=>({name:cname(r.noc),noc:r.noc,value:[r.breadth,r.effective],symbolSize:r.noc===country.value?17:9,label:{show:[country.value,'USA','CHN','KEN','JAM'].includes(r.noc),position:r.noc==='KEN'?'top':'right',formatter:cname(r.noc),fontSize:11},itemStyle:{color:r.noc===country.value?colors[1]:colors[0],opacity:r.noc===country.value?1:.45}}))}]}})
const smallMultiples=computed(()=>{if(!d.value)return {};const years=d.value.meta.years;const max=Math.max(...d.value.countryYears.filter((r:any)=>d.value.meta.core.includes(r.noc)).map((r:any)=>r.share));const grids:any[]=[],xAxes:any[]=[],yAxes:any[]=[],series:any[]=[],titles:any[]=[];d.value.meta.core.forEach((noc:string,i:number)=>{const col=i%4,row=Math.floor(i/4);grids.push({left:(col*25+4)+'%',top:(row*49+12)+'%',width:'18%',height:'28%'});titles.push({text:cname(noc),left:(col*25+4)+'%',top:(row*49+1)+'%',textStyle:{fontSize:12,fontWeight:500,color:'#334d3e'}});xAxes.push({gridIndex:i,type:'category',data:years,axisLabel:{interval:28,fontSize:10},axisTick:{show:false},axisLine:{lineStyle:{color:'#bec7bb'}}});yAxes.push({gridIndex:i,type:'value',min:0,max:Math.ceil(max*100)/100,axisLabel:{show:col===0,formatter:(v:number)=>(v*100).toFixed(0)+'%',fontSize:10},splitNumber:2,splitLine:{lineStyle:{color:'#e8e8e0'}}});series.push({type:'line',xAxisIndex:i,yAxisIndex:i,data:years.map((y:number)=>d.value.countryYears.find((r:any)=>r.year===y&&r.noc===noc)?.share??null),connectNulls:false,showSymbol:false,lineStyle:{width:2,color:noc===country.value?colors[1]:colors[0]},areaStyle:{color:colors[0],opacity:.04}})});return {title:titles,tooltip:{trigger:'axis',valueFormatter:(v:number)=>pct(v)},grid:grids,xAxis:xAxes,yAxis:yAxes,series}})
const femaleLine=computed(()=>lineOption(d.value,'femaleShare','女性记录占比'))
const femaleCompare=computed(()=>{if(!d.value)return {};const nocs=[...d.value.meta.core,'BRA'];const rows=nocs.map(noc=>d.value.countryYears.find((r:any)=>r.year===year.value&&r.noc===noc)).filter(Boolean);return {color:[colors[0],colors[1]],tooltip:{trigger:'axis',valueFormatter:(v:number)=>pct(v)},legend:{top:0,data:['参赛记录','获奖记录'],itemWidth:12,itemHeight:8},grid:{...baseGrid,top:45},xAxis:{type:'value',min:0,max:1,axisLabel:{formatter:(v:number)=>(v*100).toFixed(0)+'%'},splitLine:{lineStyle:{color:'#e3e5dc'}}},yAxis:{type:'category',data:rows.map(r=>cname(r.noc)),axisLine:{show:false},axisTick:{show:false}},series:[{type:'scatter',name:'参赛记录',symbolSize:10,data:rows.map((r,i)=>[r.femaleShare,i])},{type:'scatter',name:'获奖记录',symbolSize:10,data:rows.map((r,i)=>[r.femaleMedalShare,i])}]}})
const decompositionChart=computed(()=>{const r=decomposition.value;if(!r)return {};return {grid:{...baseGrid,top:12},tooltip:{trigger:'axis',valueFormatter:(v:number)=>v.toFixed(2)+' 个百分点'},xAxis:{type:'value',name:'百分点',splitLine:{lineStyle:{color:'#e3e5dc'}}},yAxis:{type:'category',data:['项目结构变化','项目内性别变化','共同项目净变化'],axisLine:{show:false},axisTick:{show:false}},series:[{type:'bar',barWidth:18,data:[r.structure*100,r.within*100,r.delta*100].map((v,i)=>({value:v,itemStyle:{color:i===2?colors[0]:v<0?'#9c8d76':colors[1]}})),label:{show:true,position:'right',formatter:(p:any)=>p.value.toFixed(2),fontSize:11}}]}})
const river=computed(()=>riverOption(d.value,riverMode.value,selectedSport.value))
const sportTimeline=computed(()=>{if(!d.value)return {};const b=sportRows.value;return {grid:{...baseGrid,left:45},tooltip:{trigger:'axis'},xAxis:{type:'category',data:d.value.meta.years,axisLabel:{interval:4,showMinLabel:true,showMaxLabel:true}},yAxis:{type:'value',name:'记录 / 条',splitLine:{lineStyle:{color:'#e3e5dc'}}},series:[{type:'bar',barWidth:'60%',data:d.value.meta.years.map((y:number)=>b.find((r:any)=>r.year===y)?.count||0),itemStyle:{color:colors[0]}}]}})
const opportunityChart=computed(()=>{if(!d.value)return {};return {color:[colors[0],colors[1]],legend:{data:['参赛代表团','获奖代表团'],top:0,itemWidth:12,itemHeight:8},tooltip:{trigger:'axis'},grid:{...baseGrid,top:45},xAxis:{type:'category',data:opportunity.value.map((r:any)=>sname(r.sport)),axisLabel:{interval:0}},yAxis:{type:'value',name:'代表团 / 个',splitLine:{lineStyle:{color:'#e3e5dc'}}},series:[{name:'参赛代表团',type:'bar',barMaxWidth:22,data:opportunity.value.map((r:any)=>r.nocs)},{name:'获奖代表团',type:'bar',barMaxWidth:22,data:opportunity.value.map((r:any)=>r.winnerNocs)}]}})
const experimentChart=computed(()=>({color:[colors[0],colors[1]],tooltip:{trigger:'axis'},legend:{data:['独立结果表 / 枚','CSV 获奖记录 / 条'],top:0,itemWidth:12,itemHeight:8},grid:{...baseGrid,top:48},xAxis:{type:'category',data:experiment.value.map((r:any)=>cname(r.noc))},yAxis:{type:'value',name:'数量（见图例单位）',splitLine:{lineStyle:{color:'#e3e5dc'}}},series:[{name:'独立结果表 / 枚',type:'bar',barMaxWidth:30,data:experiment.value.map((r:any)=>r.official),label:{show:true,position:'top',fontSize:11}},{name:'CSV 获奖记录 / 条',type:'bar',barMaxWidth:30,data:experiment.value.map((r:any)=>r.record),label:{show:true,position:'top',fontSize:11}}]}))
const economyChart=computed(()=>{if(!d.value)return {};return {tooltip:{formatter:(p:any)=>`${cname(p.data.noc)}<br/>人口 ${num(p.value[0])}<br/>2024 奖牌 ${p.value[1]} 枚<br/>每百万人 ${p.data.perMillion.toFixed(2)} 枚`},grid:{...baseGrid,left:48,right:32},xAxis:{type:'log',name:'人口 / 人（对数）',nameLocation:'middle',nameGap:30,logBase:10,axisLabel:{formatter:(v:number)=>v>=1e8?(v/1e8)+'亿':v>=1e4?(v/1e4)+'万':String(v)},splitLine:{lineStyle:{color:'#e3e5dc'}}},yAxis:{type:'value',name:'2024 奖牌 / 枚',splitLine:{lineStyle:{color:'#e3e5dc'}}},dataZoom:[{type:'slider',height:13,bottom:5,filterMode:'filter',showDataShadow:false,showDetail:false}],series:[{type:'scatter',data:d.value.economy.map((r:any)=>({...r,value:[r.population,r.medals],symbolSize:r.noc===country.value?16:8,label:{show:[country.value,'USA'].includes(r.noc),formatter:cname(r.noc),position:'right',fontSize:10},itemStyle:{color:r.noc===country.value?colors[1]:colors[0],opacity:.6}}))}]}})
function selectPoint(p:any){if(p.data?.noc)country.value=p.data.noc}
function selectRiver(p:any){const name=p.data?.[2]||p.name;const key=Object.keys(d.value.meta.sports).find(k=>sname(k)===name);if(key)selectedSport.value=key}
</script>

<template>
  <div v-if="loading" class="loading-screen"><div class="loading-symbol"></div><p>正在展开百年赛场</p><span>加载真实分析结果</span></div>
  <div v-else-if="error" class="loading-screen"><h1>分析服务暂未连接</h1><p>{{error}}</p><button class="primary-button" @click="load"><RefreshCw :size="16"/>重新连接</button><p>请稍后重试；本地启动步骤见项目README。</p></div>
  <template v-else>
    <PageBackdrop :page="page"/>
    <header ref="siteHeader" class="site-header" :class="{'is-menu-open':menuOpen}">
      <a :href="pageHref('home')" class="brand" @click.prevent="jump('intro')"><span class="brand-mark">O.</span><span>奥运观察<small>OLYMPIC ATLAS</small></span></a>
      <nav class="desktop-nav" aria-label="页面导航"><a v-for="c in pages" :key="c.id" :href="pageHref(c.id)" :class="{active:page===c.id}" :aria-current="page===c.id?'page':undefined" @click.prevent="openPage(c.id)">{{c.label}}</a></nav>
      <div class="header-actions"><label class="edition-picker"><span>届次</span><select v-model.number="year" aria-label="选择奥运届次" @change="stopPlayback()"><option v-for="y in d.meta.years" :value="y">{{y}}</option></select></label><div class="reader-tools-slot"><ReaderTools :context="page+':'+topic" :message="shareMessage||basisMessage" @copy="copyObservation" @reset="resetSelection" @opened="menuOpen=false"/></div><button class="mobile-menu icon-button" @click="menuOpen=!menuOpen" aria-label="展开页面导航"><Menu v-if="!menuOpen" :size="20"/><X v-else :size="20"/></button></div>
    </header>
    <nav v-if="menuOpen" class="mobile-nav" aria-label="移动页面导航"><a v-for="c in pages" :href="pageHref(c.id)" @click.prevent="openPage(c.id)">{{c.label}}</a></nav>

    <div v-if="currentStop" class="reader-guide-dock">
      <nav class="reader-guide" aria-label="专题导读">
        <span class="reader-guide-step">{{guideStep+1}} / {{guide.length}}</span><span class="reader-guide-title" :title="currentStop.title">{{currentStop.title}}</span>
        <button v-if="guideStep<guide.length-1" type="button" class="reader-guide-next" @click="goGuide(guideStep+1)">下一站 <ArrowRight :size="12"/></button>
        <button v-else type="button" class="reader-guide-next" @click="guideStep=-1">完成导读</button>
        <button type="button" class="reader-guide-exit" aria-label="退出导读" @click="guideStep=-1"><X :size="14"/></button>
      </nav>
    </div>
    <main :class="{'has-reader-guide':currentStop}" :data-page="page" :data-topic="topic" @change.capture="markObservationSection" @click.capture="markObservationSection">
<section v-if="page==='home'" id="intro" class="cover chapter">
<div class="cover-meta"><span>数据专题 / DATA JOURNAL</span><span>1896—2024 · 夏季奥运会</span><span>VOL. 01</span></div>
<EditorialOrnament variant="motion" class="cover-motion"/>
<div class="cover-heading"><div><p class="eyebrow">THE CHANGING GAMES</p><h1>百年奥运，<em>机会与版图。</em></h1></div><div class="cover-editorial"><span class="issue-script" aria-hidden="true">A century in motion</span><p>一场延续128年的比赛，胜负之外，还有怎样的变化？从项目结构、国家路径和女性参与，观察奥运机会的分配。</p><p class="cover-byline">30 届夏奥 · 232 条代表团轨迹 · 53 个项目色块</p></div></div>
<figure class="cover-story-art"><img src="/media/cover-sports.webp" alt="从古典场景延伸至现代跑步、游泳、自行车等运动的彩色主题插画" fetchpriority="high"/><figcaption>AI 主题插画 · 非历史照片与统计图</figcaption></figure>
<div class="story-entry-picks" aria-label="从三个发现进入">
  <MotionCard variant="story" tone="counts" eyebrow="01 / 名次与口径" title="荷兰的 67 条，为什么对应 15 枚？" image="/media/navigation/story-counts.webp" @activate="startGuide">
    <template #title><span class="motion-card__phrase">荷兰的 67 条，</span><wbr/><span class="motion-card__phrase">为什么对应 15 枚？</span></template>
  </MotionCard>
  <MotionCard variant="story" tone="supply" eyebrow="02 / 奖牌供给" title="329 个小项，如何颁出 1,044 枚？" image="/media/navigation/story-supply.webp" @activate="jump('award-rules')">
    <template #title><span class="motion-card__phrase">329 个小项，</span><wbr/><span class="motion-card__phrase">如何颁出 1,044 枚？</span></template>
  </MotionCard>
  <MotionCard variant="story" tone="first" eyebrow="03 / 首奖之后" title="第一枚奖牌之后，故事怎样继续？" image="/media/navigation/story-first.webp" @activate="applyResearch({country:'FIJ',year:2024});jump('country-journeys')">
    <template #title><span class="motion-card__phrase">第一枚奖牌之后，</span><wbr/><span class="motion-card__phrase">故事怎样继续？</span></template>
  </MotionCard>
</div>
<section class="page-directory" aria-labelledby="directory-title">
  <div><p class="eyebrow">CHOOSE A LENS</p><h2 id="directory-title">你想先看哪一面？</h2><p>每次进入一个主题，沿着问题继续读。</p></div>
  <nav class="page-cards" aria-label="主题页面">
    <MotionCard v-for="(item,i) in topicPages" :key="item.id" :href="pageHref(item.id)" :tone="item.id" :eyebrow="'0'+(i+1)" :title="item.label" :description="item.question" :image="'/media/'+item.art+'.webp'" @activate="openPage(item.id)"/>
  </nav>
</section>
<details class="data-details reading-guide">

          <summary>读图前，认识三个统计单位</summary>

          <dl class="reading-units">

            <div><dt>「条」数参赛或获奖记录</dt><dd>一名运动员在一个小项中留下一条记录。同一人参加多项、团体多人参赛，都会增加条数。</dd></div>

            <div><dt>「枚」数颁发的奖牌结果</dt><dd>一支团体队伍获得一枚奖牌，就计一枚。比较奖牌榜时先看图旁采用哪种口径。</dd></div>

            <div><dt>先看范围，再看图形</dt><dd>图前的「看什么」说明年份、横纵轴和分母。顶部筛选可联动，标注固定巴黎的专题统一用 2024 年结果。</dd></div>

          </dl>

          <div class="story-links">

            <button class="outline-button" @click="jump('landscape')">先看当届奖牌格局 <ArrowDown :size="14"/></button>

            <button class="outline-button" @click="startGuide">跟着荷兰读一遍 <ArrowRight :size="14"/></button>

          </div>

          <p class="small-note">上方导航进入不同主题；每页只展示当前栏目，选择会随观察链接保留。</p>

        </details>
<div class="cover-visual"><Chart reading="横轴是夏奥届次，面积表示男女参赛记录条数。一名运动员参加多个小项，会留下多条记录。" interaction="点击年份切换全站届次 · 图例可隐藏男性或女性" :option="coverChart" label="赛场的扩大与女性参与的增长" :height="270" source="参赛记录数量，非独立运动员人数 · 排除1906 · 点击时间点切换观察届次" @select="selectEdition"/><aside class="cover-observation"><span class="eyebrow">本期观察 / {{year}}</span><strong>{{num(current.records)}}</strong><span>条参赛记录</span><dl><div><dt>参赛代表团</dt><dd>{{current.nocs}}</dd></div><div><dt>女性记录占比</dt><dd>{{pct(current.femaleShare)}}</dd></div><div><dt>获奖代表团</dt><dd>{{current.winnerNocs}}</dd></div></dl><button class="text-button" @click="jump('landscape')">从图表开始<ArrowDown :size="15"/></button></aside></div>
</section>
<section v-if="page==='landscape'" id="landscape" class="chapter section-wrap">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">01</span><div><p class="eyebrow">01 / THE MEDAL LANDSCAPE</p><h2>奖牌版图<span>规模之外，看份额。</span></h2></div><p>项目扩容会推高绝对数量。把各代表团放回当届总量中，才能比较它们在赛场上的位置。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-medals.webp" alt="奖牌与领奖台主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='overview'">
<div class="section-controls"><div class="control-group"><label for="rank-basis">统计口径</label><select id="rank-basis" v-model="rankBasis"><option value="records">运动员获奖记录</option><option value="official" :disabled="year!==2024">独立政府结果表 · 仅2024</option></select></div><div class="segmented" role="group" aria-label="排名指标"><button :class="{selected:rankMetric==='total'}" @click="rankMetric='total'">全部获奖</button><button :class="{selected:rankMetric==='gold'}" @click="rankMetric='gold'">金牌</button></div><span class="control-note">{{year}} 届 · {{rankOfficial?'单位：枚':'单位：条，团体成员分别计数'}}</span></div>
<div class="chart-grid"><Chart reading="每条是一支代表团，条长是当前指标的数量。政府口径数奖牌枚数，成员口径数获奖记录条数，展示当届前十二名。" :option="rankOption(rankings,'value',d,rankOfficial)" :label="year+' 年代表团前十二位'" :height="390" :source="rankOfficial?'法国体育主管部门 · 小项获奖实体/队伍':'赛题 CSV · 排除1906 · 按所选记录数排序'"/><Chart reading="横轴是届次，纵轴是当届获奖记录最多的五支代表团合计占全球获奖记录的比例。" :option="landscapeLine" label="前五代表团占当届获奖记录的份额" :height="390"/></div>
<div class="reading-note"><span>我们的读法</span><p>总量与份额是两个问题。参赛规模扩大时，获奖记录增长未必意味着份额上升；跨届变化还受到项目结构、缺席和历史代表团变迁影响。</p></div>
<ResearchContent chapter="landscape" :slices="['medal-ledger']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
<details class="data-details"><summary>查看 {{year}} 年统计表 <span>{{rankings.length}} 个代表团</span></summary><div class="table-scroll"><table><thead><tr><th>展示序号</th><th>代表团</th><th>金{{rankOfficial?'牌':'牌记录'}}</th><th>银{{rankOfficial?'牌':'牌记录'}}</th><th>铜{{rankOfficial?'牌':'牌记录'}}</th><th>{{rankOfficial?'总奖牌 / 枚':'总获奖记录 / 条'}}</th></tr></thead><tbody><tr v-for="(r,i) in rankings" :key="r.noc"><td>{{Number(i)+1}}</td><td><button class="table-country" @click="chooseCountry(r.noc);jump('countries')">{{cname(r.noc)}} <small>{{r.noc}}</small></button></td><td>{{r.gold}}</td><td>{{r.silver}}</td><td>{{r.bronze}}</td><td>{{num(rankOfficial?r.total:r.medalRecords)}}</td></tr></tbody></table></div><p class="chart-source">展示顺序按所选数量降序，同值按代码排列；不等同于官方金银铜字典序榜位。</p></details>
</template>
<template v-if="topic==='compare'">
<ResearchContent chapter="landscape" :slices="['rank-bridge']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
<template v-if="topic==='supply'">
<ResearchContent chapter="landscape" :slices="['award-supply']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
<template v-if="topic==='history'">
<MedalRace :d="d"/>
<ExplorationPanel name="landscape" label="参赛覆盖与奖牌分布的更多对照">

        <ResearchCharts :data="d" section="landscape" :year="year" :country="country" :sport="selectedSport" :official="rankOfficial" @pick="applyResearch"/>

        <DeepDiveCharts v-if="deepData" :data="d" :deep="deepData" section="landscape" :country="country" @pick="applyResearch"/>

        </ExplorationPanel>
</template>
<template v-if="topic==='map'">
<ResearchContent chapter="landscape" :slices="['medal-map']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
</div></section>
<section v-if="page==='countries'" id="countries" class="chapter section-wrap alt-section">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">02</span><div><p class="eyebrow">02 / NATIONAL FINGERPRINTS</p><h2>国家指纹<span>赢得多，也有不同的路径。</span></h2></div><p>把获奖表现拆回项目：广度告诉我们触及多少领域，均衡程度告诉我们是否依赖少数优势。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-countries.webp" alt="不同运动项目主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='body'">
<CountryBodyAtlas ref="bodyAtlas" :research="true" :playing="playing==='body'" :data="d" :year="year" :country="country" :sport="selectedSport" @pick="applyResearch" @jump="followResearch" @play="playEditions('body')" @stop="stopPlayback('body')"/>
</template>
<template v-if="topic==='journey'">
<CountryJourneys ref="journeyAtlas" :research="true" :country="country" :year="year" :names="d.meta.names" :athlete="stories?.athlete" @pick="applyResearch" @inspect="inspectJourney"/>
<ExplorationPanel name="journey-waiting" label="那些仍在等待下一枚奖牌的代表团"><WatchmenBoard :d="d" @pick="applyResearch($event);jump('country-journeys')"/></ExplorationPanel>
</template>
<template v-if="topic==='structure'">
<div class="country-pills" role="group" aria-label="选择代表团"><button v-for="noc in visibleCountries" :key="noc" :class="{selected:country===noc}" @click="chooseCountry(noc)">{{cname(noc)}}<small>{{noc}}</small></button><select v-model="country" aria-label="选择其他代表团"><option v-for="(name,noc) in d.meta.names" :value="noc">{{name}} · {{noc}}</option></select></div>
<div class="profile-header"><div class="country-title"><span class="country-code">{{country}}</span><h3>{{cname(country)}}<small>{{year}} 届项目构成</small></h3></div><div class="control-group"><label for="profile-basis">图表口径</label><select id="profile-basis" v-model="basis"><option value="records">运动员获奖记录</option><option value="official" :disabled="year!==2024">独立政府结果表 · 2024</option></select></div><div class="profile-numbers"><div><strong>{{isOfficial?num(countryOfficial?.total??0):num(profile?.medalRecords??0)}}</strong><span>{{isOfficial?'奖牌 / 枚':'获奖记录 / 条'}}</span></div><div><strong>{{structure?.breadth??'—'}}</strong><span>获奖项目组</span></div><div><strong>{{structure?.effective?.toFixed(2)??'—'}}</strong><span>有效项目数</span></div></div></div>
<p v-if="!profile" class="empty-state">该代表团本届没有参赛记录。未参赛与参赛但未获奖分别处理。</p>
<div v-else-if="!composition.length" class="empty-state">所选口径没有该代表团的获奖记录，无法计算项目集中度。</div>
<div v-else class="chart-grid"><Chart reading="每条是当前代表团的一个项目，条长是获奖数量，末端百分比是该项目占本队全部获奖的份额，单位见横轴。" :option="fingerprint" :label="cname(country)+'的主要获奖来源'" :height="345" :source="isOfficial?'法国体育主管部门 · 研究项目归组 · 枚':'赛题 CSV · 研究项目归组 · 获奖记录条数'"/><Chart reading="每点是一支当届代表团。越靠右表示获奖项目更多，越靠上表示获奖在项目间的分布更均衡。" interaction="点击散点选择代表团 · 下方滑块可放大密集区" :option="scatter" label="广度与均衡度：每个点是一支代表团" :height="345" :source="(isOfficial?'2024 独立结果表':'所选届次 CSV 获奖记录')+' · 点击散点可选择国家'" @select="selectPoint"/></div>
<div class="insight-feature"><span class="insight-tag">发现 01</span><div><h3>项目更多，不等于分布更均衡。</h3><p>2024 年，按独立结果表及统一研究分组，美国在 <b>29</b> 组项目获奖，中国在 <b>21</b> 组获奖；有效项目数分别为 <b>7.20</b> 与 <b>12.05</b>。中国奖牌在项目间的分布更均衡，和“项目覆盖更广”是不同的描述。</p><p class="small-note">换用较细分组后，两者有效项目数约为 7.30 与 13.17，方向保持一致。该指标描述结构，不评价整体实力。</p></div></div>
<details class="method-details"><summary>“有效项目数”如何计算？查看口径敏感性</summary><p>各项目获奖份额为 p，有效项目数 = 1 / Σp²。若份额平均分布在10个项目上，有效项目数就是10。团体成员计数与分组粗细会改变结果，因此同时核对政府结果口径和较细分组。</p><table v-if="sensitivity"><thead><tr><th>{{cname(country)}} · 2024</th><th>研究项目组</th><th>较细分组</th></tr></thead><tbody><tr><td>获奖记录口径</td><td>{{sensitivity.recordsGrouped.effective?.toFixed(2)}}</td><td>{{sensitivity.recordsFine.effective?.toFixed(2)}}</td></tr><tr><td>独立结果表口径</td><td>{{sensitivity.officialGrouped.effective?.toFixed(2)}}</td><td>{{sensitivity.officialFine.effective?.toFixed(2)}}</td></tr></tbody></table><p class="small-note">较细分组仍受早期 Sport 字段粗细差异影响，只用于同届敏感性检查；小样本代表团的集中度不作实力比较。</p></details>
<ExplorationPanel name="countries" label="国家曲线、排名与结构的更多对照">

        <Chart reading="八幅小图共用纵轴，表示各队获奖记录占当届全球获奖记录的比例。未见参赛记录时断线。" :min-width="760" :option="smallMultiples" label="八个代表团的百年轨迹 · 获奖记录份额" :height="360" source="同一纵轴范围 · 未参赛留空 · 历史 NOC 分别保留 · 记录口径"/>

        <ResearchCharts :data="d" section="countries" :year="year" :country="country" :sport="selectedSport" :official="isOfficial" @pick="applyResearch"/>

        <DeepDiveCharts v-if="deepData" :data="d" :deep="deepData" section="countries" :country="country" @pick="applyResearch"/>

        </ExplorationPanel>
</template>
<template v-if="topic==='people'">
<p v-if="profileFailure" class="api-error">{{profileFailure}} <button class="outline-button" @click="ensureProfiles">重试</button></p>
<ResearchContent chapter="countries" :slices="['athlete-archive']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('countries')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
<ExplorationPanel name="profiles" label="八支代表团的精选阅读路线"><ResearchContent chapter="countries" :slices="['eight-profiles']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('countries')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/></ExplorationPanel>
</template>
</div></section>
<section v-if="page==='women'" id="women" class="chapter section-wrap">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">03</span><div><p class="eyebrow">03 / HER GAMES</p><h2>她的奥运<span>同一条上升曲线，不同的内部结构。</span></h2></div><p>女性记录占比接近一半，并不意味着每个国家、每个项目都同步变化。先看分母，再谈差距。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-women.webp" alt="女性运动员主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='opportunities'">
<ResearchContent chapter="women" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('women')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
<template v-if="topic==='structure'">
<div class="chart-grid"><Chart reading="横轴是届次，纵轴是女性参赛记录占当届全部参赛记录的比例，分母为记录条数。" :option="femaleLine" label="女性参赛记录占比 · 百年变化" :height="330" source="女性参赛记录 / 全部记录 · 非独立运动员人数比例"/><Chart reading="每行是一支代表团。蓝点是女性参赛记录占比，橙点是女性获奖记录占比，两者各用自己的记录总量作分母。" :option="femaleCompare" :label="year+' 年女性参赛与获奖记录占比'" :height="330" source="同一代表团内，两个比例的分母分别为全部参赛记录与全部获奖记录"/></div>
<div class="event-snapshots"><div><span class="eyebrow">项目机会的扩展</span><p>原始 Event 明确标注 Women's 的小项种类</p></div><div v-for="r in d.womenEventSnapshots" :key="r.year"><small>{{r.year}}</small><strong>{{r.count}}</strong><span>种</span></div></div>
<p class="chart-source">代表届次文本统计，非全期官方小项数据库。2020/2024 的 Event 泛化，因此不延续该序列；混合及开放项目不按 Sex 反推。</p>
<div class="insight-feature coral"><span class="insight-tag">发现 02</span><div><h3>巴西的女性获奖记录占比，为何从 14.0% 跃至 80.6%？</h3><p>2016 年为 <b>7 / 50</b>，2024 年为 <b>54 / 67</b>。巨大的变化值得追问，但团体项目会让每位成员都进入分母；这个指标不能直接当作独立女运动员的成功率或全面性别改善。</p><p class="small-note">2024年，足球与排球贡献35条女性获奖记录，占女性记录64.8%。独立结果表中女子小项奖牌为12/20=60%，另有1枚混合项目奖牌；小项性别和成员性别回答不同问题。</p></div></div>
<ExplorationPanel name="women" label="女性参与的结构与变化分解">

        <ResearchCharts :data="d" section="women" :year="year" :country="country" :sport="selectedSport" :official="false" @pick="applyResearch"/>

        <div class="analysis-split"><div><p class="eyebrow">进一步拆解 · {{cname(country)}}</p><h3>占比变化，来自项目之间<br/>还是项目内部？</h3><p>在 2016 与 2024 的共同项目组内，分别计算项目份额变化和项目内部女性占比变化。两项相加，等于共同项目范围的净变化。</p><p v-if="decomposition" class="small-note">共同项目覆盖：2016 {{pct(decomposition.coverage2016)}}，2024 {{pct(decomposition.coverage2024)}}。新增与退出项目不在该分解中；这是恒等式分解，不是因果估计。</p><p v-else class="small-note">当前代表团尚无两届共同项目的分解结果，请在国家画像中选择核心代表团。</p></div><Chart v-if="decomposition" reading="固定比较 2016 与 2024 的共同项目。前两条分别是项目份额和项目内女性比例的影响，合计为净变化，单位是百分点。" :option="decompositionChart" label="2016→2024 女性参赛记录占比变化分解" :height="235" source="共同项目组内重新归一分母 · 单位：百分点"/></div>

        </ExplorationPanel>
</template>
<template v-if="topic==='age'">
<AgeLens :d="d"/>
</template>
</div></section>
<section v-if="page==='sports'" id="sports" class="chapter section-wrap river-section">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">04</span><div><p class="eyebrow">04 / A RIVER OF SPORTS</p><h2>项目之河<span>赛场的边界，一直在改变。</span></h2></div><p>从拔河与艺术竞赛到滑板和霹雳舞。河流的宽度呈现参赛记录结构，项目的加入与退出另作核验。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-sports.webp" alt="历史与新增运动项目主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='river'">
<div class="section-controls"><div class="segmented" role="group" aria-label="河流图指标"><button :class="{selected:riverMode==='share'}" @click="riverMode='share'">当届记录占比</button><button :class="{selected:riverMode==='count'}" @click="riverMode='count'">参赛记录数</button></div><label class="control-group">选择项目<select v-model="selectedSport"><option v-for="(name,sport) in d.meta.sports" :value="sport">{{name}}</option></select></label></div>
<Chart reading="横轴是届次，每种颜色是一类研究项目。带宽表示当前选择的参赛记录占比或条数。" interaction="点击河流或下拉框选择项目 · 点击图例可隐藏系列" :option="river" :label="'百年项目结构 · '+(riverMode==='share'?'带宽为当届参赛记录占比':'带宽为参赛记录条数')" :height="420" source="研究项目组 · 前十类、两个研究案例和所选项目 · 点击举重或板球查看小项变迁 · 实际届次间连线不生成观测" @select="selectRiver"/>
<div class="era-notes"><div><span>1900—1920</span><strong>拔河曾是奥运项目</strong><p>历史项目会退出，不代表原始字段有误。</p></div><div><span>1912—1948</span><strong>艺术也曾走上领奖台</strong><p>不同作品可能留下相似记录，疑似重复需要核验。</p></div><div><span>2020</span><strong>改名，不等于新生</strong><p>体操、自行车等来源字段变细，不能画成旧项目消失。</p></div><div><span>2024</span><strong>附加，不等于首次</strong><p>滑板、冲浪、攀岩已在东京登场；霹雳舞首次加入。</p></div></div>
<ExplorationPanel name="sports" label="项目参赛、获奖与存在矩阵"><div class="chart-grid"><Chart reading="每柱是一届，柱高是当前项目的参赛记录条数。没有记录的届次记 0。" :option="sportTimeline" :label="sname(selectedSport)+' · 各届参赛记录'" :height="290" source="在本数据中的出现情况；0不自动等同官方退出结论"/><Chart reading="固定巴黎 2024。蓝柱数参加该运动的代表团，橙柱数其中获得奖牌的代表团，单位均为支。" :min-width="440" :option="opportunityChart" label="2024 附加运动：参赛覆盖与获奖分布" :height="290" source="参赛来自 CSV，获奖代表团已对照政府结果表；只描述分布，不推断因果"/></div><div class="reading-note"><span>发现 03</span><p>2024 年滑板有 <b>23</b> 个参赛代表团，奖牌分布于 <b>5</b> 个；攀岩分别为 <b>22</b> 与 <b>8</b>。新增舞台提供机会，但获奖覆盖并不自动与参赛覆盖等宽，扩容和分散是不同的问题。</p></div>

        <ResearchCharts :data="d" section="sports" :year="year" :country="country" :sport="selectedSport" :official="isOfficial" @pick="applyResearch"/>

        </ExplorationPanel>
<p class="source-link">项目身份依据：<a href="https://www.olympics.com/ioc/news/paris-2024-record-breaking-olympic-games-on-and-off-the-field" target="_blank" rel="noreferrer">IOC 巴黎2024总结<ExternalLink :size="12"/></a>；记录来源：赛题 CSV 与法国体育主管部门。1916、1940、1944 未举办，不补成正常届次。</p>
</template>
<template v-if="topic==='programme'">
<ResearchContent chapter="sports" :slices="['programme-lens']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('sports')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
<SportProgramme v-if="stories" :sport="selectedSport" :story="stories" @pick="selectedSport=$event"/>
</template>
<template v-if="topic==='dynasty'">
<DynastyBoard :d="d"/>
</template>
<template v-if="topic==='sprints'">
<ResearchContent chapter="sports" :slices="['sprint-lens']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('sports')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
</div></section>
<section v-if="page==='lab'" id="lab" class="chapter section-wrap alt-section">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">05</span><div><p class="eyebrow">05 / CHANGE THE UNIT</p><h2>专题研究<span>一个问题，一条研究路径。</span></h2></div><p>一枚团队奖牌，可以对应多条成员获奖记录。先理解统计单位，再理解榜单差异。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-lab.webp" alt="奖牌与观察方法主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='counting'">
<div class="lab-banner"><div><span>2024 PARIS</span><h3>同是 <em>40</em> 金，<br/>记录里却是 <em>131</em> 与 <em>71</em>。</h3></div><p>美国与中国的官方金牌数相同。原始 CSV 中每位团体成员分别计数，得到不同的金牌记录数。差异不是一项“更真实”的排名，而是不同问题的答案。</p></div>
<div class="section-controls"><div class="segmented" role="group" aria-label="口径实验奖牌类型"><button :class="{selected:experimentMetric==='gold'}" @click="experimentMetric='gold'">金牌</button><button :class="{selected:experimentMetric==='total'}" @click="experimentMetric='total'">全部奖牌</button></div><span class="control-note">固定 2024 届 · 两种统计单位分别标注</span></div>
<div class="chart-grid"><Chart reading="固定巴黎 2024。每队两柱分别数奖牌枚数和成员获奖记录条数，上方可切换金牌与总牌。" :option="experimentChart" label="同一代表团的两种计数" :height="330" source="法国体育主管部门结果表（枚）与赛题 CSV（条），不将记录数称为奖牌数"/><div class="lab-explainer"><h3>“去重一下”为什么不够？</h3><div class="count-equation"><span><strong>131</strong>金牌记录</span><ChevronRight :size="20"/><span><strong>39</strong>机械去重组</span><span class="not-equal">≠</span><span><strong>40</strong>官方金牌</span></div><p>2024 美国数据按“年份＋NOC＋Sport＋Event＋Medal”去重，只得 39 组。泛化小项、并列获奖与源数据缺口都会影响结果。</p><p class="small-note">独立结果表中美国与德国有铁人三项获奖项，原始 CSV 的相应获奖组缺失。两种来源要对照解释，不能把不一致全归因于团体人数。</p></div></div>
<ExplorationPanel name="lab-counts" label="继续看参赛与获奖记录的比例"><section id="dilution-lens" class="atlas-module" aria-labelledby="dilution-title">

          <div class="atlas-module-heading">

            <div><p class="eyebrow">INSIGHT / 概率稀释</p><h3 id="dilution-title">今天站上领奖台，比 1896 年难了一半以上。</h3></div>

            <p>1896 年，37.6% 的参赛行最终获奖；1952 年降到 10.8% 的谷底，巴黎回升到 15.3%。平均每个获奖席位对应的参赛行，从 2.7 行涨到 1960 年前后的 9 行以上。回升不是夺牌变容易——是奖牌供给扩张得比参赛更快。</p>

          </div>

          <div class="analysis-split">

            <div>

              <p class="eyebrow">怎么读这张图</p>

              <p>蓝线是获奖行占全部参赛行的比例（左轴），橙虚线是平均每个获奖席位对应的参赛行数（右轴）。两条线讲同一件事：参赛扩张快于奖牌供给。</p>

              <p class="small-note">口径：运动员×小项行（团体成员分别计入），排除 1906。该指标描述获奖概率被参赛规模稀释的程度，不衡量竞技水平高低。</p>

            </div>

            <Chart reading="蓝线是每届获奖行占全部参赛行的比例（左轴），橙虚线是平均每个获奖席位对应的参赛行数（右轴）。两条线讲同一件事：参赛扩张快于奖牌供给。" interaction="触碰查看各届两个读数" :option="dilutionChart" label="夺牌概率的百年稀释 · 1896–2024" :height="330" source="赛题 CSV · 排除1906 · 成员记录口径"/>

          </div>

        </section><EfficiencyLens :d="d"/></ExplorationPanel>
</template>
<template v-if="topic==='host'">
<ResearchContent chapter="lab" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('lab')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
<ExplorationPanel name="host-more" label="九个完整窗口的历史对照"><DeepDiveCharts v-if="deepData" :data="d" :deep="deepData" section="lab" :country="country" @pick="applyResearch"/></ExplorationPanel>
</template>
<template v-if="topic==='economy'">
<div class="analysis-split economy-block"><div><p class="eyebrow">真实外部数据 · WORLD BANK</p><h3>把国家放回它的规模里。</h3><p>人口多，奖牌就一定多吗？将巴黎奖牌表与世界银行 2024 年人口、2015 年不变价 GDP 匹配，查看同届背景。</p><p class="small-note">匹配 {{economyCoverage.matched}} / {{economyCoverage.total}} 个参赛 NOC；保留零奖牌样本。人口为对数坐标。历史或非国家代表团、代码未匹配及缺失值不补零。相关性不代表因果。</p><details class="method-details"><summary>查看匹配缺口</summary><p>{{economyCoverage.unmatched.join('、')}}</p><p>显式映射 NOC→世界银行经济体代码，并排除地区、收入组汇总值；个别地区经济体与奥委会管辖范围仍可能有差异。</p></details></div><Chart reading="固定巴黎 2024。每点是一支匹配到世界银行数据的代表团，横轴为人口，纵轴为奖牌枚数。对数横轴相邻大刻度相差十倍。" interaction="点击散点选择代表团 · 用滑块放大人口密集区" :option="economyChart" label="2024 人口与官方奖牌数量" :height="330" source="世界银行 SP.POP.TOTL（2024）＋法国体育主管部门奖牌表 · 点击选择代表团" @select="selectPoint"/></div>
<ExplorationPanel name="lab" label="计数口径与外部背景的更多对照">

        <ResearchCharts :data="d" section="lab" :year="year" :country="country" :sport="selectedSport" :official="true" @pick="applyResearch"/>



        </ExplorationPanel>
<details class="data-details"><summary>查看人口与经济背景数据 <span>{{d.economy.length}} 个匹配样本</span></summary><div class="table-scroll"><table><thead><tr><th>代表团</th><th>人口</th><th>GDP / 十亿美元</th><th>人均 GDP / 美元</th><th>奖牌 / 枚</th><th>每百万人奖牌</th></tr></thead><tbody><tr v-for="r in [...d.economy].sort((a,b)=>b.medals-a.medals)" :key="r.noc"><td>{{cname(r.noc)}}</td><td>{{num(r.population)}}</td><td>{{(r.gdp/1e9).toFixed(1)}}</td><td>{{num(Math.round(r.gdpPerCapita))}}</td><td>{{r.medals}}</td><td>{{r.perMillion.toFixed(2)}}</td></tr></tbody></table></div><p class="chart-source">GDP 与人均 GDP 均为 2015 年不变价美元；只在匹配成功的同届样本内比较。</p></details>
</template>
<template v-if="topic==='history'">
<GeopoliticsLens :d="d"/>
</template>
<template v-if="topic==='forecast'">
<ForecastLens :deep="deepData" :d="d"/>
</template>
</div></section>
<section v-if="page==='quality'" id="quality" class="chapter section-wrap">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">06</span><div><p class="eyebrow">06 / TRUST THE PROCESS</p><h2>数据与方法<span>0 个空值，也可能算错。</span></h2></div><p>对记录负责，才能对结论负责。每项检查都保留统计方式、处理决定和可追溯样例。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-quality.webp" alt="数据体检主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='audit'">
<div class="quality-layout"><div class="quality-list"><button v-for="q in d.quality" :key="q.id" :class="{selected:qualityOpen===q.id}" @click="qualityOpen=q.id"><span>{{q.title}}</span><strong>{{num(q.value)}}<small>{{q.unit}}</small></strong><ChevronRight :size="15"/></button></div><div v-if="qdetail" class="quality-detail"><p class="eyebrow">检查结果</p><h3>{{qdetail.title}}</h3><p>{{qdetail.decision}}</p><details class="method-details"><summary>查看检查规则</summary><code>{{qdetail.code}}</code></details><div v-if="qdetail.examples.length" class="table-scroll"><table><thead><tr><th>原始行号</th><th>届次 / NOC</th><th>姓名</th><th>原始项目</th></tr></thead><tbody><tr v-for="r in qdetail.examples" :key="r.record_id"><td>{{r.record_id}}</td><td>{{r.Year}} / {{r.NOC}}</td><td>{{r.Name}}</td><td>{{r.Sport}}<small class="event-text">{{r.Event}} · {{r.Medal}}</small></td></tr></tbody></table></div><p v-else class="small-note">完整检查与规则可通过下方分析文件下载复核。</p></div></div>
<ExplorationPanel name="quality" label="数据质量概览图">

        <ResearchCharts :data="d" section="quality" :year="year" :country="country" :sport="selectedSport" :official="false" @pick="applyResearch"/>

        </ExplorationPanel>
<ExplorationPanel name="quality-identity" label="从姓名跨度进一步检查身份"><NameTraps :d="d"/></ExplorationPanel>
</template>
<template v-if="topic==='evidence'">
<ResearchContent chapter="quality" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('quality')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
<VenueAtlas v-if="stories" :cases="stories.venues" @records="openRecords"/>
</template>
<template v-if="topic==='sources'">
<div class="method-grid"><article><Database :size="22"/><h3>原始记录保留</h3><p>{{num(d.meta.rawRows)}} 条原始记录；排除1906的 {{num(d.meta.excluded1906)}} 条后，分析 {{num(d.meta.rows)}} 条。疑似重复保留标签，Sport 原值与规范值并存。</p></article><article><Check :size="22"/><h3>结果可以复算</h3><p>图表来自同一分析版本 {{d.meta.version}}。代码、映射表、质量检查及外部数据哈希随项目保存。</p></article></div>
<div class="download-row"><a class="outline-button" href="/api/download/analysis" download><Download :size="15"/>分析数据</a><a class="outline-button" href="/api/download/mapping" download><Download :size="15"/>项目映射表</a><a class="outline-button" href="/api/download/country-year" download><Download :size="15"/>国家逐届统计</a><button class="outline-button" @click="openRecords()"><Search :size="15"/>查询原始记录</button><button class="text-button" @click="sourceOpen=!sourceOpen">{{sourceOpen?'收起':'查看'}}来源与引用<ArrowDown :size="15"/></button></div>
<div v-if="sourceOpen" class="source-list"><article v-for="s in d.sources" :key="s.id"><a :href="s.url" target="_blank" rel="noreferrer">{{s.publisher}}<ExternalLink :size="13"/></a><p>{{s.license}} · 获取：{{s.retrieved}}</p><code>SHA-256 {{s.sha256}}</code></article></div>
<details class="method-details"><summary>复现与性能记录</summary><article><ArrowUpRight :size="22"/><h3>优化有实测</h3><p>明细 {{num(d.performance.runs.scan.rows)}} 行预聚合为 {{num(d.performance.runs.aggregate.rows)}} 行；查询中位数 {{d.performance.runs.scan.medianMs}} → {{d.performance.runs.aggregate.medianMs}} ms，结果一致。</p><small>同机同连接各30次；首次不保证系统冷缓存。</small></article></details>
</template>
</div></section>
<nav v-if="page!=='home'" class="page-pagination" aria-label="继续阅读其他页面"><a v-if="previousPage" :href="pageHref(previousPage.id)" @click.prevent="openPage(previousPage.id)"><small>上一页</small>{{previousPage.label}}</a><a v-if="nextPage" :href="pageHref(nextPage.id)" @click.prevent="openPage(nextPage.id)"><small>下一页</small>{{nextPage.label}} <ArrowRight :size="15"/></a></nav>
</main>

    <footer class="site-footer"><div><a class="brand" :href="pageHref('home')" @click.prevent="openPage('home')"><span class="brand-mark">O.</span><span>百年奥运<small>机会与版图 · 1896—2024</small></span></a><p>从定义出发，让每一个发现有据可循。</p></div><div><strong>关于作品</strong><p>课程数据可视化项目 · 前后端分离</p><div v-if="teamInfo.members.length" class="team-members"><p v-for="m in teamInfo.members" :key="m.studentId">{{m.name}} · {{m.studentId}} · {{m.contribution}}%<br>{{m.role}}</p></div><button @click="jump('quality')">数据与方法<ArrowUpRight :size="13"/></button><a :href="pageHref('lab')" @click.prevent="openPage('lab')">专题研究 <ArrowUpRight :size="13"/></a></div><div><strong>继续阅读</strong><a :href="pageHref('countries')" @click.prevent="openPage('countries')">在人体上读国家画像</a><a :href="pageHref('quality','sources')" @click.prevent="openPage('quality','sources')">数据来源与下载</a><p>设计与开源署名见项目README</p></div></footer>

    <div v-if="detailOpen" class="modal-backdrop" @click.self="detailOpen=false">
      <section class="detail-modal" role="dialog" aria-modal="true" aria-labelledby="details-heading" @keydown.esc="detailOpen=false">
        <div class="modal-heading"><h2 id="details-heading">原始记录查询</h2><button ref="detailClose" class="icon-button" @click="detailOpen=false" aria-label="关闭记录查询"><X :size="22"/></button></div>
        <p class="small-note">{{detailYear}} 年 <span v-if="detailScope">· {{detailScope.label}}</span><span v-if="detailScope?.recordCity"> · 原字段 City = {{detailScope.recordCity}}</span> · record_id 对应原 CSV 数据行序号（不含表头）。</p>
        <label class="control-group">问题筛选<select v-model="detailIssue" @change="showDetails()"><option value="">全部记录</option><option value="generic">泛化小项</option><option value="compound">拼接项目</option><option value="duplicate">疑似重复</option></select></label>
        <p v-if="detailError" role="alert">{{detailError}}</p>
        <p v-else-if="detailBusy" role="status">正在查询…</p>
        <template v-else>
          <div class="table-scroll"><table><thead><tr><th>行号{{showRawId?' / 原始 ID':''}}</th><th>姓名 / 性别</th><th>NOC</th><th>原始项目 / 规范组</th><th>小项</th><th>奖牌</th></tr></thead><tbody><tr v-for="r in detailRows" :key="r.record_id"><td>{{r.record_id}}<small v-if="showRawId" class="event-text">{{r.player_id}}</small></td><td>{{r.Name}} / {{r.Sex}}</td><td>{{r.NOC}}</td><td>{{r.Sport}}<small class="event-text">{{sname(r.sport_group)}}</small></td><td>{{r.Event}}</td><td>{{r.Medal}}</td></tr></tbody></table><p v-if="!detailRows.length" class="empty-state">该届次没有符合筛选条件的记录。</p></div>
          <div class="pagination"><span>共 {{num(detailTotal)}} 条 · {{detailTotal?detailOffset+1:0}}—{{Math.min(detailOffset+15,detailTotal)}}</span><button class="outline-button" :disabled="detailOffset===0" @click="detailOffset-=15;showDetails(false)">上一页</button><button class="outline-button" :disabled="detailOffset+15>=detailTotal" @click="detailOffset+=15;showDetails(false)">下一页</button></div>
        </template>
      </section>
    </div>
  </template>
</template>
