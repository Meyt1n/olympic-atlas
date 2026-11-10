<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import Chart from './Chart.vue'
import {readJson,type Selection} from '../editionLens'
import {num,pct} from '../charts'

const props=defineProps<{years:number[];names:Record<string,string>;noc?:string}>()
const emit=defineEmits<{pick:[selection:Selection]}>()
interface Point{year:number;participated:boolean;medals:number|null;pool:number;share:number|null}
interface Growth{noc:string;start:Point;end:Point;comparable:boolean;delta:number|null;components:{pool:number;share:number}|null;formula:string;basis:string;interpretation:string;reason?:string;version:string;sources:{historical:string;paris:string}}
const initial=new URL(location.href),a=Number(initial.searchParams.get('growthStart')??2000),b=Number(initial.searchParams.get('growthEnd')??2024)
const valid=props.years.includes(a)&&props.years.includes(b)&&a<b
const country=ref(props.noc??'CHN'),start=ref(valid?a:2000),end=ref(valid?b:2024),data=ref<Growth>(),error=ref(''),loading=ref(false)
let request=0
const countries=computed(()=>Object.entries(props.names).filter(([code])=>!['LIB','ROT'].includes(code)))
async function load(){const id=++request;loading.value=true;error.value='';const url=new URL(location.href);for(const [key,value,fallback] of [['growthStart',start.value,2000],['growthEnd',end.value,2024]] as const){if(value===fallback)url.searchParams.delete(key);else url.searchParams.set(key,String(value))}history.replaceState(history.state,'',url);try{const value=await readJson<Growth>(`/api/medal-growth?noc=${encodeURIComponent(country.value)}&start=${start.value}&end=${end.value}`);if(id===request)data.value=value}catch(e){if(id===request){data.value=undefined;error.value=(e as Error).message}}finally{if(id===request)loading.value=false}}
watch(()=>props.noc,noc=>{if(noc)country.value=noc})
watch([country,start,end],load,{immediate:true,flush:'post'})
function preset(noc:string,a:number,b:number){country.value=noc;start.value=a;end.value=b;emit('pick',{country:noc})}
function changeYear(kind:'start'|'end',value:number){
 if(kind==='start'){start.value=value;if(value>=end.value)end.value=props.years[props.years.indexOf(value)+1]!}
 else{end.value=value;if(value<=start.value)start.value=props.years[props.years.indexOf(value)-1]!}
}
const signed=(value:number)=>`${value>0?'+':''}${value.toFixed(2)}`
const title=computed(()=>data.value?`${props.names[data.value.noc]??data.value.noc} · ${data.value.start.year} → ${data.value.end.year}`:'两届之间')
const chart=computed(()=>{
 const d=data.value;if(!d?.comparable||!d.components)return {}
 const a=d.start.medals!,p=d.components.pool,s=d.components.share,b=d.end.medals!
 const values=[a,p,s,b],heights=[a,Math.abs(p),Math.abs(s),b],bottoms=[0,Math.min(a,a+p),Math.min(a+p,b),0]
 return {grid:{left:12,right:24,top:42,bottom:22,containLabel:true},
 tooltip:{trigger:'axis',formatter:(items:any[])=>{const i=items[0].dataIndex;return ['起始奖牌数','全球奖池分量','本队份额分量','结束奖牌数'][i]+'<br/>'+(i===1||i===2?signed(values[i]!):num(values[i]!))+' 枚'+(i===1||i===2?'<br/>恒等式分解量，可含小数':'')}},
 xAxis:{type:'category',data:[`${d.start.year} 实际`,'奖池变化','份额变化',`${d.end.year} 实际`],axisLabel:{interval:0,fontSize:11}},
 yAxis:{type:'value',name:'奖牌 / 枚',min:0,splitLine:{lineStyle:{color:'#dfe5e3'}}},
 series:[{type:'bar',name:'接续位置',stack:'growth',data:bottoms,itemStyle:{color:'transparent'},silent:true,emphasis:{disabled:true}},
 {type:'bar',name:'分解',stack:'growth',barMaxWidth:68,data:heights.map((value,i)=>({value,itemStyle:{color:['#6f8ba6','#c49b53','#d48166','#345f82'][i],borderRadius:[3,3,0,0]}})),label:{show:true,position:'top',fontSize:12,formatter:(p:any)=>p.dataIndex===1||p.dataIndex===2?signed(values[p.dataIndex]!):num(values[p.dataIndex]!)}}]}
})
</script>

<template>
 <section id="medal-growth" class="research-addition medal-growth" aria-labelledby="medal-growth-title">
  <div class="atlas-module-heading"><div><p class="eyebrow">A / GROWTH AND SHARE</p><h3 id="medal-growth-title">增牌，来自更大的奖池，还是更高的份额？</h3></div><p>奖牌数＝全球奖池×本队份额。选两次实际参赛，把奖牌变化拆成两股力量，正负分量接续到最终枚数。</p></div>
  <div class="growth-presets" aria-label="选择增牌案例"><button class="outline-button" @click="preset('CHN',2000,2024)">中国 · 长期增长</button><button class="outline-button" @click="preset('FRA',2020,2024)">法国 · 奖池缩小仍增牌</button><button class="outline-button" @click="preset('CHN',2020,2024)">中国 · 小增量的两股变化</button></div>
  <div class="section-controls"><label class="control-group">代表团<select v-model="country" aria-label="增量分解代表团" @change="emit('pick',{country})"><option v-for="[code,name] in countries" :key="code" :value="code">{{name}} · {{code}}</option></select></label><label class="control-group">起始届次<select :value="start" aria-label="增量分解起始届次" @change="changeYear('start',Number(($event.target as HTMLSelectElement).value))"><option v-for="year in years.slice(0,-1)" :key="year">{{year}}</option></select></label><label class="control-group">结束届次<select :value="end" aria-label="增量分解结束届次" @change="changeYear('end',Number(($event.target as HTMLSelectElement).value))"><option v-for="year in years.slice(1)" :key="year">{{year}}</option></select></label><small class="small-note">本图独立选择两届；代表团与全站联动。</small></div>
  <p v-if="loading" role="status" class="small-note">正在分解两届变化…</p><p v-else-if="error" role="alert" class="api-error">{{error}} <button @click="load">重试</button></p>
  <template v-else-if="data">
   <p v-if="!data.comparable" class="empty-state">{{data.reason}}</p>
   <template v-else-if="data.components">
    <div class="growth-summary" aria-live="polite"><div><span>{{title}}</span><strong>{{data.start.medals}} → {{data.end.medals}}<small> 枚</small></strong></div><div><span>奖牌净变化</span><strong>{{data.delta!>0?'+':''}}{{data.delta}}<small> 枚</small></strong></div><div class="growth-pool"><span>全球奖池分量</span><strong>{{signed(data.components.pool)}}</strong></div><div class="growth-share"><span>本队份额分量</span><strong>{{signed(data.components.share)}}</strong></div></div>
    <div class="growth-visual"><Chart :option="chart" :height="280" :min-width="320" :label="title+' · 奖牌增长分解'" reading="左右两柱是实际奖牌数；中间两柱接续上一高度，向上表示增加，向下表示抵消。金色为全球奖池分量，珊瑚色为本队份额分量，小数仅用于分解。" interaction="触碰查看精确分量 · 支持放大与导出" :source="'历史奖牌表＋巴黎政府结果 · '+data.version"/><div class="growth-endpoints"><div v-for="point in [data.start,data.end]" :key="point.year"><h4>{{point.year}}</h4><p>本队 <b>{{point.medals}}</b> 枚</p><p>全球奖池 <b>{{num(point.pool)}}</b> 枚</p><p>本队份额 <b>{{pct(point.share!)}}</b></p></div></div></div>
    <div class="reading-note"><span>读图</span><p>{{data.components.pool<0?'这一对端点间，全球颁发奖牌减少，奖池分量为负。':'这一对端点间，全球颁发奖牌增加，奖池分量为正。'}}本队份额从 {{pct(data.start.share!)}} 变为 {{pct(data.end.share!)}}。两项分量相加恰好等于 {{data.delta}} 枚净变化；份额变化背后的原因，需要另查具体项目和背景证据。</p></div>
    <details class="method-details"><summary>计算公式、分母与比较边界</summary><p>P是当届所有代表团奖牌合计，s是本队奖牌占P的比例，M＝P×s。</p><p>{{data.formula}}</p><p>{{data.basis}} {{data.interpretation}}</p></details>
   </template>
   <p class="story-links"><a :href="data.sources.historical" target="_blank" rel="noreferrer">历史奖牌表 ↗</a><a :href="data.sources.paris" target="_blank" rel="noreferrer">巴黎完整奖牌结果 ↗</a></p>
  </template>
 </section>
</template>
