<script setup lang="ts">
import {ref,toRefs,computed,watch,onMounted,onBeforeUnmount,nextTick,defineAsyncComponent} from 'vue'
import {useObservation} from '../observation'
import {Download,ArrowUpRight,Info,ArrowLeftRight,Play,Pause,Maximize2,X} from 'lucide-vue-next'
import Chart from './Chart.vue'
import AtlasTable from './AtlasTable.vue'
import BodySilhouette from './BodySilhouette.vue'
import AthleticsDetails from './AthleticsDetails.vue'
import {bodyColor,bodyScaleGradient,bodyValue,bodyStatus,bodyMetricNames,bodyScaleNames,type BodyScale,type BodyProfile,type BodyMeta,type BodyMetric} from '../body'
import {cultureStories} from '../cultureStories'
import {nameOf,pct,colors} from '../charts'
import {CHART_FONT_FAMILY,embedSvgNumerals} from '../typography'
const ParisSportDetails=defineAsyncComponent(()=>import('./ParisSportDetails.vue'))
const props=defineProps<{data:any;year:number;country:string;sport:string;research?:boolean;playing:boolean}>()
const emit=defineEmits<{pick:[value:{country?:string;year?:number;sport?:string}];play:[];stop:[]}>()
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
function chooseSport(sport:string){hovered.value='';emit('pick',{sport})}
function useCase(noc:string,sport:string){stop();emit('pick',{country:noc,sport,year:2024});compareMode.value='country';basis.value='official'}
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
const history=computed(()=>{
 const years=props.data.meta.years,nocs=[props.country,secondNoc.value].filter((n,i,arr)=>arr.indexOf(n)===i)
 return {color:[colors[0],colors[1]],tooltip:{trigger:'axis',valueFormatter:(v:number)=>v+' 条'},legend:{top:0,itemWidth:12,itemHeight:6,textStyle:{fontSize:10}},grid:{left:35,right:15,top:35,bottom:35,containLabel:true},xAxis:{type:'category',data:years,axisLabel:{interval:5,showMaxLabel:true,fontSize:10}},yAxis:{type:'value',name:'获奖记录 / 条',nameTextStyle:{fontSize:10},axisLabel:{fontSize:10},splitLine:{lineStyle:{color:'#e6e9e9'}}},series:nocs.map(noc=>({name:cname(noc),type:'line',showSymbol:true,symbolSize:4,connectNulls:false,data:years.map((year:number)=>props.data.countryYears.some((r:any)=>r.noc===noc&&r.year===year)&&props.data.flow.some((r:any)=>r.year===year&&r.sport===props.sport)?(props.data.compositions.find((r:any)=>r.noc===noc&&r.year===year&&r.sport===props.sport)?.count||0):null),lineStyle:{width:2},emphasis:{focus:'series'}}))}
})
function historyPick(p:any){const year=Number(p.name);if(props.data.meta.years.includes(year)){stop();emit('pick',{year});basis.value='records'}}
async function artworkDataUri(href:string){
 try{
  const res=await fetch(href)
  if(!res.ok)return href
  const blob=await res.blob()
  return await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob)})
 }catch{return href}
}
async function download(){
 if(!a.value||!b.value)return
 const filename=`身体图谱_${a.value.noc}${a.value.year}_${b.value.noc}${b.value.year}.svg`
 const artwork=meta.value?.artwork?.href
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('xmlns',ns);svg.setAttribute('viewBox','0 0 1160 760');svg.setAttribute('width','1160');svg.setAttribute('height','760')
 const bg=document.createElementNS(ns,'rect');bg.setAttribute('width','1160');bg.setAttribute('height','760');bg.setAttribute('fill','#fbf8f0');svg.appendChild(bg)
 const text=(content:string,x:number,y:number,size=12)=>{const el=document.createElementNS(ns,'text');el.setAttribute('x',String(x));el.setAttribute('y',String(y));el.setAttribute('font-family',CHART_FONT_FAMILY);el.setAttribute('font-size',String(size));el.setAttribute('fill','#3a342a');el.textContent=content;svg.appendChild(el)}
 text('国家运动身体图谱 · '+bodyMetricNames[metric.value],34,36,22)
 text(`${cname(a.value.noc)} ${a.value.year} / ${cname(b.value.noc)} ${b.value.year} · ${queryBasis.value==='official'?'政府奖牌枚数':'CSV获奖记录'} · ${scaleName.value}`,34,60)
 const style=document.createElementNS(ns,'style');style.textContent=`.body-engraving{mix-blend-mode:multiply}.body-archive-caption{font:21px ${CHART_FONT_FAMILY};letter-spacing:4.5px;fill:#8f7e65}.body-callout{color:#4d6473;font-family:${CHART_FONT_FAMILY}}.body-callout.current{color:#b9672f}.body-callout-label{font-size:30px}.body-callout-value{font-size:48px;font-weight:600}.body-callout-unit{font-size:21px;font-weight:400}`;svg.appendChild(style)
 document.querySelectorAll('.country-body-atlas .body-workbench .body-svg').forEach((node,index)=>{
  const clone=node.cloneNode(true) as SVGElement
  clone.setAttribute('x',String(index*556+34));clone.setAttribute('y','82');clone.setAttribute('width','524');clone.setAttribute('height','542')
  svg.appendChild(clone)
 })
 const gradient=document.createElementNS(ns,'linearGradient');gradient.id='export-body-scale';for(let i=0;i<=4;i++){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',String(i/4));stop.setAttribute('stop-color',bodyColor((i||.01)/4,1,metric.value));gradient.appendChild(stop)}const defs=document.createElementNS(ns,'defs');defs.appendChild(gradient);svg.prepend(defs)
 const bar=document.createElementNS(ns,'rect');bar.setAttribute('x','400');bar.setAttribute('y','646');bar.setAttribute('width','320');bar.setAttribute('height','11');bar.setAttribute('rx','5');bar.setAttribute('fill','url(#export-body-scale)');svg.appendChild(bar)
 text('共用线性色阶：0',256,657);text(valueText(maximum.value)+(share.value?'':a.value.unit),734,657)
 text('38个现代研究项目映射于维特鲁威人体肌群，15个早期停办历史项目收纳于底部外环；部位、左右和面积为视觉隐喻，不表示实际肌电或民族体质。',34,692)
 text('轻细斜纹：当届资料未见该项目；细点蚀刻：该队未见参赛记录；暖象牙底：参赛但当前指标为0。',34,714)
 text('来源：课程CSV / 巴黎政府结果；'+props.data.meta.version+'；映射 '+(meta.value?.version||'body-map-v2')+'；面积不编码数量。',34,736)
 const metadata=document.createElementNS(ns,'metadata');metadata.textContent=JSON.stringify({url:location.href,version:props.data.meta.version});svg.prepend(metadata)
 if(artwork){
  const artHref=await artworkDataUri(artwork)
  svg.querySelectorAll('image.body-engraving').forEach(img=>img.setAttribute('href',artHref))
 }
 await embedSvgNumerals(svg);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
</script>
<template>
 <section id="body-atlas" class="country-body-atlas" aria-labelledby="body-atlas-title" :aria-busy="busy">
  <div class="body-intro"><div><p class="eyebrow">BODIES OF SPORT / 项目的人体映射</p><h3 id="body-atlas-title">同一副身体，读出不同的运动专长。</h3></div><span class="body-handnote" aria-hidden="true">Bodies of sport.</span></div>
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
  <p class="body-method"><Info :size="13"/>{{queryBasis==='official'?'法国体育主管部门2024获奖实体/队伍表；团体计一项。':'历史与跨届比较统一为CSV获奖记录；团体成员分别计数。'}}</p>
  <p v-if="failure" class="api-error" role="alert">{{failure}}</p><p v-else-if="busy||!meta" class="body-loading" role="status">正在生成身体图谱…</p>
  <template v-else-if="a&&b&&meta">
   <div class="body-mobile-controls"><div class="segmented" role="group" aria-label="手机人体图谱显示方式"><button :class="{selected:mobileView==='overview'}" :aria-pressed="mobileView==='overview'" @click="mobileView='overview'">双图概览</button><button :class="{selected:mobileView==='detail'}" :aria-pressed="mobileView==='detail'" @click="mobileView='detail'">逐图细看</button></div><button class="body-zoom" @click="expand" aria-label="放大双人体图谱"><Maximize2 :size="14"/>放大对照</button></div>
   <p class="body-mobile-hint">{{mobileView==='overview'?'两图共用色阶。点击色块，或在下方选择项目查看数值。':'左右滑动查看另一侧；点击色块，继续读取下方项目明细。'}}</p>
   <div class="body-workbench"><div class="body-pair" :class="{'is-mobile-overview':mobileView==='overview'}"><BodySilhouette :meta="meta" :profile="a" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(a.noc)" uid="body-a" @pick="chooseSport" @hover="hovered=$event"/><BodySilhouette :meta="meta" :profile="b" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(b.noc)" uid="body-b" @pick="chooseSport" @hover="hovered=$event"/></div>
    <aside class="body-reading"><div class="body-selection"><p class="eyebrow">色块明细 / READ A PATCH</p><label class="body-project-label">选择研究项目<select :value="sport" aria-label="身体图谱选择项目" @change="chooseSport(($event.target as HTMLSelectElement).value)"><option v-for="t in meta.tiles" :key="t.sport" :value="t.sport">{{t.label}} · {{t.part}}</option></select></label><h4>{{tile?.label}}<span>{{tile?.part}}</span></h4><p>{{tile?.reason}}</p><div v-if="rowA&&rowB" class="body-patch-values" aria-live="polite"><div v-for="(profile,i) in [a,b]" :key="i"><span>{{cname(profile.noc)}} {{profile.year}}</span><strong>{{(i?rowB:rowA)[metric]}}<small>{{profile.unit}}</small></strong><p>{{bodyStatus(i?rowB:rowA,metric,profile.unit)}}</p><em class="body-pool-share" v-if="activeScale==='pool'">{{(i?rowB:rowA)[metric]}} / {{(i?rowB:rowA).pool?.[metric]??0}} 枚 · {{(i?rowB:rowA).pool?.[metric]?pct(bodyValue(i?rowB:rowA,profile,metric,'pool')):'该颜色无奖池'}}</em><em v-else-if="profile.totals[metric]">占该队{{bodyMetricNames[metric]}} {{pct((i?rowB:rowA)[metric]/profile.totals[metric])}}</em></div></div></div>
     <div class="body-scale"><p>双图共用线性色阶 <b>{{activeScale==='pool'?scaleName:share?'队内份额':bodyMetricNames[metric]+'数量'}}</b></p><div class="body-scale-gradient" :style="{background:bodyScaleGradient(metric)}"></div><div class="body-scale-ticks"><span>0</span><span>{{valueText(maximum)}}{{share?'':a.unit}}</span></div><p v-if="!hasValues">两侧当前指标均为0，不把相同浅色解释为结构相同。</p><p v-else-if="activeScale==='pool'">以该项目全球同类奖牌总数为分母，色阶固定在0—100%；分母为0时另行标明。游泳组含马拉松游泳。</p><div class="body-status-key"><span><i class="zero"></i>参赛，当前指标为0</span><span><i class="absent"></i>该队未见参赛记录</span><span><i class="unavailable"></i>当届资料未见项目</span></div></div>
    </aside>
   </div>
   <section class="body-comparison-summary" aria-label="两侧获奖结构摘要">
    <p class="body-comparison-note">{{comparisonNote}}</p>
    <div class="body-leaders"><article v-for="profile in [a,b]" :key="profile.noc+'-'+profile.year"><h4>{{cname(profile.noc)}} <small>{{profile.year}} · {{profile.unit}}</small></h4><ol v-if="profile.participated&&topSports(profile).length"><li v-for="row in topSports(profile)" :key="row.sport"><button :aria-pressed="sport===row.sport" @click="chooseSport(row.sport)"><span>{{labelOf(row.sport)}}</span><b>{{row[metric]}}<small>{{profile.unit}}</small></b></button></li></ol><p v-else>{{profile.participated?'当前范围无获奖':'该届未见参赛'}}</p></article></div>
    <p class="body-summary-basis">按{{bodyMetricNames[metric]}}数量列前三，同值按项目名称排列。{{queryBasis==='official'?'巴黎政府结果，团体计一枚。':'课程CSV，团体成员分别计条。'}}点击项目后查看两侧同一项目的明细。</p>
   </section>
   <section v-if="queryBasis==='official'" class="body-specialization" aria-labelledby="lq-title">
    <div><p class="eyebrow">LQ / 区位商（相对专攻度）</p><h4 id="lq-title">{{labelOf(activeSport)}}在本队获奖结构中有多突出？</h4><p>区位商（LQ）＝本队该项目奖牌份额 ÷ 全球该项目奖池份额；1为结构基准。沿用当前{{bodyMetricNames[metric]}}筛选，不改变上方颜色读法。</p></div>
    <div class="lq-values"><article v-for="profile in [a,b]" :key="profile.noc+'-'+profile.year" :data-lq-country="profile.noc"><span>{{cname(profile.noc)}} · {{profile.year}}</span><strong>{{profile.sports.find(r=>r.sport===activeSport)?.specialization?.[metric]?.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})??'—'}}<small> LQ</small></strong><p>{{profile.sports.find(r=>r.sport===activeSport)?.[metric]??0}} / {{profile.totals[metric]}} 枚（本队）<br/>{{profile.sports.find(r=>r.sport===activeSport)?.pool?.[metric]??0}} / {{profile.globalTotals?.[metric]??0}} 枚（全球）</p><small v-if="profile.totals[metric]>0&&profile.totals[metric]<20" class="lq-caution">本队当前类别奖牌少于20枚，注意小样本。</small><small v-if="(profile.sports.find(r=>r.sport===activeSport)?.[metric]??0)>0&&(profile.sports.find(r=>r.sport===activeSport)?.[metric]??0)<3" class="lq-caution">本项目仅获1–2枚奖牌，比值易受单枚结果波动影响。</small></article></div>
    <p class="chart-source">该指数描述相对集中度，不直接解释原因。原始枚数与分母一并列出；该队或项目没有当前类别奖池时显示「—」。游泳组含马拉松游泳。</p>
   </section>
   <AthleticsDetails v-if="sport==='Athletics'&&queryBasis==='official'" :countries="[a.noc,b.noc]" :names="data.meta.names"/>
   <ParisSportDetails v-else-if="research&&queryBasis==='official'" :sport="sport" :label="labelOf(sport)" :countries="[a.noc,b.noc]" :metric="metric"/>
   <section class="data-details exploration-panel" aria-labelledby="body-context-title">
   <h4 id="body-context-title" class="exploration-heading">项目历史走势与文化脉络</h4>
   <div class="exploration-content">
   <div class="body-history"><div><p class="eyebrow">FOLLOW ONE SPORT</p><h4>{{labelOf(sport)}}的跨届演变</h4><p>沿着届次，看两队在{{labelOf(sport)}}项目上的获奖记录如何变化。</p></div><Chart :interaction="false" :option="history" :label="labelOf(sport)+' · 两队获奖记录逐届走势'" :height="235" source="CSV全部获奖记录 / 条 · 点击年份切换届次" @select="historyPick"/></div>
   <div class="body-culture-heading"><div><p class="eyebrow">SPORT & CULTURE</p><h4>赛场之外，运动怎样生长？</h4></div><p>从道场、校园到民间传承，读一读这些运动的文化故事。</p></div>
   <div class="body-case-pills"><span>典型案例切入</span><button v-for="c in relevantCases" :key="c.noc" :class="{selected:country===c.noc}" @click="useCase(c.noc,c.sport)">{{cname(c.noc)}} · {{labelOf(c.sport)}}<ArrowUpRight :size="12"/></button></div>
   <div class="body-culture-grid" :class="{'body-culture-grid--single':cultures.length===1}">
    <article v-for="c in cultures" :key="c.noc" class="body-culture-card">
     <div class="culture-card-heading"><span class="body-culture-noc">{{cname(c.noc)}} / SPORT CULTURE</span><h5>{{cultureStories[c.noc]?.title??c.title}}</h5><div class="culture-story-tags"><span v-for="tag in cultureStories[c.noc]?.tags??[]" :key="tag">{{tag}}</span></div></div>
     <div class="culture-card-story"><p v-for="paragraph in cultureStories[c.noc]?.paragraphs??[c.fact]" :key="paragraph">{{paragraph}}</p></div>
     <div class="culture-card-footer"><div><a :href="c.url" target="_blank" rel="noreferrer">{{c.publisher}} · {{c.sourceTitle}}<ArrowUpRight :size="12"/></a><a v-if="c.extraUrl" :href="c.extraUrl" target="_blank" rel="noreferrer">国际奥委会 · 项目历史<ArrowUpRight :size="12"/></a></div><button v-if="c.noc!=='BRA'" class="outline-button" @click="chooseSport(c.sport)">在图谱上看{{labelOf(c.sport)}}<ArrowUpRight :size="12"/></button></div>
    </article>
    <article v-if="!cultures.length" class="body-culture-card body-culture-empty"><h5>继续发现运动文化</h5><p>从上方案例选择一个代表团，阅读它的项目历史与文化故事。</p></article>
   </div>
   <details class="body-mapping"><summary>人体部位映射规则 <span>38项肌群 + 15项外环历史弧（共{{meta.tiles.length}}组）</span></summary><p>{{meta.definition}}田径涵盖跑、跳、投与全能，综合项目不拆分，每条记录只计入一个研究项目组。资料未见项目或参赛记录均描述数据覆盖，不直接证明官方退出或真实缺席。</p><AtlasTable title="将项目放回维特鲁威人体与外环" kicker="BODY / MAPPING INDEX" :meta="meta.tiles.length+'个固定研究组'" :min-width="650" layout="stack" note="部位是解剖与视觉联想约定；映射理由不解释国家文化或运动能力。"><table role="table"><thead><tr><th>研究项目</th><th>解剖部位 / 外环刻度</th><th>映射理由与边界</th></tr></thead><tbody><tr v-for="t in meta.tiles" :key="t.sport"><td data-label="研究项目" class="table-key">{{t.label}}</td><td data-label="解剖部位 / 外环刻度">{{t.part}}</td><td data-label="映射理由与边界" class="table-text table-text--wide table-span">{{t.reason}}</td></tr></tbody></table></AtlasTable></details>
   </div>
   </section>
   <dialog v-if="expanded" ref="bodyDialog" class="body-dialog" aria-labelledby="body-dialog-title" @cancel.prevent="close"><div class="body-dialog-heading"><div><p class="eyebrow">BODIES OF SPORT · VITRUVIAN PLATE</p><h3 id="body-dialog-title">{{cname(a.noc)}} {{a.year}} × {{cname(b.noc)}} {{b.year}}</h3></div><button class="icon-button" aria-label="关闭身体图谱放大视图" @click="close"><X :size="23"/></button></div><p class="body-dialog-method">{{queryBasis==='official'?'政府奖牌 / 枚':'CSV获奖记录 / 条'}} · {{bodyMetricNames[metric]}} · {{scaleName}}共用色阶 0—{{valueText(maximum)}} · 选择：{{labelOf(activeSport)}} · 38项现代肌群 + 15项外环历史弧</p><div class="body-pair"><BodySilhouette :meta="meta" :profile="a" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(a.noc)" uid="body-zoom-a" @pick="chooseSport" @hover="hovered=$event"/><BodySilhouette :meta="meta" :profile="b" :selected="sport" :active="hovered" :metric="metric" :scale="activeScale" :maximum="maximum" :name="cname(b.noc)" uid="body-zoom-b" @pick="chooseSport" @hover="hovered=$event"/></div><p class="body-dialog-method">轻斜纹：当届资料未见项目；细点纹：未见该队参赛记录；暖象牙底：已参赛且当前指标为0。点击肌群或外环同步项目，按ESC关闭。</p></dialog>
  </template>
 </section>
</template>
