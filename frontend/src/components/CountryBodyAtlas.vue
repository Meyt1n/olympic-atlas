<script setup lang="ts">
import {ref,toRefs,computed,watch,onMounted,onBeforeUnmount,nextTick,defineAsyncComponent} from 'vue'
import {useObservation} from '../observation'
import ExplorationPanel from './ExplorationPanel.vue'
import {Download,ArrowUpRight,Info,ArrowLeftRight,Play,Pause,Maximize2,X} from 'lucide-vue-next'
import Chart from './Chart.vue'
import AtlasTable from './AtlasTable.vue'
import BodySilhouette from './BodySilhouette.vue'
import AthleticsDetails from './AthleticsDetails.vue'
import {bodyColor,bodyValue,bodyStatus,bodyMetricNames,bodyScaleNames,type BodyScale,type BodyProfile,type BodyMeta,type BodyMetric,type CultureCase} from '../body'
import {nameOf,pct,colors} from '../charts'
import {CHART_FONT_FAMILY,embedSvgNumerals} from '../typography'
const ParisSportDetails=defineAsyncComponent(()=>import('./ParisSportDetails.vue'))
const props=defineProps<{data:any;year:number;country:string;sport:string;research?:boolean;playing:boolean}>()
const emit=defineEmits<{pick:[value:{country?:string;year?:number;sport?:string}];jump:[id:string];play:[];stop:[]}>()
const meta=ref<BodyMeta|null>(null),a=ref<BodyProfile|null>(null),b=ref<BodyProfile|null>(null),failure=ref(''),busy=ref(false)
const {compareMode,compareCountry,compareYear,bodyBasis:basis,bodyMetric:metric,bodyScale:scale}=toRefs(useObservation())
const hovered=ref('')
const expanded=ref(false),bodyDialog=ref<HTMLDialogElement>()
let controller:AbortController|undefined
const effectiveBasis=computed(()=>props.year===2024&&basis.value==='official'?'official':'records')
const secondNoc=computed(()=>compareMode.value==='year'?props.country:compareCountry.value)
const secondYear=computed(()=>compareMode.value==='year'?compareYear.value:props.year)
// 跨届比较强制同一统计单位，不能把历史成员记录与2024枚数画在同一色阶。
const queryBasis=computed(()=>effectiveBasis.value==='official'&&secondYear.value===2024?'official':'records')
const activeSport=computed(()=>hovered.value||props.sport)
const tile=computed(()=>meta.value?.tiles.find(t=>t.sport===activeSport.value))
const rowA=computed(()=>a.value?.sports.find(r=>r.sport===activeSport.value)),rowB=computed(()=>b.value?.sports.find(r=>r.sport===activeSport.value))
const canUsePool=computed(()=>props.research&&queryBasis.value==='official')
const activeScale=computed(()=>scale.value==='pool'&&!canUsePool.value?'count':scale.value)
const scaleName=computed(()=>bodyScaleNames[activeScale.value])
const share=computed(()=>activeScale.value!=='count')
const observedMaximum=computed(()=>Math.max(0,...[a.value,b.value].flatMap(p=>p?p.sports.map(r=>bodyValue(r,p,metric.value,activeScale.value)):[])))
const maximum=computed(()=>activeScale.value==='pool'?1:observedMaximum.value)
const hasValues=computed(()=>observedMaximum.value>0)
const nocs=computed(()=>Object.keys(props.data.meta.names).sort((x,y)=>nameOf(props.data,x).localeCompare(nameOf(props.data,y),'zh-CN')))
const cultures=computed(()=>meta.value?.culture.filter(c=>[props.country,secondNoc.value].includes(c.noc))||[])
const relevantCases=computed(()=>meta.value?.culture||[])
const valueText=(value:number)=>share.value?pct(value):String(value)
const cname=(noc:string)=>nameOf(props.data,noc)
const labelOf=(sport:string)=>props.data.meta.sports[sport]||sport
const settingsOpen=ref(false)
const mobileView=ref<'overview'|'detail'>('overview')
function topSports(profile:BodyProfile){return [...profile.sports].filter(row=>row[metric.value]>0).sort((x,y)=>y[metric.value]-x[metric.value]||labelOf(x.sport).localeCompare(labelOf(y.sport),'zh-CN')).slice(0,3)}
const comparisonNote=computed(()=>{
 if(!a.value||!b.value)return ''
 return [a.value,b.value].map(profile=>{
  if(!profile.participated)return `${cname(profile.noc)} ${profile.year}未见参赛，不能按零获奖比较。`
  const lead=topSports(profile)[0]
  return lead?`${cname(profile.noc)} ${profile.year}的${labelOf(lead.sport)}居数量首位：${lead[metric.value]}${profile.unit}，占本队${pct(lead[metric.value]/profile.totals[metric.value])}。`:`${cname(profile.noc)} ${profile.year}在当前奖牌范围内为0。`
 }).join(' ')
})
function cultureObservation(c:CultureCase){
 const profile=c.noc===a.value?.noc?a.value:b.value
 if(!profile?.participated)return '该届未见此代表团的参赛记录，不能据浅色判断其文化。'
 const row=profile.sports.find(r=>r.sport===c.sport)!,total=profile.totals[metric.value]
 if(!total)return `当前${bodyMetricNames[metric.value]}总量为0，奖牌图谱不能代表其全部体育参与或文化。`
 const lead=Math.max(...profile.sports.map(r=>r[metric.value])),leaders=profile.sports.filter(r=>r[metric.value]===lead).map(r=>labelOf(r.sport)).slice(0,3).join('、')
 const intro=`${labelOf(c.sport)}贡献${row[metric.value]}/${total}${profile.unit}（${pct(row[metric.value]/total)}）。`
 return intro+(row[metric.value]<lead?`本届最高为${leaders}（${lead}${profile.unit}），这条文化线索与最大获奖来源并不重合。`:'该项目位居当前获奖来源前列；项目集中仍不能直接证明文化或培养制度的作用。')
}
function chooseSport(sport:string){hovered.value='';emit('pick',{sport})}
function useCase(noc:string,sport:string){stop();emit('pick',{country:noc,sport,year:2024});compareMode.value='country';basis.value='official'}
function comparePools(){hovered.value='';useCase('CHN','Diving');metric.value='total';scale.value='pool'}
function compareAthletics(){
 stop();hovered.value='';compareMode.value='country';compareCountry.value='JAM';basis.value='official'
 emit('pick',{country:'KEN',sport:'Athletics',year:2024})
}
function setEdition(event:Event){stop();emit('pick',{year:Number((event.target as HTMLSelectElement).value)})}
function swap(){stop();if(compareMode.value==='country'){const previous=props.country;emit('pick',{country:compareCountry.value});compareCountry.value=previous}else{const previous=props.year;emit('pick',{year:compareYear.value});compareYear.value=previous}}
function stop(){emit('stop')}
async function expand(){stop();expanded.value=true;await nextTick();bodyDialog.value?.showModal()}
function close(){bodyDialog.value?.close();expanded.value=false;hovered.value=''}
function play(){if(!props.playing)basis.value='records';emit('play')}
watch(()=>props.year,()=>{if(!props.research&&props.year!==2024)basis.value='records'})
watch(canUsePool,available=>{if(!available&&scale.value==='pool')scale.value='count'})
watch([()=>props.year,()=>props.country,secondNoc,secondYear,queryBasis],async()=>{
 controller?.abort();const current=new AbortController();controller=current;busy.value=true;failure.value='';a.value=null;b.value=null
 try{
  const params=(year:number,noc:string)=>new URLSearchParams({year:String(year),noc,basis:queryBasis.value})
  const responses=await Promise.all([fetch('/api/body-profile?'+params(props.year,props.country),{signal:current.signal}),fetch('/api/body-profile?'+params(secondYear.value,secondNoc.value),{signal:current.signal})])
  if(responses.some(r=>!r.ok))throw Error('人体图谱数据暂未读取，请重试。')
  const profiles=await Promise.all(responses.map(r=>r.json()))
  if(current!==controller)return;a.value=profiles[0];b.value=profiles[1]
 }catch(error:any){if(error.name!=='AbortError')failure.value=error.message}finally{if(current===controller)busy.value=false}
},{immediate:true})
onMounted(async()=>{try{const r=await fetch('/api/body-meta');if(!r.ok)throw Error('项目映射未读取');meta.value=await r.json()}catch(error:any){failure.value=error.message}})
onBeforeUnmount(()=>controller?.abort())
defineExpose({comparePools})
const history=computed(()=>{
 const years=props.data.meta.years,nocs=[props.country,secondNoc.value].filter((n,i,arr)=>arr.indexOf(n)===i)
 return {color:[colors[0],colors[1]],tooltip:{trigger:'axis',valueFormatter:(v:number)=>v+' 条'},legend:{top:0,itemWidth:12,itemHeight:6,textStyle:{fontSize:10}},grid:{left:35,right:15,top:35,bottom:35,containLabel:true},xAxis:{type:'category',data:years,axisLabel:{interval:5,showMaxLabel:true,fontSize:10}},yAxis:{type:'value',name:'获奖记录 / 条',nameTextStyle:{fontSize:10},axisLabel:{fontSize:10},splitLine:{lineStyle:{color:'#e6e9e9'}}},series:nocs.map(noc=>({name:cname(noc),type:'line',showSymbol:true,symbolSize:4,connectNulls:false,data:years.map((year:number)=>props.data.countryYears.some((r:any)=>r.noc===noc&&r.year===year)&&props.data.flow.some((r:any)=>r.year===year&&r.sport===props.sport)?(props.data.compositions.find((r:any)=>r.noc===noc&&r.year===year&&r.sport===props.sport)?.count||0):null),lineStyle:{width:2},emphasis:{focus:'series'}}))}
})
function historyPick(p:any){const year=Number(p.name);if(props.data.meta.years.includes(year)){stop();emit('pick',{year});basis.value='records'}}
async function download(){
 if(!a.value||!b.value)return
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('xmlns',ns);svg.setAttribute('viewBox','0 0 900 780');svg.setAttribute('width','900');svg.setAttribute('height','780')
 const bg=document.createElementNS(ns,'rect');bg.setAttribute('width','900');bg.setAttribute('height','780');bg.setAttribute('fill','#fffdf8');svg.appendChild(bg)
 const text=(content:string,x:number,y:number,size=12)=>{const el=document.createElementNS(ns,'text');el.setAttribute('x',String(x));el.setAttribute('y',String(y));el.setAttribute('font-family',CHART_FONT_FAMILY);el.setAttribute('font-size',String(size));el.setAttribute('fill','#33465b');el.textContent=content;svg.appendChild(el)}
 text('国家运动身体图谱 · '+bodyMetricNames[metric.value],28,35,23)
 text(`${cname(a.value.noc)} ${a.value.year} / ${cname(b.value.noc)} ${b.value.year} · ${queryBasis.value==='official'?'政府奖牌枚数':'CSV获奖记录'} · ${scaleName.value}`,28,61)
 const style=document.createElementNS(ns,'style');style.textContent=`.body-callout{color:#879fae;font:10px ${CHART_FONT_FAMILY}}.body-callout.current{color:#ca7547}.body-callout .body-callout-value{font:18px ${CHART_FONT_FAMILY}}.body-patch.chosen{stroke:#dc8453;stroke-width:2.4}`;svg.appendChild(style)
 document.querySelectorAll('.country-body-atlas .body-workbench .body-svg').forEach((node,index)=>{const clone=node.cloneNode(true) as SVGElement;clone.setAttribute('x',String(index*430+38));clone.setAttribute('y','90');clone.setAttribute('width','360');clone.setAttribute('height','555');svg.appendChild(clone)})
 const gradient=document.createElementNS(ns,'linearGradient');gradient.id='export-body-scale';for(let i=0;i<=4;i++){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',String(i/4));stop.setAttribute('stop-color',bodyColor((i||.01)/4,1));gradient.appendChild(stop)}const defs=document.createElementNS(ns,'defs');defs.appendChild(gradient);svg.prepend(defs)
 const bar=document.createElementNS(ns,'rect');bar.setAttribute('x','300');bar.setAttribute('y','659');bar.setAttribute('width','280');bar.setAttribute('height','11');bar.setAttribute('fill','url(#export-body-scale)');svg.appendChild(bar)
 text('共用线性色阶：0',150,670);text(valueText(maximum.value),596,670)
 text('53个研究项目固定一块；部位、左右和面积为设计隐喻，不表示真实发力或民族身体特性。',28,706)
 text('斜线：当届资料未见该项目；圆点：该队未见参赛记录；浅底：参赛但当前指标为0。',28,728)
 text('来源：课程CSV / 巴黎政府结果；'+props.data.meta.version+'；映射 body-map-v1；面积不编码数量。',28,750)
 const metadata=document.createElementNS(ns,'metadata');metadata.textContent=JSON.stringify({url:location.href,version:props.data.meta.version});svg.prepend(metadata)
 await embedSvgNumerals(svg);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=`身体图谱_${a.value.noc}${a.value.year}_${b.value.noc}${b.value.year}.svg`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
</script>
<template>
 <section id="body-atlas" class="country-body-atlas" aria-labelledby="body-atlas-title" :aria-busy="busy">
  <div class="body-intro"><div><p class="eyebrow">BODIES OF SPORT / 项目的人体映射</p><h3 id="body-atlas-title">同一副身体，读出不同的运动专长。</h3></div><p>53个研究项目组固定对应人体色块，颜色深浅表示获奖数量或份额。并排对照两幅图谱，比较代表团的获奖重心，再沿历史与文化证据继续追问。</p><span class="body-handnote" aria-hidden="true">Bodies of sport.</span></div>
  <p class="scope-note">先看两侧的数量前三，再点击项目定位色块。两图共用色阶；数量与份额可在下方展开调整。</p>
  <section v-if="a&&b&&!busy&&!failure" class="body-comparison-summary" aria-label="两侧获奖结构摘要">
   <p class="body-comparison-note">{{comparisonNote}}</p>
   <div class="body-leaders"><article v-for="profile in [a,b]" :key="profile.noc+'-'+profile.year"><h4>{{cname(profile.noc)}} <small>{{profile.year}} · {{profile.unit}}</small></h4><ol v-if="profile.participated&&topSports(profile).length"><li v-for="row in topSports(profile)" :key="row.sport"><button :aria-pressed="sport===row.sport" @click="chooseSport(row.sport)"><span>{{labelOf(row.sport)}}</span><b>{{row[metric]}}<small>{{profile.unit}}</small></b></button></li></ol><p v-else>{{profile.participated?'当前范围无获奖':'该届未见参赛'}}</p></article></div>
   <p class="body-summary-basis">按{{bodyMetricNames[metric]}}数量列前三，同值按项目名称排列。{{queryBasis==='official'?'巴黎政府结果，团体计一枚。':'课程CSV，团体成员分别计条。'}}点击项目后查看两侧同一项目的明细。</p>
  </section>
  <div class="body-controls">
   <label>观察代表团<select :value="country" aria-label="身体图谱观察国家" @change="stop();emit('pick',{country:($event.target as HTMLSelectElement).value})"><option v-for="noc in nocs" :value="noc" :key="noc">{{cname(noc)}} · {{noc}}</option></select></label>
   <label>观察届次<select :value="year" aria-label="身体图谱观察届次" @change="setEdition"><option v-for="y in data.meta.years" :key="y" :value="y">{{y}}</option></select></label>
   <label>对照方式<select v-model="compareMode" aria-label="身体图谱对照方式" @change="stop"><option value="country">双国同届</option><option value="year">同国跨届</option></select></label>
   <label v-if="compareMode==='country'">对照代表团<select v-model="compareCountry" aria-label="身体图谱对照国家"><option v-for="noc in nocs" :value="noc" :key="noc">{{cname(noc)}} · {{noc}}</option></select></label>
   <label v-else>对照届次<select v-model.number="compareYear" aria-label="身体图谱对照届次"><option v-for="y in data.meta.years" :key="y" :value="y">{{y}}</option></select></label>
   <button class="body-swap" @click="swap" aria-label="交换身体图谱两侧观察"><ArrowLeftRight :size="15"/>交换</button>
  </div>
  <details class="body-advanced" :open="settingsOpen" @toggle="settingsOpen=($event.target as HTMLDetailsElement).open"><summary>调整口径与颜色 <span>{{queryBasis==='official'?'政府奖牌 / 枚':'CSV获奖记录 / 条'}} · {{bodyMetricNames[metric]}} · {{scaleName}}</span></summary>
  <div class="body-settings"><label>统计单位<select :value="queryBasis" aria-label="身体图谱统计口径" @change="basis=($event.target as HTMLSelectElement).value as 'official'|'records'" :disabled="year!==2024||secondYear!==2024"><option value="official">政府奖牌 / 枚 · 仅2024</option><option value="records">CSV获奖记录 / 条</option></select></label><label>奖牌范围<select v-model="metric" aria-label="身体图谱奖牌范围"><option value="total">全部奖牌</option><option value="gold">金牌</option><option value="silver">银牌</option><option value="bronze">铜牌</option></select></label><div class="segmented" role="group" aria-label="身体图谱颜色指标"><button :class="{selected:scale==='count'}" @click="scale='count'">数量</button><button :class="{selected:scale==='share'}" @click="scale='share'">队内份额</button><button v-if="research" :class="{selected:activeScale==='pool'}" :disabled="!canUsePool" @click="scale='pool'">项目奖池份额</button></div><button class="body-play" @click="play" :aria-label="playing?'暂停身体图谱届次播放':'播放身体图谱届次变化'"><Pause v-if="playing" :size="14"/><Play v-else :size="14"/>{{playing?'暂停':'逐届播放'}}</button><button class="body-zoom" @click="expand" :disabled="!a||!b" aria-label="放大身体图谱"><Maximize2 :size="14"/>放大</button><button class="body-export" @click="download" :disabled="!a||!b"><Download :size="14"/>导出双人图</button></div>
  </details>
  <p class="body-method"><Info :size="13"/>{{queryBasis==='official'?'法国体育主管部门2024获奖实体/队伍表；团体计一项。':'历史与跨届比较统一为CSV获奖记录；团体成员分别计数，不能直接称奖牌枚数。'}}部位映射为视觉隐喻，面积与左右不编码数量，深浅表示所选指标。<template v-if="research">项目奖池份额仅适用于巴黎 2024 政府结果表口径。</template></p>
  <p v-if="basis==='official'&&queryBasis==='records'" class="scope-note">历史或跨届对照统一使用成员获奖记录，保持两侧单位一致；双国同届比较巴黎2024时可切回奖牌枚数。</p>
  <p v-if="failure" class="api-error" role="alert">{{failure}}</p><p v-else-if="busy||!meta" class="body-loading" role="status">正在生成身体图谱…</p>
  <template v-else-if="a&&b&&meta">
   <div class="body-mobile-controls"><div class="segmented" role="group" aria-label="手机人体图谱显示方式"><button :class="{selected:mobileView==='overview'}" :aria-pressed="mobileView==='overview'" @click="mobileView='overview'">双图概览</button><button :class="{selected:mobileView==='detail'}" :aria-pressed="mobileView==='detail'" @click="mobileView='detail'">逐图细看</button></div><button class="body-zoom" @click="expand" aria-label="放大双人体图谱"><Maximize2 :size="14"/>放大对照</button></div>
   <p class="body-mobile-hint">{{mobileView==='overview'?'两图共用色阶。点击色块，或在下方选择项目查看数值。':'左右滑动查看另一侧；点击色块，继续读取下方项目明细。'}}</p>
   <div class="body-workbench"><div class="body-pair" :class="{'is-mobile-overview':mobileView==='overview'}"><BodySilhouette :meta="meta" :profile="a" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(a.noc)" uid="body-a" @pick="chooseSport" @hover="hovered=$event"/><BodySilhouette :meta="meta" :profile="b" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(b.noc)" uid="body-b" @pick="chooseSport" @hover="hovered=$event"/></div>
    <aside class="body-reading"><div class="body-selection"><p class="eyebrow">色块明细 / READ A PATCH</p><label class="body-project-label">选择研究项目<select :value="sport" aria-label="身体图谱选择项目" @change="chooseSport(($event.target as HTMLSelectElement).value)"><option v-for="t in meta.tiles" :key="t.sport" :value="t.sport">{{t.label}} · {{t.part}}</option></select></label><h4>{{tile?.label}}<span>{{tile?.part}}</span></h4><p>{{tile?.reason}}</p><div v-if="rowA&&rowB" class="body-patch-values" aria-live="polite"><div v-for="(profile,i) in [a,b]" :key="i"><span>{{cname(profile.noc)}} {{profile.year}}</span><strong>{{(i?rowB:rowA)[metric]}}<small>{{profile.unit}}</small></strong><p>{{bodyStatus(i?rowB:rowA,metric,profile.unit)}}</p><em class="body-pool-share" v-if="activeScale==='pool'">{{(i?rowB:rowA)[metric]}} / {{(i?rowB:rowA).pool?.[metric]??0}} 枚 · {{(i?rowB:rowA).pool?.[metric]?pct(bodyValue(i?rowB:rowA,profile,metric,'pool')):'该颜色无奖池'}}</em><em v-else-if="profile.totals[metric]">占该队{{bodyMetricNames[metric]}} {{pct((i?rowB:rowA)[metric]/profile.totals[metric])}}</em></div></div></div>
     <div class="body-scale"><p>双图共用线性色阶 <b>{{activeScale==='pool'?scaleName:share?'队内份额':bodyMetricNames[metric]+'数量'}}</b></p><div class="body-scale-gradient"></div><div class="body-scale-ticks"><span>0</span><span>{{valueText(maximum)}}{{share?'':a.unit}}</span></div><p v-if="!hasValues">两侧当前指标均为0，不把相同浅色解释为结构相同。</p><p v-else-if="activeScale==='pool'">以该项目全球同类奖牌总数为分母，色阶固定在0—100%；分母为0时另行标明。游泳组含马拉松游泳。</p><p v-else>双图中相同数值使用相同颜色，色阶范围随当前对照重算；色块面积固定，不比较着色面积。</p><div class="body-status-key"><span><i class="zero"></i>参赛，当前指标为0</span><span><i class="absent"></i>该队未见参赛记录</span><span><i class="unavailable"></i>当届资料未见项目</span></div></div>
    </aside>
   </div>
   <section v-if="queryBasis==='official'" class="body-specialization" aria-labelledby="lq-title">
    <div><p class="eyebrow">LQ / 区位商（相对专攻度）</p><h4 id="lq-title">{{labelOf(activeSport)}}在本队获奖结构中有多突出？</h4><p>区位商（LQ）＝本队该项目奖牌份额 ÷ 全球该项目奖池份额；1为结构基准。沿用当前{{bodyMetricNames[metric]}}筛选，不改变上方颜色读法。</p></div>
    <div class="lq-values"><article v-for="profile in [a,b]" :key="profile.noc+'-'+profile.year" :data-lq-country="profile.noc"><span>{{cname(profile.noc)}} · {{profile.year}}</span><strong>{{profile.sports.find(r=>r.sport===activeSport)?.specialization?.[metric]?.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})??'—'}}<small> LQ</small></strong><p>{{profile.sports.find(r=>r.sport===activeSport)?.[metric]??0}} / {{profile.totals[metric]}} 枚（本队）<br/>{{profile.sports.find(r=>r.sport===activeSport)?.pool?.[metric]??0}} / {{profile.globalTotals?.[metric]??0}} 枚（全球）</p><small v-if="profile.totals[metric]>0&&profile.totals[metric]<20" class="lq-caution">本队当前类别奖牌少于20枚，注意小样本。</small><small v-if="(profile.sports.find(r=>r.sport===activeSport)?.[metric]??0)>0&&(profile.sports.find(r=>r.sport===activeSport)?.[metric]??0)<3" class="lq-caution">本项目仅获1–2枚奖牌，比值易受单枚结果波动影响。</small></article></div>
    <p class="chart-source">该指数描述相对集中度，不直接解释原因。原始枚数与分母一并列出；该队或项目没有当前类别奖池时显示「—」。游泳组含马拉松游泳。</p>
   </section>
   <div class="athletics-entry">
     <p>{{sport==='Athletics'&&queryBasis!=='official'?'田径小项奖牌明细覆盖巴黎 2024。':'巴黎田径可以从一个色块继续点到跑、跳、投的小项。'}}</p>
     <button class="outline-button" @click="compareAthletics">对比肯尼亚与牙买加的田径小项 <ArrowUpRight :size="13"/></button>
   </div>
   <AthleticsDetails v-if="sport==='Athletics'&&queryBasis==='official'" :countries="[a.noc,b.noc]" :names="data.meta.names"/>
   <ParisSportDetails v-else-if="research&&queryBasis==='official'" :sport="sport" :label="labelOf(sport)" :countries="[a.noc,b.noc]" :metric="metric"/>
   <div v-if="research" class="body-related section-controls">
     <button class="outline-button" @click="comparePools">对比中国的游泳与跳水奖池份额 <ArrowUpRight :size="13"/></button>
     <button class="outline-button" @click="emit('jump','sports')">在项目之河中查看{{labelOf(sport)}} <ArrowUpRight :size="13"/></button>
     <button class="outline-button" @click="emit('jump','country-journeys')">查看{{cname(country)}}的首奖轨迹 <ArrowUpRight :size="13"/></button>
   </div>
   <ExplorationPanel name="body-context" label="项目历史走势与文化脉络">
   <div class="body-history"><div><p class="eyebrow">FOLLOW ONE SPORT</p><h4>{{labelOf(sport)}}的跨届演变</h4><p>追踪同一项目色块的跨届走势。历史序列固定采用CSV全部获奖记录（条），不接入2024政府奖牌枚数；未见该队参赛记录的届次留空。</p></div><Chart reading="横轴为届次，纵轴为该项目全部获奖记录条数（团体成员分别计数）。" interaction="点击年份切换身体图谱届次" :option="history" :label="labelOf(sport)+' · 两队获奖记录逐届走势'" :height="235" source="CSV全部获奖记录 / 条 · 0表示未见获奖，不反推参赛 · 点击年份切换届次" @select="historyPick"/></div>
   <div class="body-culture-heading"><div><p class="eyebrow">FROM PATTERN TO CONTEXT</p><h4>数据背后的历史与制度脉络</h4></div><p>结合可核验的历史、学校体育与人才培养资料，为数据分布提供背景线索；色块深浅本身不能证明文化的作用。</p></div>
   <div class="body-case-pills"><span>典型案例切入</span><button v-for="c in relevantCases" :key="c.noc" :class="{selected:country===c.noc}" @click="useCase(c.noc,c.sport)">{{cname(c.noc)}} · {{labelOf(c.sport)}}<ArrowUpRight :size="12"/></button></div>
   <div class="body-culture-grid"><article v-for="c in cultures" :key="c.noc" class="body-culture-card"><span class="body-culture-noc">{{cname(c.noc)}} / CONTEXT</span><h5>{{c.title}}</h5><div class="body-evidence"><small>数据观察 · {{year}}</small><p>{{cultureObservation(c)}}</p><button @click="chooseSport(c.sport)">在人体上定位{{labelOf(c.sport)}}<ArrowUpRight :size="12"/></button></div><p><b>来源事实</b>{{c.fact}}</p><p><b>继续追问</b>{{c.question}}</p><p class="body-boundary"><b>解释边界</b>{{c.boundary}}</p><a :href="c.url" target="_blank" rel="noreferrer">{{c.publisher}} · {{c.sourceTitle}}<ArrowUpRight :size="12"/></a><a v-if="c.extraUrl" :href="c.extraUrl" target="_blank" rel="noreferrer">补充来源：IOC<ArrowUpRight :size="12"/></a><small class="body-source-date">检索日期 {{c.retrieved}} · 背景史料不随届次自动变化</small></article><article v-if="!cultures.length" class="body-culture-card body-culture-empty"><h5>待补充制度与文化史料</h5><p>当前代表团暂未收录可核验的专项文化资料。可先比较其项目结构，再查学校、俱乐部与培养制度背景；不自动生成国家文化结论。</p></article></div>
   <details class="body-mapping"><summary>人体部位映射规则 <span>{{meta.tiles.length}}个研究项目组，固定对应</span></summary><p>{{meta.definition}}田径涵盖跑、跳、投与全能，综合项目不拆分，每条记录只计入一个研究项目组。资料未见项目或参赛记录均描述数据覆盖，不直接证明官方退出或真实缺席。</p><AtlasTable title="将项目放回身体轮廓" kicker="BODY / MAPPING INDEX" :meta="meta.tiles.length+'个固定研究组'" :min-width="650" layout="stack" note="部位是视觉隐喻；映射理由不解释国家文化或运动能力。"><table role="table"><thead><tr><th>研究项目</th><th>人体位置</th><th>映射理由与边界</th></tr></thead><tbody><tr v-for="t in meta.tiles" :key="t.sport"><td data-label="研究项目" class="table-key">{{t.label}}</td><td data-label="人体位置">{{t.part}}</td><td data-label="映射理由与边界" class="table-text table-text--wide table-span">{{t.reason}}</td></tr></tbody></table></AtlasTable></details>
   </ExplorationPanel>
   <dialog v-if="expanded" ref="bodyDialog" class="body-dialog" aria-labelledby="body-dialog-title" @cancel.prevent="close"><div class="body-dialog-heading"><div><p class="eyebrow">BODIES OF SPORT</p><h3 id="body-dialog-title">{{cname(a.noc)}} {{a.year}} × {{cname(b.noc)}} {{b.year}}</h3></div><button class="icon-button" aria-label="关闭身体图谱放大视图" @click="close"><X :size="23"/></button></div><p class="body-dialog-method">{{queryBasis==='official'?'政府奖牌 / 枚':'CSV获奖记录 / 条'}} · {{bodyMetricNames[metric]}} · {{scaleName}}共用色阶 0—{{valueText(maximum)}} · 选择：{{labelOf(activeSport)}} · 部位与面积为设计隐喻</p><div class="body-pair"><BodySilhouette :meta="meta" :profile="a" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(a.noc)" uid="body-zoom-a" @pick="chooseSport" @hover="hovered=$event"/><BodySilhouette :meta="meta" :profile="b" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(b.noc)" uid="body-zoom-b" @pick="chooseSport" @hover="hovered=$event"/></div><p class="body-dialog-method">斜线：当届资料未见项目；圆点：未见该队参赛记录；浅底：已参赛且当前指标为0。点击色块同步项目，按ESC关闭。</p></dialog>
  </template>
 </section>
</template>
