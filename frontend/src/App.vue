<script setup lang="ts">
import {ref,reactive,toRefs,provide,computed,onMounted,onBeforeUnmount,watch,nextTick,defineAsyncComponent} from 'vue'
import {ArrowUpRight,ArrowRight,ArrowDown,ArrowUp,Download,Database,Check,ChevronRight,Menu,X,Info,ExternalLink,Search,RefreshCw} from 'lucide-vue-next'
import Chart from './components/Chart.vue'
import AtlasTable from './components/AtlasTable.vue'
import EditorialOrnament from './components/EditorialOrnament.vue'
import ResearchCharts from './components/ResearchCharts.vue'
import DeepDiveCharts from './components/DeepDiveCharts.vue'
import CountryBodyAtlas from './components/CountryBodyAtlas.vue'
import CountryJourneys from './components/CountryJourneys.vue'
import CountryTrajectories from './components/CountryTrajectories.vue'
import ChapterOverview from './components/ChapterOverview.vue'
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
import {defaults,readObservation,observationURL,observationKey,useLensState,type Observation} from './observation'
import type {ProfileCase,OlympicStories} from './olympicStories'
import type {MedalMetric,RecordsScope,ResearchChapter,ResearchContext,Selection} from './editionLens'
import {readJson,type MedalLedgerData} from './editionLens'
import {colors,nameOf,sportName,pct,num,baseGrid,lineOption,rankOption,fingerprintOption,riverOption} from './charts'

const ReaderTools=defineAsyncComponent(()=>import('./components/ReaderTools.vue'))
const observation=reactive(readObservation(new URL(location.href)))
provide(observationKey,observation)
const {year,country,basis,rankBasis,rankMetric,sport:selectedSport,bridgeMetric,page,topic}=toRefs(observation)
const data=ref<any>(null),error=ref(''),loading=ref(true),active=ref('intro'),menuOpen=ref(false),sourceOpen=ref(false),detailOpen=ref(false),detailRows=ref<any[]>([]),detailTotal=ref(0),detailOffset=ref(0),detailError=ref(''),detailIssue=ref(''),detailBusy=ref(false)
const {riverMode,qualityOpen,experimentMetric}=useLensState('overview',{riverMode:'share',qualityOpen:'duplicates',experimentMetric:'gold'},observation)
provide('atlas-version',computed(()=>data.value?.meta.version??''))
const shareMessage=ref(''),basisMessage=ref('')
const siteHeader=ref<HTMLElement>(),mobileMenuButton=ref<HTMLButtonElement>(),showReturn=ref(false)
function updateHeaderSurface(){siteHeader.value?.toggleAttribute('data-scrolled',window.scrollY>16);showReturn.value=window.scrollY>720}
function focusContent(){document.getElementById('atlas-main')?.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'})}
function returnToTop(){document.getElementById('atlas-main')?.focus({preventScroll:true});window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function closeMobileMenu(restoreFocus=false){menuOpen.value=false;if(restoreFocus)mobileMenuButton.value?.focus({preventScroll:true})}
function closeMenuOnEscape(event:KeyboardEvent){if(event.key==='Escape'&&menuOpen.value){event.preventDefault();closeMobileMenu(true)}}
function closeMenuOnWideScreen(){if(window.innerWidth>1000)menuOpen.value=false}
let restoring=true,historyTimer:ReturnType<typeof setTimeout>|undefined
const teamInfo=ref<any>({members:[]}),deepData=ref<any>(null)
const stories=ref<OlympicStories>()
const optional=reactive({deep:{busy:false,error:''},stories:{busy:false,error:''}})
const optionalRequests=new Map<string,AbortController>()
const needsDeep=computed(()=>(page.value==='lab'&&(topic.value==='forecast'||(topic.value==='host'&&observation.explorations.includes('host-more'))))||(page.value==='landscape'&&topic.value==='history'&&observation.explorations.includes('landscape'))||(page.value==='countries'&&topic.value==='structure'&&observation.explorations.includes('countries')))
const needsStories=computed(()=>(page.value==='sports'&&topic.value==='programme')||(page.value==='countries'&&topic.value==='journey')||(page.value==='quality'&&topic.value==='evidence'))
async function loadOptional(kind:'deep'|'stories'){
 if(optional[kind].busy||(kind==='deep'?deepData.value:stories.value))return
 const state=optional[kind],controller=new AbortController();optionalRequests.set(kind,controller)
 const timer=setTimeout(()=>controller.abort(),15000)
 state.busy=true;state.error=''
 try{
  const response=await fetch(kind==='deep'?'/api/deep':'/api/olympic-stories',{signal:controller.signal})
  if(!response.ok)throw Error('数据暂未读取')
  const value=await response.json()
  if(kind==='deep')deepData.value=value;else stories.value=value
 }catch{state.error=kind==='deep'?'扩展分析暂未读取，其他图表可继续阅读。':'赛程与地点资料暂未读取，其他图表可继续阅读。'}
 finally{clearTimeout(timer);state.busy=false;optionalRequests.delete(kind)}
}
function ensureOptional(){if(needsDeep.value)void loadOptional('deep');if(needsStories.value)void loadOptional('stories')}
watch([needsDeep,needsStories],()=>{if(data.value)ensureOptional()})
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
 if(data.value)ensureOptional()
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
const overviewPages:PageId[]=['landscape','countries','women','sports']
async function openTopic(tab:string){
 if(!topicValid(page.value,tab))return
 const selectedPage=page.value
 await openPage(selectedPage,tab)
 if(overviewPages.includes(selectedPage)){
  const navigation=document.querySelector<HTMLElement>('.chapter .topic-navigation')
  if(navigation)scrollToSection(navigation,true)
 }
}
const topicHref=(tab:string)=>pageHref(page.value,tab)

const chapters=[{id:'landscape',no:'01',name:'奖牌版图'},{id:'countries',no:'02',name:'国家指纹'},{id:'women',no:'03',name:'她的奥运'},{id:'sports',no:'04',name:'项目之河'},{id:'lab',no:'05',name:'口径实验'},{id:'quality',no:'06',name:'数据体检'}] as const
const researchOpen=ref<Record<ResearchChapter,boolean>>({landscape:false,countries:false,women:false,sports:false,lab:false,quality:false})
const journeyAtlas=ref<InstanceType<typeof CountryJourneys>>()
const bodyAtlas=ref<InstanceType<typeof CountryBodyAtlas>>()
const researchAnchors:Partial<Record<string,ResearchChapter>>={
  'rank-bridge':'landscape','medal-ledger':'landscape','award-supply':'landscape','medal-map':'landscape',
  'award-rules':'landscape','medal-growth':'landscape','gender-event-audit':'women',
  'eight-profiles':'countries','athlete-archive':'countries','women-opportunities':'women',
  'programme-lens':'sports','sprint-lens':'sports','host-lens':'lab','evidence-trail':'quality',
}
interface GuideStop{id:string;title:string;note?:string;evidence?:string}
const storyGuide:GuideStop[]=[
  {id:'rank-bridge',title:'榜单为什么换位'},
  {id:'programme-lens',title:'项目机会怎样变化'},
  {id:'body-atlas',title:'代表团强在哪里'},
  {id:'country-journeys',title:'第一枚奖牌怎么来'},
]
const competitionGuide:GuideStop[]=[
 {id:'quality',title:'先看数据问题',note:'姓名、项目名称与奖牌单位，都需要先校正。',evidence:'课程CSV的11项检查保留原字段、检查结果与处理决定；主分析排除1906。'},
 {id:'rank-bridge',title:'同一届，两种名次',note:'荷兰67条金牌成员记录，对应15枚小项金牌。',evidence:'课程CSV按获奖成员计行；巴黎政府结果按获奖实体或队伍计枚。金牌数同值共享名次。'},
 {id:'country-record-trajectories',title:'八支代表团的轨迹',note:'总量增长之外，还要比较当届份额与参赛断点。',evidence:'八条曲线只用课程CSV计算：本队获奖记录／当届全部获奖记录。历史NOC分别保留，缺席不补零。'},
 {id:'women-opportunities',title:'她的奥运',note:'49.1%是女性参赛记录占比，人数需另读分母。',evidence:'课程CSV为7,312／14,892条；IOC实际人数为5,300／10,813人。两种统计量分列展示。'},
 {id:'programme-lens',title:'项目机会怎样变化',note:'Event文本种类与正式小项数量，需要分别统计。',evidence:'课程CSV保留项目改名与泛化标签；正式赛程另接IOC资料，展示记录结构与赛程机会的差别。'},
 {id:'body-atlas',title:'从结构进入人体图谱',note:'中国游泳12枚、跳水11枚；奖池份额却由跳水领先。',evidence:'巴黎政府结果：游泳研究组12／111，跳水11／24。人体面积不编码数量，部位仅作项目索引。'},
]
const guideMode=ref<'story'|'competition'>('story')
const guide=computed(()=>guideMode.value==='competition'?competitionGuide:storyGuide)
const guideStep=ref(-1),currentStop=computed(()=>guide.value[guideStep.value])
const guideDock=ref<HTMLElement>()
let guideSize:ResizeObserver|undefined
function updateGuideHeight(){document.getElementById('app')?.style.setProperty('--guide-dock-height',guideDock.value?Math.ceil(guideDock.value.getBoundingClientRect().height)+'px':'0px')}
watch(guideDock,element=>{guideSize?.disconnect();if(element){guideSize=new ResizeObserver(updateGuideHeight);guideSize.observe(element)}updateGuideHeight()})
onBeforeUnmount(()=>guideSize?.disconnect())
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
const parisEvidence=computed(()=>['FRA','CHN'].map(noc=>({noc,records:d.value?.countryYears.find((r:any)=>r.year===2024&&r.noc===noc)?.medalRecords,medals:d.value?.official.find((r:any)=>r.noc===noc)?.total})))
const rankUsesMedals=computed(()=>rankBasis.value==='official')
const rankOfficial=computed(()=>rankUsesMedals.value&&year.value===2024)
const historicalRankYear=computed(()=>d.value&&page.value==='landscape'&&year.value!==2024?year.value:undefined)
const historicalRanking=ref<MedalLedgerData>()
const rankFailure=ref(false),rankRetry=ref(0)
watch([historicalRankYear,rankRetry],async ([edition],_,onCleanup)=>{
 rankFailure.value=false
 if(edition===undefined||historicalRanking.value?.year===edition)return
 const controller=new AbortController()
 onCleanup(()=>controller.abort())
 try{
  const result=await readJson<MedalLedgerData>(`/api/medal-ledger?year=${edition}&scope=edition&basis=medals&metric=total`,controller.signal)
  if(!controller.signal.aborted)historicalRanking.value=result
 }catch{
  if(!controller.signal.aborted)rankFailure.value=true
 }
})
const rankReady=computed(()=>!rankUsesMedals.value||rankOfficial.value||historicalRanking.value?.year===year.value)
const overviewRankReady=computed(()=>year.value===2024||historicalRanking.value?.year===year.value)
const overviewRankings=computed(()=>{
 if(!d.value||!overviewRankReady.value)return []
 const rows=year.value===2024?d.value.official:historicalRanking.value?.data??[]
 return rows.map((row:{noc:string;total:number})=>({noc:row.noc,value:row.total}))
  .sort((a:{noc:string;value:number},b:{noc:string;value:number})=>b.value-a.value||a.noc.localeCompare(b.noc)).slice(0,8)
})
const rankSource=computed(()=>rankUsesMedals.value
 ?rankOfficial.value?'法国体育主管部门 · 巴黎 2024 小项结果':'olympicAthletes 历史奖牌表 · 1896—2020'
 :'赛题 CSV · 排除1906 · 按所选记录数排序')
const rankings=computed(()=>{
 if(!d.value||!rankReady.value)return []
 const rows=rankUsesMedals.value
  ?rankOfficial.value?d.value.official:historicalRanking.value?.data??[]
  :d.value.countryYears.filter((r:any)=>r.year===year.value)
 return rows.map((r:any)=>({...r,value:rankMetric.value==='gold'?r.gold:rankUsesMedals.value?r.total:r.medalRecords}))
  .sort((a:any,b:any)=>b.value-a.value||a.noc.localeCompare(b.noc))
})
const qdetail=computed(()=>d.value?.quality.find((q:any)=>q.id===qualityOpen.value))
const sportRows=computed(()=>d.value?.flow.filter((r:any)=>r.sport===selectedSport.value)||[])
const visibleCountries=computed(()=>d.value?.meta.focus||[])
const decomposition=computed(()=>d.value?.decompositions.find((r:any)=>r.noc===country.value))
const sensitivity=computed(()=>d.value?.sensitivity.find((r:any)=>r.noc===country.value))
const opportunity=computed(()=>d.value?.opportunity.filter((r:any)=>r.year===2024)||[])
const experiment=computed(()=>{if(!d.value)return [];return ['USA','CHN','NED','GBR','IND'].map(noc=>{const r=d.value.countryYears.find((r:any)=>r.year===2024&&r.noc===noc);const o=d.value.official.find((r:any)=>r.noc===noc);return {noc,record:experimentMetric.value==='gold'?r.gold:r.medalRecords,official:experimentMetric.value==='gold'?o.gold:o.total}})})
const economyCoverage=computed(()=>d.value?.meta.economyCoverage)
watch(year,()=>{if(year.value!==2024){
 if(basis.value==='official')basisMessage.value='国家项目构成已切换为成员获奖记录；巴黎专题仍固定2024。'
 basis.value='records'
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
  if(chapter)researchOpen.value[chapter]=true
  await nextTick()
  if(revision!==jumpRevision)return
  const target=document.getElementById(id)
  if(target)scrollToSection(target,instant)
  else if(chapter){
    pendingJump={id,chapter,instant}
    const panel=document.getElementById('research-'+chapter)
    if(panel)scrollToSection(panel,instant)
  }
}
watch(stories,()=>{
  if(observation.anchor!=='sport-programme')return
  const programme=document.getElementById('sport-programme')
  if(programme)scrollToSection(programme)
},{flush:'post'})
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
  if(guideMode.value==='competition'){
   if(step===1){applyResearch({country:'NED',year:2024,sport:'Hockey'});bridgeMetric.value='gold'}
   if(step===2){applyResearch({country:'CHN',year:2024});basis.value='records'}
   if(step===3)applyResearch({year:2024})
   if(step===4)applyResearch({sport:'Weightlifting',year:2024})
   if(step===5){applyResearch({country:'CHN',year:2024,sport:'Diving'});observation.compareMode='country';observation.compareCountry='JPN';observation.bodyBasis='official';observation.bodyMetric='total';observation.bodyScale='pool'}
  }
  await nextTick();updateGuideHeight()
  if(currentStop.value)await followResearch(currentStop.value.id)
}
function startCompetitionGuide(){stopPlayback();guideMode.value='competition';void goGuide(0)}
function startGuide(){
  stopPlayback()
  guideMode.value='story'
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
function openProgramme(sport:string){
 applyResearch({sport})
 void jump('sport-programme')
}
function resetSelection(scope:'all'|'page'='all'){
 const selectedPage=page.value,selectedTopic=topic.value;stopPlayback();guideStep.value=-1
 if(scope==='all'){
  Object.assign(observation,{...defaults,page:selectedPage,topic:selectedTopic,anchor:getPage(selectedPage).anchor,explorations:[],lenses:{}})
  for(const chapter of chapters)researchOpen.value[chapter.id]=false
 }else{
  const fields:Record<PageId,(keyof Observation)[]>={home:['year'],landscape:['year','country','rankBasis','rankMetric','ledgerScope','ledgerBasis','ledgerMetric','bridgeMetric'],countries:['year','country','sport','basis','compareMode','compareCountry','compareYear','bodyBasis','bodyMetric','bodyScale','journeyMetric','journeyCountry'],women:['year','country'],sports:['year','sport'],lab:['year','country'],quality:['year','country','sport']}
  for(const field of fields[selectedPage])(observation as any)[field]=defaults[field]
  const ids:Record<PageId,string[]>={home:[],landscape:['ledger','award','growth','race','map','mapCountry'],countries:['journeys','athlete','deep','athletics','trajectory'],women:['audit','research'],sports:['overview','programme','sprint'],lab:['host','deep','research','overview'],quality:['evidence','venue','overview']}
  for(const id of ids[selectedPage])delete observation.lenses[id]
 }
 shareMessage.value=scope==='all'?'已重置全部筛选与专题选择。':'已重置本页筛选与专题选择。'
}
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
 const growth=observation.lenses.growth
 if(growth&&(!meta.years.includes(growth.start??2000)||!meta.years.includes(growth.end??2024)||Number(growth.start??2000)>=Number(growth.end??2024)))delete observation.lenses.growth
 if(year.value!==2024)basis.value='records'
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
 if(!data.value)return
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
  try{
    const r=await fetch('/api/atlas')
    if(!r.ok)throw new Error('数据接口返回 '+r.status)
    data.value=await r.json()
    normalizeObservation()
  }catch(e:any){error.value=e.message||'无法连接分析服务'}
  finally{loading.value=false}
  if(error.value||!data.value)return
  await nextTick()
  const savedPanels=(new URL(location.href).searchParams.get('panels')??'').split(',')
  for(const c of chapters)researchOpen.value[c.id]=savedPanels.includes(c.id)
  const legacyResearch=new URLSearchParams(location.search).get('view')==='research'
  await jump(legacyResearch&&!location.hash?'rank-bridge':observation.anchor,true)
  await nextTick();restoring=false;updateAddress(true)
  updateHeaderSurface()
  ensureOptional()
  void fetch('/api/team').then(async r=>{if(r.ok)teamInfo.value=await r.json()}).catch(()=>{})
}
onMounted(async()=>{
  window.addEventListener('scroll',updateHeaderSurface,{passive:true})
  window.addEventListener('keydown',closeMenuOnEscape);window.addEventListener('resize',closeMenuOnWideScreen)
  window.addEventListener('popstate',restoreAddress);window.addEventListener('hashchange',restoreAddress)
  await load()
})
onBeforeUnmount(()=>{window.removeEventListener('keydown',closeMenuOnEscape);window.removeEventListener('resize',closeMenuOnWideScreen);clearTimeout(historyTimer);window.removeEventListener('scroll',updateHeaderSurface);window.removeEventListener('popstate',restoreAddress);window.removeEventListener('hashchange',restoreAddress);detailRequest?.abort();for(const request of optionalRequests.values())request.abort();stopPlayback()})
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
const dilutionChart=computed(()=>{if(!d.value)return {};return {tooltip:{trigger:'axis',formatter:(p:any)=>{const r=p[0];const row=d.value.dilution[r.dataIndex];return `${row.year} 届<br/>${p[0].marker}获奖记录占比 ${pct(row.medalShare)}<br/>参赛/获奖记录比 ${row.rowsPerAward.toFixed(1)}`}},legend:{top:0,data:['获奖记录占比','参赛/获奖记录比'],itemWidth:12,itemHeight:8,textStyle:{fontSize:11}},grid:{...baseGrid,top:48,left:52,right:58},xAxis:{type:'category',boundaryGap:false,data:d.value.dilution.map((r:any)=>r.year),axisLabel:{interval:4,showMinLabel:true,showMaxLabel:true,fontSize:11},axisLine:{lineStyle:{color:'#c6c7c0'}}},yAxis:[{type:'value',name:'获奖记录占比',min:0,max:.4,axisLabel:{formatter:(v:number)=>(v*100).toFixed(0)+'%'},splitLine:{lineStyle:{color:'#e3e5dc'}}},{type:'value',name:'参赛/获奖比',min:0,max:10,splitLine:{show:false},axisLabel:{formatter:(v:number)=>v.toFixed(0)}}],series:[{name:'获奖记录占比',type:'line',data:d.value.dilution.map((r:any)=>r.medalShare),symbol:'circle',symbolSize:5,lineStyle:{width:2.5,color:colors[0]},itemStyle:{color:colors[0]},areaStyle:{color:colors[0],opacity:.06}},{name:'参赛/获奖记录比',type:'line',yAxisIndex:1,data:d.value.dilution.map((r:any)=>r.rowsPerAward),symbol:'none',lineStyle:{width:1.8,type:'dashed',color:colors[1]}}]}})
const heroChart=computed(()=>{if(!d.value)return {};return {grid:{top:15,right:10,left:5,bottom:27,containLabel:true},tooltip:{trigger:'axis',formatter:(p:any)=>`${p[0].axisValue} 届<br/>${num(p[0].value)} 条参赛记录`},xAxis:{type:'category',boundaryGap:false,data:d.value.timeline.map((r:any)=>r.year),axisLabel:{color:'#d0d9bf',interval:9,fontSize:10},axisLine:{show:false},axisTick:{show:false}},yAxis:{show:false,type:'value'},series:[{type:'line',data:d.value.timeline.map((r:any)=>r.records),smooth:false,showSymbol:false,lineStyle:{color:'#c5d6a3',width:2},areaStyle:{color:'#c5d6a3',opacity:.12}}]}})
const coverChart = computed(() => ({
  color: ['#7e9fd4', '#e87665'],
  tooltip: { trigger: 'axis' },
  legend: { top: 0, left: 2, data: ['男性参赛记录', '女性参赛记录'], itemWidth: 15, itemHeight: 7, textStyle: { fontSize: 11 } },
  grid: { left: 45, right: 20, top: 45, bottom: 32 },
  xAxis: {
    type: 'category',
    name: '夏奥届次',
    boundaryGap: false,
    data: d.value.timeline.map((r: any) => r.year),
    axisLabel: { interval: 4, fontSize: 11, showMinLabel: true, showMaxLabel: true },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: '#c6c7c0' } },
  },
  yAxis: {
    type: 'value',
    name: '参赛记录数（条）',
    splitLine: { lineStyle: { color: '#e5e5de' } },
    axisLabel: { formatter: (v: number) => v >= 1000 ? (v / 1000) + 'k' : String(v) },
  },
  series: [
    { name: '女性参赛记录', type: 'line', stack: 'records', areaStyle: { opacity: .9 }, lineStyle: { width: 1, color: '#e87665' }, itemStyle: { color: '#e87665' }, data: d.value.timeline.map((r: any) => r.femaleRecords), showSymbol: false },
    { name: '男性参赛记录', type: 'line', stack: 'records', areaStyle: { opacity: .8 }, lineStyle: { width: 1, color: '#7e9fd4' }, itemStyle: { color: '#7e9fd4' }, data: d.value.timeline.map((r: any) => r.records - r.femaleRecords), showSymbol: false },
  ],
}))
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
    <a class="skip-link" href="#atlas-main" @click.prevent="focusContent">跳到正文</a>
    <PageBackdrop :page="page"/>
    <header ref="siteHeader" class="site-header" :class="{'is-menu-open':menuOpen}">
      <a :href="pageHref('home')" class="brand" @click.prevent="jump('intro')"><span class="brand-mark">O.</span><span>奥运观察<small>OLYMPIC ATLAS</small></span></a>
      <nav class="desktop-nav" aria-label="页面导航"><a v-for="c in pages" :key="c.id" :href="pageHref(c.id)" :class="{active:page===c.id}" :aria-current="page===c.id?'page':undefined" @click.prevent="openPage(c.id)">{{c.label}}</a></nav>
      <div class="header-actions"><label class="edition-picker"><span>届次</span><select v-model.number="year" aria-label="选择奥运届次" @change="stopPlayback()"><option v-for="y in d.meta.years" :value="y">{{y}}</option></select></label><div class="reader-tools-slot"><ReaderTools :context="page+':'+topic" :message="shareMessage||basisMessage" @copy="copyObservation" @reset="resetSelection()" @reset-page="resetSelection('page')" @opened="menuOpen=false"/></div><button ref="mobileMenuButton" class="mobile-menu icon-button" @click="menuOpen=!menuOpen" aria-label="展开页面导航" :aria-expanded="menuOpen" aria-controls="mobile-page-navigation"><Menu v-if="!menuOpen" :size="20"/><X v-else :size="20"/></button></div>
    </header>
    <div v-if="menuOpen" class="mobile-nav-shade" aria-hidden="true" @click="closeMobileMenu()"></div>
    <nav v-if="menuOpen" id="mobile-page-navigation" class="mobile-nav" aria-label="移动页面导航"><a v-for="c in pages" :key="c.id" :href="pageHref(c.id)" :aria-current="page===c.id?'page':undefined" @click.prevent="openPage(c.id)"><span>{{c.label}}</span><small>{{c.question}}</small></a></nav>

    <div v-if="currentStop" ref="guideDock" class="reader-guide-dock">
      <nav class="reader-guide" aria-label="专题导读">
        <span class="reader-guide-step">{{guideStep+1}} / {{guide.length}}</span><span class="reader-guide-title" :title="currentStop.title">{{currentStop.title}}</span>
        <button v-if="guideStep>0" type="button" class="reader-guide-back" @click="goGuide(guideStep-1)">上一站</button>
        <button v-if="guideStep<guide.length-1" type="button" class="reader-guide-next" @click="goGuide(guideStep+1)">下一站 <ArrowRight :size="12"/></button>
        <button v-else type="button" class="reader-guide-next" @click="guideStep=-1">完成导读</button>
        <button type="button" class="reader-guide-exit" aria-label="退出导读" @click="guideStep=-1"><X :size="14"/></button>
      </nav>
      <div v-if="currentStop.note" class="reader-guide-context"><p>{{currentStop.note}}</p><details :key="guideStep"><summary>依据与口径</summary><p>{{currentStop.evidence}}</p></details></div>
    </div>
    <main id="atlas-main" tabindex="-1" :inert="menuOpen" :class="{'has-reader-guide':currentStop}" :data-page="page" :data-topic="topic" @change.capture="markObservationSection" @click.capture="markObservationSection">
      <aside v-if="needsDeep&&(optional.deep.busy||optional.deep.error)" class="optional-notice" :role="optional.deep.error?'alert':'status'">
        <span>{{optional.deep.busy?'正在读取扩展分析，基础图表可先阅读。':optional.deep.error}}</span><button v-if="optional.deep.error" class="text-button" @click="loadOptional('deep')">重新读取扩展分析</button>
      </aside>
      <aside v-if="needsStories&&(optional.stories.busy||optional.stories.error)" class="optional-notice" :role="optional.stories.error?'alert':'status'">
        <span>{{optional.stories.busy?'正在读取赛程与地点资料。':optional.stories.error}}</span><button v-if="optional.stories.error" class="text-button" @click="loadOptional('stories')">重新读取赛程资料</button>
      </aside>
<section v-if="page==='home'" id="intro" class="cover chapter">
<div class="cover-meta"><span>数据专题 / DATA JOURNAL</span><span>1896—2024 · 夏季奥运会</span><span>VOL. 01</span></div>
<EditorialOrnament variant="motion" class="cover-motion"/>
<div class="cover-heading"><div><p class="eyebrow">THE CHANGING GAMES</p><h1>百年奥运，<em>机会与版图。</em></h1></div><div class="cover-editorial"><span class="issue-script" aria-hidden="true">A century in motion</span><p>一场延续128年的比赛，胜负之外，还有怎样的变化？从项目结构、国家路径和女性参与，观察奥运机会的分配。</p><p class="cover-byline">30 届夏奥 · 232 条代表团轨迹 · 53 个项目色块</p></div></div>
<figure class="cover-story-art"><img src="/media/cover-sports.webp" alt="从古典运动场景延伸至现代田径、游泳、自行车等项目的彩色主题插画" width="1800" height="600" fetchpriority="high"/></figure>
<div class="story-entry-picks" aria-label="从三个核心发现切入">
  <MotionCard variant="story" tone="counts" eyebrow="01 / 名次与口径" title="荷兰的67条金牌记录，为何对应15枚金牌？" image="/media/navigation/story-counts.webp" @activate="startGuide">
    <template #title><span class="motion-card__phrase">荷兰的67条</span><wbr/><span class="motion-card__phrase">金牌记录，</span><wbr/><span class="motion-card__phrase">为何对应15枚金牌？</span></template>
  </MotionCard>
  <MotionCard variant="story" tone="supply" eyebrow="02 / 奖牌供给" title="329个小项，如何颁出1,044枚奖牌？" image="/media/navigation/story-supply.webp" @activate="jump('award-rules')">
    <template #title><span class="motion-card__phrase">329个小项，</span><wbr/><span class="motion-card__phrase">如何颁出</span><wbr/><span class="motion-card__phrase">1,044枚奖牌？</span></template>
  </MotionCard>
  <MotionCard variant="story" tone="first" eyebrow="03 / 首奖之后" title="夺得首枚奖牌后，突破如何延续？" image="/media/navigation/story-first.webp" @activate="applyResearch({country:'FIJ',year:2024});jump('country-journeys')">
    <template #title><span class="motion-card__phrase">夺得首枚奖牌后，</span><wbr/><span class="motion-card__phrase">突破如何延续？</span></template>
  </MotionCard>
</div>
<div class="story-case-links">
  <button @click="observation.lenses.host={selected:1996,measure:'share'};jump('host-lens')">美国主办年，奖牌一定更多吗？ <ArrowUpRight :size="14"/></button>
  <button @click="applyResearch({country:'FRA'});observation.lenses.growth={start:2020,end:2024};jump('medal-growth')">法国增牌，来自奖池还是份额？ <ArrowUpRight :size="14"/></button>
</div>
<section class="page-directory" aria-labelledby="directory-title">
  <div><p class="eyebrow">CHOOSE A LENS</p><h2 id="directory-title">你想先看哪一面？</h2></div>
  <nav class="page-cards" aria-label="主题页面">
    <MotionCard v-for="(item,i) in topicPages" :key="item.id" :href="pageHref(item.id)" :tone="item.id" :eyebrow="'0'+(i+1)" :title="item.label" :description="item.question" :image="'/media/'+item.art+'.webp'" @activate="openPage(item.id)"/>
  </nav>
</section>
<details class="data-details reading-guide">

          <summary>读图前，先看单位与范围</summary>

          <dl class="reading-units">

            <div><dt>「条」：参赛或获奖记录数</dt><dd>运动员每参加一个小项记作一条记录。一人兼项或多人出战团体赛，均会累加记录条数。</dd></div>

            <div><dt>「枚」：按获奖实体或队伍计数</dt><dd>团体项目获奖按队伍计一枚。对比榜单时需留意当前采用的统计口径。</dd></div>

            <div><dt>明确统计范围与分母</dt><dd>图前的「看什么」说明年份、坐标轴和分母。顶部筛选可联动；标注固定巴黎的专题统一采用2024年结果。</dd></div>

          </dl>

          <div class="story-links">

            <button class="outline-button" @click="jump('landscape')">浏览当届奖牌格局 <ArrowDown :size="14"/></button>

            <button class="outline-button" @click="startGuide">以荷兰为例体验导读 <ArrowRight :size="14"/></button>

          </div>

          <p class="small-note">顶部导航可切换主题；筛选状态随页面链接实时保存。</p>

        </details>
<div class="cover-visual"><Chart interaction="点击年份切换全局届次 · 点击图例筛选性别" :option="coverChart" label="参赛规模扩张与女性参与增长" :height="270" source="口径：参赛记录数，非独立运动员人数 · 排除1906届间运动会 · 点击时间点切换届次" @select="selectEdition"/><aside class="cover-observation"><span class="eyebrow">本期观察 / {{year}}</span><strong>{{num(current.records)}}</strong><span>条参赛记录</span><dl><div><dt>参赛代表团</dt><dd>{{current.nocs}}</dd></div><div><dt>女性记录占比</dt><dd>{{pct(current.femaleShare)}}</dd></div><div><dt>获奖代表团</dt><dd>{{current.winnerNocs}}</dd></div></dl><button class="text-button" @click="jump('landscape')">从图表开始<ArrowDown :size="15"/></button></aside></div>
<div class="cover-start cover-start--closing"><div><strong>同一届巴黎，荷兰从第3变为第6。</strong><p>67条金牌成员记录，对应15枚小项金牌。</p><small>按金牌数量排名，同值共享名次；不等同于官方金银铜逐级排名。</small></div><button class="primary-button" @click="startCompetitionGuide">开始5分钟导览 <ArrowRight :size="16"/></button></div>
</section>
<section v-if="page==='landscape'" id="landscape" class="chapter section-wrap">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">01</span><div><p class="eyebrow">01 / THE MEDAL LANDSCAPE</p><h2>{{currentPage.label}}<span>规模之外，看份额。</span></h2></div><p>赛程规模会影响奖牌总量。比较跨届表现时，还要看各代表团占当届总量的份额。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-medals.webp" alt="奖牌与领奖台主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<ChapterOverview mode="medals" :year="year" @year="applyResearch({year:$event})">
 <Chart v-if="overviewRankReady" :option="rankOption(overviewRankings,'value',d,true)" :label="year+' 年奖牌总数前八'"
   :height="280" compact :source="year===2024?'法国体育主管部门 · 巴黎小项奖牌 / 枚':'olympicAthletes 历史奖牌表 / 枚'"
   reading="代表团按金银铜牌总数排序。"/>
 <div v-else class="chart-figure chapter-overview-status">
  <p v-if="rankFailure" role="alert">{{year}} 年奖牌榜暂未读取。</p>
  <p v-else role="status">正在读取 {{year}} 年奖牌榜…</p>
  <button v-if="rankFailure" class="outline-button" @click="rankRetry++">重新读取奖牌榜</button>
 </div>
</ChapterOverview>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='overview'">
<div class="section-controls">
  <div class="control-group"><label for="rank-basis">当届榜单口径</label><select id="rank-basis" v-model="rankBasis"><option value="records">运动员获奖记录 / 条</option><option value="official">奖牌结果表 / 枚</option></select></div>
  <div class="segmented" role="group" aria-label="排名指标"><button :class="{selected:rankMetric==='total'}" @click="rankMetric='total'">全部获奖</button><button :class="{selected:rankMetric==='gold'}" @click="rankMetric='gold'">金牌</button></div>
  <span class="control-note">{{year}} 届 · {{rankUsesMedals?'单位：枚':'单位：条，团体成员分别计数'}}</span>
</div>
<div class="chart-grid">
  <Chart v-if="rankReady" reading="展示当届前十二名代表团。奖牌结果表按枚计，运动员获奖记录按条计。" :option="rankOption(rankings,'value',d,rankUsesMedals)" :label="year+' 年代表团前十二位'" :height="390" :source="rankSource"/>
  <div v-else class="chart-figure">
    <p v-if="rankFailure" role="alert" class="api-error">{{year}} 年奖牌榜暂未读取。</p>
    <button v-if="rankFailure" class="outline-button" @click="rankRetry++">重新读取奖牌榜</button>
    <p v-else role="status" class="small-note">正在读取 {{year}} 年奖牌榜…</p>
  </div>
  <Chart reading="按历届全部获奖记录计算：每届前五名代表团的记录数之和除以该届全球记录总量。此图固定使用记录口径。" :option="landscapeLine" label="前五代表团占当届获奖记录的份额" :height="390"/>
</div>
<div class="reading-note"><span>核心观察</span><p>绝对总量与相对份额回答不同的问题。赛场规模扩大时，获奖记录增加未必带来份额提升；跨届比较还需考虑项目结构、缺席与历史代表团变迁。</p></div>
<div class="evidence-boundary"><p><b>课程CSV直接观察 · 固定巴黎2024：</b>法国有 {{parisEvidence[0]?.records}} 条获奖成员记录，中国有 {{parisEvidence[1]?.records}} 条，法国在这一单位下更多。</p><p><b>外部结果核验：</b>小项奖牌为中国 {{parisEvidence[1]?.medals}} 枚、法国 {{parisEvidence[0]?.medals}} 枚。团体成员与获奖队伍分别计数，两种排名回答不同的问题。</p><button class="text-button" @click="openRecords({year:2024,noc:'FRA',medal:'awarded',label:'法国2024获奖成员记录'})">查看法国获奖记录，复核课程数据 <ArrowUpRight :size="14"/></button></div>
<ResearchContent chapter="landscape" :slices="['medal-ledger']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
<details v-show="rankReady" class="data-details edition-records"><summary>查看 {{year}} 年统计表 <span>{{rankings.length}} 个代表团</span></summary><AtlasTable :title="year+'年代表团明细'" kicker="EDITION / DELEGATIONS" :meta="(rankUsesMedals?'奖牌 / 枚':'成员获奖 / 条')+' · '+rankings.length+'队'" :min-width="700" note="点击代表团进入国家画像；条长为排序数量，合计时按金银铜分色。" art><table role="table" class="table-fixed"><thead><tr><th class="table-ordinal">展示序号</th><th>代表团</th><th data-numeric data-medal="gold">金{{rankUsesMedals?'牌':'牌记录'}}</th><th data-numeric data-medal="silver">银{{rankUsesMedals?'牌':'牌记录'}}</th><th data-numeric data-medal="bronze">铜{{rankUsesMedals?'牌':'牌记录'}}</th><th data-numeric>{{rankUsesMedals?'总奖牌 / 枚':'总获奖记录 / 条'}}</th></tr></thead><tbody><tr v-for="(r,i) in rankings" :key="r.noc" :data-noc="r.noc" :class="{'table-current':country===r.noc}"><td class="table-muted">{{Number(i)+1}}</td><td><button class="table-country" @click="chooseCountry(r.noc);jump('countries')">{{cname(r.noc)}} <small>{{r.noc}}</small></button><span class="table-composition" aria-hidden="true"><span :style="{width:100*r.value/(rankings[0]?.value||1)+'%'}"><i :style="{width:(rankMetric==='gold'?100:100*r.gold/(r.value||1))+'%'}"></i><i v-if="rankMetric!=='gold'" :style="{width:100*r.silver/(r.value||1)+'%'}"></i><i v-if="rankMetric!=='gold'" :style="{width:100*r.bronze/(r.value||1)+'%'}"></i></span></span></td><td data-numeric data-medal="gold">{{num(r.gold)}}</td><td data-numeric data-medal="silver">{{num(r.silver)}}</td><td data-numeric data-medal="bronze">{{num(r.bronze)}}</td><td data-numeric class="table-key">{{num(rankUsesMedals?r.total:r.medalRecords)}}</td></tr></tbody></table></AtlasTable><p class="chart-source">按所选数量降序排列，同值按代表团代码排序；展示顺序不等同于官方金银铜字典序榜位。</p></details>
</template>
<template v-if="topic==='compare'">
<ResearchContent chapter="landscape" :slices="['rank-bridge']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
<template v-if="topic==='supply'">
<ResearchContent chapter="landscape" :slices="['award-supply']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
<template v-if="topic==='history'">
<MedalRace :d="d"/>
<ExplorationPanel name="landscape" label="参赛覆盖度与奖牌分布对照">

        <ResearchCharts :data="d" section="landscape" :year="year" :country="country" :sport="selectedSport" :official="rankOfficial" @pick="applyResearch"/>

        <DeepDiveCharts v-if="deepData" :data="d" :deep="deepData" section="landscape" :country="country" @pick="applyResearch"/>

        </ExplorationPanel>
</template>
<template v-if="topic==='map'">
<ResearchContent chapter="landscape" :slices="['medal-map']" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('landscape')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
</div></section>
<section v-if="page==='countries'" id="countries" class="chapter section-wrap alt-section">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">02</span><div><p class="eyebrow">02 / NATIONAL FINGERPRINTS</p><h2>{{currentPage.label}}<span>不同代表团，不同的获奖路径。</span></h2></div><p>将获奖表现拆回具体项目：广度表示覆盖多少项目组，均衡度描述获奖分布是否依赖少数项目。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-countries.webp" alt="不同运动项目主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<CountryTrajectories overview :data="d" :country="country" @pick="applyResearch"/>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='body'">
<CountryBodyAtlas ref="bodyAtlas" :research="true" :playing="playing==='body'" :data="d" :year="year" :country="country" :sport="selectedSport" @pick="applyResearch" @jump="followResearch" @play="playEditions('body')" @stop="stopPlayback('body')"/>
</template>
<template v-if="topic==='journey'">
<CountryJourneys ref="journeyAtlas" :research="true" :country="country" :year="year" :names="d.meta.names" :athlete="stories?.athlete" @pick="applyResearch" @inspect="inspectJourney"/>
<ExplorationPanel name="journey-waiting" label="等待下一枚奖牌的代表团"><WatchmenBoard :d="d" @pick="applyResearch($event);jump('country-journeys')"/></ExplorationPanel>
</template>
<template v-if="topic==='structure'">
<CountryTrajectories :data="d" :country="country" @pick="applyResearch"/>
<div class="country-pills" role="group" aria-label="选择代表团"><button v-for="noc in visibleCountries" :key="noc" :class="{selected:country===noc}" @click="chooseCountry(noc)">{{cname(noc)}}<small>{{noc}}</small></button><select v-model="country" aria-label="选择其他代表团"><option v-for="(name,noc) in d.meta.names" :value="noc">{{name}} · {{noc}}</option></select></div>
<div class="profile-header"><div class="country-title"><span class="country-code">{{country}}</span><h3>{{cname(country)}}<small>{{year}} 届项目构成</small></h3></div><div class="control-group"><label for="profile-basis">图表口径</label><select id="profile-basis" v-model="basis"><option value="records">运动员获奖记录</option><option value="official" :disabled="year!==2024">独立政府结果表 · 2024</option></select></div><div class="profile-numbers"><div><strong>{{isOfficial?num(countryOfficial?.total??0):num(profile?.medalRecords??0)}}</strong><span>{{isOfficial?'奖牌 / 枚':'获奖记录 / 条'}}</span></div><div><strong>{{structure?.breadth??'—'}}</strong><span>获奖项目组</span></div><div><strong>{{structure?.effective?.toFixed(2)??'—'}}</strong><span>有效项目数</span></div></div></div>
<p v-if="!profile" class="empty-state">该代表团本届未见参赛记录；资料未见与参赛但未获奖分别处理。</p>
<div v-else-if="!composition.length" class="empty-state">所选口径下该代表团无获奖记录，无法计算项目集中度。</div>
<div v-else class="chart-grid"><Chart reading="条长表示各项目的获奖数量，末端百分比为该项目占本队总获奖数的份额；奖牌枚数或记录条数见横轴。" :option="fingerprint" :label="cname(country)+'的主要获奖来源'" :height="345" :source="isOfficial?'法国体育主管部门 · 研究项目归组 · 枚':'赛题 CSV · 研究项目归组 · 获奖记录条数'"/><Chart reading="每点代表一支当届代表团。横轴越靠右获奖项目越广，纵轴越靠上各项目间的分布越均衡。" interaction="点击散点选择代表团 · 拖动底部滑块放大密集区" :option="scatter" label="广度与均衡度：当届代表团夺牌结构分布" :height="345" :source="(isOfficial?'2024 独立结果表':'所选届次 CSV 获奖记录')+' · 点击散点可选择国家'" @select="selectPoint"/></div>
<div class="insight-feature"><span class="insight-tag">发现 01</span><div><h3>覆盖项目更广，未必分布更均衡。</h3><p>2024年巴黎，按政府结果表与统一研究分组，美国在<b>29</b>个项目组获奖，中国在<b>21</b>个项目组获奖；有效项目数分别为<b>7.20</b>与<b>12.05</b>。美国覆盖面更广，中国奖牌在项目间的分布更均衡；两种指标描述不同的结构特征。</p><p class="small-note">改按较细分组测算，美、中有效项目数分别约为7.30与13.17，结构特征保持一致。该指标描述结构，不评价整体实力。</p></div></div>
<details class="method-details structure-sensitivity"><summary>“有效项目数”计算方法与口径敏感性检验</summary><p>各项目获奖份额为p，有效项目数＝1 / Σp²。若平均分布于10个项目，有效项目数即为10。团体成员计数与分组粒度会影响结果，下表同时列出政府奖牌口径与较细分组的交叉检验。</p><AtlasTable v-if="sensitivity" :title="cname(country)+' · 有效项目数'" kicker="STRUCTURE / CROSS-CHECK" meta="固定巴黎2024" :min-width="340" layout="stack" compact><table role="table"><thead><tr><th>统计口径</th><th data-numeric>研究项目组</th><th data-numeric>较细分组</th></tr></thead><tbody><tr><td data-label="统计口径" class="table-key">获奖记录口径</td><td data-label="研究项目组" data-numeric>{{sensitivity.recordsGrouped.effective?.toFixed(2)}}</td><td data-label="较细分组" data-numeric>{{sensitivity.recordsFine.effective?.toFixed(2)}}</td></tr><tr><td data-label="统计口径" class="table-key">独立结果表口径</td><td data-label="研究项目组" data-numeric>{{sensitivity.officialGrouped.effective?.toFixed(2)}}</td><td data-label="较细分组" data-numeric>{{sensitivity.officialFine.effective?.toFixed(2)}}</td></tr></tbody></table></AtlasTable><p class="small-note">早期Sport字段粒度不一，较细分组仅用于同届敏感性检验；小样本代表团的集中度不作实力比较。</p></details>
<ExplorationPanel name="countries" label="国家曲线、排名与夺牌结构的扩展对照">

        <Chart reading="八幅小图共用纵轴，显示各队获奖记录占当届全球获奖记录总量的比例；未见参赛记录的届次留空。" :min-width="760" :option="smallMultiples" label="八支代表团的百年轨迹 · 获奖记录份额" :height="360" source="共用纵轴范围 · 未见参赛记录时留空 · 历史NOC独立统计 · 获奖记录口径"/>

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
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">03</span><div><p class="eyebrow">03 / HER GAMES</p><h2>{{currentPage.label}}<span>总体接近半数，内部结构各异。</span></h2></div><p>全球女性参赛记录占比已逼近 50%，但各代表团与各项目间的演进并不均衡。辨析统计分母，是读懂性别结构的前提。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-women.webp" alt="女性运动员主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<ChapterOverview mode="women" :year="year" @year="applyResearch({year:$event})"/>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='opportunities'">
<ResearchContent chapter="women" :context="researchContext" v-model:metric="bridgeMetric" :playing="playing==='ledger'" @ready="finishResearchJump('women')" @pick="applyResearch" @records="openRecords" @jump="followResearch" @play="playEditions('ledger')" @guide="startGuide" @pool="comparePools"/>
</template>
<template v-if="topic==='structure'">
<div class="chart-grid"><Chart reading="横轴为届次，纵轴为女性参赛记录占当届全部参赛记录的比例。" :option="femaleLine" label="女性参赛记录占比 · 百年演进" :height="330" source="女性参赛记录 / 全部参赛记录 · 兼项及团体成员分别计数 · 非独立人数占比"/><Chart reading="哑铃图对比各代表团的女性参赛记录占比（蓝点）与女性获奖记录占比（橙点）。" :option="femaleCompare" :label="year+' 年女性参赛与获奖记录占比'" :height="330" source="参赛占比分母为本队全部参赛记录，获奖占比分母为本队全部获奖记录"/></div>
<div class="event-snapshots"><div><span class="eyebrow">女性标签小项的文本记录</span><p>原始 Event 字段明确包含 Women's 标签的小项数量</p></div><div v-for="r in d.womenEventSnapshots" :key="r.year"><small>{{r.year}}</small><strong>{{r.count}}</strong><span>种</span></div></div>
<p class="chart-source">代表性届次的原始Event文本统计，非官方完整赛程。2020与2024年标签泛化，未接入此序列；不按成员Sex反推混合或开放项目。</p>
<div class="insight-feature coral"><span class="insight-tag">发现 02</span><div><h3>巴西女性获奖记录占比，为何从 14.0% 跃升至 80.6%？</h3><p>2016年，巴西女性获奖记录为<b>7 / 50</b>（14.0%）；2024年为<b>54 / 67</b>（80.6%）。团体成员分别计数，可能影响这一占比；不能直接将变化解释为独立女运动员获奖概率或全面性别改善，也不能仅凭两个端点判定原因。</p><p class="small-note">2024年，巴西女足与女排共贡献35条获奖记录，占其女性获奖记录的 64.8%。若切换为政府奖牌枚数口径，巴西20枚奖牌中女子小项占12枚（60.0%），混合项目占1枚。成员记录与小项奖牌从不同切面呈现了性别构成。</p></div></div>
<ExplorationPanel name="women" label="女性参与的结构分布与变动分解">

        <ResearchCharts :data="d" section="women" :year="year" :country="country" :sport="selectedSport" :official="false" @pick="applyResearch"/>

        <div class="analysis-split"><div><p class="eyebrow">恒等式分解 · {{cname(country)}}</p><h3>占比变化，来自项目之间<br/>还是项目内部？</h3><p>在2016与2024均有记录的共同项目组内，将女性参赛记录占比的净变化拆为「项目份额变化项」与「项目内女性比例变化项」之和。</p><p v-if="decomposition" class="small-note">共同项目覆盖率：2016年{{pct(decomposition.coverage2016)}}，2024年{{pct(decomposition.coverage2024)}}。仅一届有记录的项目组不纳入；这是恒等式分解，不是因果估计。</p><p v-else class="small-note">当前代表团无两届共同项目分解数据，请切换至核心代表团查看。</p></div><Chart v-if="decomposition" reading="固定比较2016与2024共同项目。前两项分别为项目份额变化与项目内女性比例变化的分解项，相加等于共同项目范围内的净变化（单位：百分点）。" :option="decompositionChart" label="2016→2024 女性参赛记录占比变化分解" :height="235" source="基于两届共同项目组重新归一分母 · 单位：百分点"/></div>

        </ExplorationPanel>
</template>
<template v-if="topic==='age'">
<AgeLens :d="d"/>
</template>
</div></section>
<section v-if="page==='sports'" id="sports" class="chapter section-wrap river-section">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">04</span><div><p class="eyebrow">04 / A RIVER OF SPORTS</p><h2>{{currentPage.label}}<span>赛场的边界，在百年间不断重塑。</span></h2></div><p>从早期的拔河、艺术竞赛，到当代的滑板、攀岩与霹雳舞。河流带宽呈现各项目的参赛记录结构，项目的加入与退出另作赛程核验。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-sports.webp" alt="历史与新增运动项目主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<ChapterOverview mode="sports" :year="year" @year="applyResearch({year:$event})" @programme="openProgramme"/>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='river'">
<div class="section-controls"><div class="segmented" role="group" aria-label="河流图指标"><button :class="{selected:riverMode==='share'}" @click="riverMode='share'">当届记录占比</button><button :class="{selected:riverMode==='count'}" @click="riverMode='count'">参赛记录数</button></div><label class="control-group">选择项目<select v-model="selectedSport"><option v-for="(name,sport) in d.meta.sports" :value="sport">{{name}}</option></select></label></div>
<Chart reading="横轴为届次，色带宽度代表各研究项目组的当届参赛记录占比或绝对条数。" interaction="点击色带或下拉菜单选择项目 · 点击图例显隐系列" :option="river" :label="'百年项目结构演进 · '+(riverMode==='share'?'带宽为当届参赛记录占比':'带宽为参赛记录条数')" :height="420" source="前十类研究项目组、两个案例及所选项目 · 点击举重或板球查看小项变迁 · 实际届次间连线不生成观测" @select="selectRiver"/>
<div class="era-notes"><div><span>1900—1920</span><strong>拔河曾为正式项目</strong><p>拔河在1900至1920年的五届夏奥留下赛果，之后退出奥运赛程。历史项目不应仅因今天未设项而视为脏数据。</p></div><div><span>1912—1948</span><strong>缪斯走上领奖台</strong><p>建筑、文学、音乐、绘画与雕塑曾颁发奥运奖牌。同一艺术家可提交多件作品，相似记录需逐条核验。</p></div><div><span>2020</span><strong>分项拆细与跨期归一</strong><p>近两届体操、自行车、皮划艇等来源名称拆细，分析时按统一映射归组；改名不等于新项目加入。</p></div><div><span>2024</span><strong>新兴运动的不同首秀</strong><p>滑板、冲浪、运动攀岩继东京首秀后再度入围巴黎，霹雳舞则在巴黎完成奥运首秀。</p></div></div>
<ExplorationPanel name="sports" label="项目参赛规模、获奖分布与存续矩阵"><div class="chart-grid"><Chart reading="每柱对应一届，柱高为所选项目组的参赛记录条数；资料中无记录的届次记为0，不据此判断正式设项。" :option="sportTimeline" :label="sname(selectedSport)+' · 历届参赛记录规模'" :height="290" source="赛题CSV各届项目组参赛记录 / 条 · 无记录不直接证明官方退出"/><Chart reading="固定巴黎 2024。对比四个新兴项目的参赛代表团数量（蓝柱）与获奖代表团数量（橙柱）。" :min-width="440" :option="opportunityChart" label="2024 四大新兴项目：参赛覆盖度与领奖台分布" :height="290" source="参赛数据取自赛题 CSV，获奖代表团依据法国政府结果表核定"/></div><div class="reading-note"><span>发现 03</span><p>2024年巴黎，滑板有<b>23</b>支代表团参赛，<b>5</b>支获奖；运动攀岩对应为<b>22</b>支与<b>8</b>支。参赛覆盖与获奖覆盖描述不同问题，不能由加入新项目直接推断奖牌更分散。</p></div>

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
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">05</span><div><p class="eyebrow">05 / CHANGE THE UNIT</p><h2>专题研究<span>转换分母，重看赛场格局。</span></h2></div><p>一枚团体奖牌可衍生出数十条队员记录；一个国家的奖牌总量亦可放入人口与经济规模中重估。转换统计分母，往往能揭示被总量掩盖的结构特征。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-lab.webp" alt="奖牌与观察方法主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='counting'">
<div class="lab-banner"><div><span>2024 PARIS</span><h3>同为<em>40</em>枚金牌，<br/>成员记录却是<em>131</em>条与<em>71</em>条。</h3></div><p>巴黎2024，中美均获40枚金牌；赛题CSV中，美国有131条成员金牌记录，中国有71条。前者数获奖实体或队伍，后者数表中的成员获奖记录，不能互换为独立运动员人数。</p></div>
<div class="section-controls"><div class="segmented" role="group" aria-label="口径实验奖牌类型"><button :class="{selected:experimentMetric==='gold'}" @click="experimentMetric='gold'">金牌</button><button :class="{selected:experimentMetric==='total'}" @click="experimentMetric='total'">全部奖牌</button></div><span class="control-note">固定 2024 届 · 并列对照两种统计单位</span></div>
<div class="chart-grid"><Chart reading="固定巴黎2024。每队两柱分别表示政府奖牌枚数与CSV成员获奖记录条数，上方可切换金牌或全部奖牌。" :option="experimentChart" label="同一代表团在两种统计口径下的数量对照" :height="330" source="法国体育主管部门结果表（枚） vs 赛题 CSV 明细表（条）"/><div class="lab-explainer"><h3>为何不能靠简单去重还原官方奖牌榜？</h3><div class="count-equation"><span><strong>131</strong>条金牌记录</span><ChevronRight :size="20"/><span><strong>39</strong>个机械去重组</span><span class="not-equal">≠</span><span><strong>40</strong>枚官方金牌</span></div><p>2024年美国金牌记录按「年份＋NOC＋Sport＋Event＋Medal」机械去重，只得到39组。小项名称泛化、并列获奖与源数据缺口都可能影响结果。</p><p class="small-note">政府结果表中，美国与德国均有铁人三项获奖结果，赛题CSV却缺少相应获奖记录。需要对照独立结果表解释差异，不能将所有不一致归为团体人数。</p></div></div>
<ExplorationPanel name="lab-counts" label="历届参赛记录与获奖记录比例演进"><section id="dilution-lens" class="atlas-module" aria-labelledby="dilution-title">

          <div class="atlas-module-heading">

            <div><p class="eyebrow">INSIGHT / 获奖记录占比</p><h3 id="dilution-title">获奖记录占比，较1896年下降逾半。</h3></div>

            <p>1896年，获奖记录占参赛记录的37.6%；1952年为10.8%，2024年巴黎为15.3%。近年获奖记录占比有所回升。这里统计运动员×小项记录，团体成员分别计数；变化的原因仍需按项目和计数规则进一步分解。</p>

          </div>

          <div class="analysis-split">

            <div>

              <p class="eyebrow">读图指南</p>

              <p>蓝线为获奖记录占全部参赛记录的比例（左轴），橙色虚线为参赛记录总数÷获奖记录总数（右轴）。两者互为倒数，是同一组数据的两种读法。</p>

              <p class="small-note">口径：运动员×小项记录，团体成员分别计数，排除1906。记录占比不等于独立运动员的获奖概率，也不衡量竞技水平。</p>

            </div>

            <Chart reading="蓝线为获奖记录占参赛记录的比例（左轴）；橙色虚线为参赛记录总数÷获奖记录总数（右轴）。两者互为倒数，不是两项独立证据。" interaction="触碰查看各届两个读数" :option="dilutionChart" label="获奖记录占比与其倒数 · 1896–2024" :height="330" source="赛题 CSV · 排除1906 · 成员记录口径"/>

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
<details class="data-details economy-records"><summary>查看人口与经济背景数据 <span>{{d.economy.length}} 个匹配样本</span></summary><AtlasTable title="将奖牌放回规模背景" kicker="CONTEXT / WORLD BANK" :meta="'2024 · '+d.economy.length+'个匹配样本'" :min-width="860" note="人口与奖牌同届匹配；GDP按2015年不变价美元计。" art><table role="table" class="table-fixed"><thead><tr><th>代表团</th><th data-numeric>人口 / 人</th><th data-numeric>GDP / 十亿美元</th><th data-numeric>人均GDP / 美元</th><th data-numeric>奖牌 / 枚</th><th data-numeric>每百万人奖牌</th></tr></thead><tbody><tr v-for="r in [...d.economy].sort((a,b)=>b.medals-a.medals)" :key="r.noc" :data-noc="r.noc" :class="{'table-current':country===r.noc}"><td class="table-key">{{cname(r.noc)}}</td><td data-numeric>{{num(r.population)}}</td><td data-numeric>{{(r.gdp/1e9).toFixed(1)}}</td><td data-numeric>{{num(Math.round(r.gdpPerCapita))}}</td><td data-numeric class="table-key">{{r.medals}}</td><td data-numeric>{{r.perMillion.toFixed(2)}}</td></tr></tbody></table></AtlasTable><p class="chart-source">GDP 与人均 GDP 均为 2015 年不变价美元；只在匹配成功的同届样本内比较。</p></details>
</template>
<template v-if="topic==='history'">
<GeopoliticsLens :d="d"/>
</template>
<template v-if="topic==='forecast'">
<ForecastLens v-if="deepData" :deep="deepData" :d="d"/>
</template>
</div></section>
<section v-if="page==='quality'" id="quality" class="chapter section-wrap">
<div class="section-heading"><span class="chapter-numeral" aria-hidden="true">06</span><div><p class="eyebrow">06 / TRUST THE PROCESS</p><h2>数据与方法<span>0 个空值，也可能算错。</span></h2></div><p>对记录负责，才能对结论负责。每项检查都保留统计方式、处理决定和可追溯样例。</p><div class="chapter-art-frame"><EditorialOrnament variant="orbit"/><img class="chapter-art" src="/media/chapter-quality.webp" alt="数据体检主题插画" loading="lazy"/></div><EditorialOrnament class="section-flow"/></div>
<TopicNav :page="currentPage" :topic="topic" :href="topicHref" @pick="openTopic"/><div class="topic-content" :key="topic">
<template v-if="topic==='audit'">
<div class="quality-layout"><label class="quality-mobile-picker">选择检查项<select v-model="qualityOpen" aria-label="选择数据体检项目"><option v-for="q in d.quality" :key="q.id" :value="q.id">{{q.title}} · {{num(q.value)}}{{q.unit}}</option></select><span>{{d.quality.length}}项检查 · 切换后在下方查看处理决定和样例</span></label><div class="quality-list" role="group" aria-label="数据体检项目"><button v-for="q in d.quality" :key="q.id" :class="{selected:qualityOpen===q.id}" :aria-pressed="qualityOpen===q.id" @click="qualityOpen=q.id"><span>{{q.title}}</span><strong>{{num(q.value)}}<small>{{q.unit}}</small></strong><ChevronRight :size="15"/></button></div><div v-if="qdetail" class="quality-detail" aria-live="polite"><p class="eyebrow">检查结果</p><h3>{{qdetail.title}}</h3><p>{{qdetail.decision}}</p><details class="method-details"><summary>查看检查规则</summary><code>{{qdetail.code}}</code></details><AtlasTable v-if="qdetail.examples.length" :title="qdetail.title+' · 原始样例'" kicker="AUDIT / EVIDENCE" :meta="qdetail.examples.length+'条展示样例'" :min-width="520" layout="stack" compact note="保留原始姓名、项目与行号，便于回到CSV核验。"><table role="table"><thead><tr><th>原始行号</th><th>届次 / NOC</th><th>姓名</th><th>原始项目</th></tr></thead><tbody><tr v-for="r in qdetail.examples" :key="r.record_id"><td data-label="原始行号" class="table-key table-code">{{r.record_id}}</td><td data-label="届次 / NOC" class="table-code">{{r.Year}} / {{r.NOC}}</td><td data-label="姓名" class="table-text">{{r.Name}}</td><td data-label="原始项目与小项" class="table-text table-span">{{r.Sport}}<small class="event-text">{{r.Event}} · {{r.Medal}}</small></td></tr></tbody></table></AtlasTable><p v-else class="small-note">完整检查与规则可通过下方分析文件下载复核。</p></div></div>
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
<div v-if="sourceOpen" class="source-list"><article v-for="s in d.sources" :key="s.id"><a :href="s.url" target="_blank" rel="noreferrer">{{s.publisher}}<ExternalLink :size="13"/></a><p>{{s.license}} · 获取：{{s.retrieved}}</p><details class="source-fingerprint"><summary>查看文件校验值</summary><code>SHA-256 {{s.sha256}}</code></details></article></div>
<details class="method-details"><summary>复现与性能记录</summary><article><ArrowUpRight :size="22"/><h3>优化有实测</h3><p>明细 {{num(d.performance.runs.scan.rows)}} 行预聚合为 {{num(d.performance.runs.aggregate.rows)}} 行；查询中位数 {{d.performance.runs.scan.medianMs}} → {{d.performance.runs.aggregate.medianMs}} ms，结果一致。</p><small>同机同连接各30次；首次不保证系统冷缓存。</small></article></details>
</template>
</div></section>
<nav v-if="page!=='home'" class="page-pagination" aria-label="继续阅读其他页面"><a v-if="previousPage" :href="pageHref(previousPage.id)" @click.prevent="openPage(previousPage.id)"><small>上一页</small>{{previousPage.label}}</a><a v-if="nextPage" :href="pageHref(nextPage.id)" @click.prevent="openPage(nextPage.id)"><small>下一页</small>{{nextPage.label}} <ArrowRight :size="15"/></a></nav>
</main>

    <button v-show="showReturn&&!menuOpen&&!detailOpen" class="reading-return" @click="returnToTop" aria-label="回到页首"><ArrowUp :size="16"/><span>回到页首</span></button>
    <footer class="site-footer" :inert="menuOpen"><div><a class="brand" :href="pageHref('home')" @click.prevent="openPage('home')"><span class="brand-mark">O.</span><span>百年奥运<small>机会与版图 · 1896—2024</small></span></a><p>从定义出发，让每一个发现有据可循。</p></div><div><strong>关于作品</strong><p>以数据重读夏季奥运的机会与版图</p><div v-if="teamInfo.members.length" class="team-members"><p v-for="m in teamInfo.members" :key="m.studentId">{{m.name}} · {{m.studentId}} · {{m.contribution}}%<br>{{m.role}}</p></div><button @click="jump('quality')">数据与方法<ArrowUpRight :size="13"/></button><a :href="pageHref('lab')" @click.prevent="openPage('lab')">专题研究 <ArrowUpRight :size="13"/></a></div><div><strong>继续阅读</strong><a :href="pageHref('countries')" @click.prevent="openPage('countries')">在人体上读国家画像</a><a :href="pageHref('quality','sources')" @click.prevent="openPage('quality','sources')">数据来源与下载</a><p>设计与开源署名见项目README</p></div></footer>

    <div v-if="detailOpen" class="modal-backdrop" @click.self="detailOpen=false">
      <section class="detail-modal" role="dialog" aria-modal="true" aria-labelledby="details-heading" @keydown.esc="detailOpen=false">
        <div class="modal-heading"><h2 id="details-heading">原始记录查询</h2><button ref="detailClose" class="icon-button" @click="detailOpen=false" aria-label="关闭记录查询"><X :size="22"/></button></div>
        <p class="small-note">{{detailYear}} 年 <span v-if="detailScope">· {{detailScope.label}}</span><span v-if="detailScope?.recordCity"> · 原字段 City = {{detailScope.recordCity}}</span> · record_id 对应原 CSV 数据行序号（不含表头）。</p>
        <label class="control-group">问题筛选<select v-model="detailIssue" @change="showDetails()"><option value="">全部记录</option><option value="generic">泛化小项</option><option value="compound">拼接项目</option><option value="duplicate">疑似重复</option></select></label>
        <p v-if="detailError" role="alert">{{detailError}}</p>
        <p v-else-if="detailBusy" role="status">正在查询…</p>
        <template v-else>
          <AtlasTable title="逐行回到原始记录" kicker="SOURCE / ROW INDEX" :meta="detailRows.length+'条当前展示记录'" :min-width="900" note="行号对应原CSV行序；保留原始字段，不改写证据。"><table role="table"><thead><tr><th>行号{{showRawId?' / 原始ID':''}}</th><th>姓名 / 性别</th><th>NOC</th><th>原始项目 / 规范组</th><th>小项</th><th>奖牌</th></tr></thead><tbody><tr v-for="r in detailRows" :key="r.record_id"><td class="table-key table-code">{{r.record_id}}<small v-if="showRawId" class="event-text">{{r.player_id}}</small></td><td class="table-text">{{r.Name}} / {{r.Sex}}</td><td class="table-code">{{r.NOC}}</td><td class="table-text">{{r.Sport}}<small class="event-text">{{sname(r.sport_group)}}</small></td><td class="table-text table-text--wide">{{r.Event}}</td><td><span class="table-medal" :data-medal="({Gold:'gold',Silver:'silver',Bronze:'bronze'} as Record<string,string>)[r.Medal]">{{r.Medal}}</span></td></tr></tbody></table><p v-if="!detailRows.length" class="empty-state">该届次没有符合筛选条件的记录。</p></AtlasTable>
          <div class="pagination"><span>共 {{num(detailTotal)}} 条 · {{detailTotal?detailOffset+1:0}}—{{Math.min(detailOffset+15,detailTotal)}}</span><button class="outline-button" :disabled="detailOffset===0" @click="detailOffset-=15;showDetails(false)">上一页</button><button class="outline-button" :disabled="detailOffset+15>=detailTotal" @click="detailOffset+=15;showDetails(false)">下一页</button></div>
        </template>
      </section>
    </div>
  </template>
</template>
