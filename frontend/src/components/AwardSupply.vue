<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,onMounted,ref} from 'vue'
import Chart from './Chart.vue'
import {readJson,type Selection} from '../editionLens'
import {num} from '../charts'
type Category='double-bronze'|'tied-bronze'|'tied-silver'|'standard'|'other'|'all'
interface AwardEvent {id:string;discipline:string;sport:string;label:string;event:string;category:Category;counts:{gold:number;silver:number;bronze:number};total:number;extra:number;podium:{noc:string;name:string;medal:number}[]}
interface AwardData {year:number;eventCount:number;baseline:number;total:number;categories:{id:Category;label:string;events:number;extra:number}[];residual:number;events:AwardEvent[];counts:{gold:number;silver:number;bronze:number};source:string;version:string}
const props=defineProps<{names:Record<string,string>}>()
const emit=defineEmits<{pick:[selection:Selection];jump:[id:string]}>()
const data=ref<AwardData>(),failure=ref('')
const {category,sport,page}=useLensState('award',{category:'double-bronze' as Category,sport:'all',page:0})
const pageSize=6
async function load(){failure.value='';try{data.value=await readJson('/api/award-supply')}catch(e){failure.value=(e as Error).message}}
onMounted(load)
const labels:Record<string,string>={"Men's Horizontal Bar":'男子单杠',"Women's High Jump":'女子跳高',"Women's Kayak Double 500m":'女子双人皮艇500米',"Men's 100m Breaststroke":'男子100米蛙泳'}
const eventName=(e:AwardEvent)=>labels[e.event]??e.event.replace("Men's ",'男子 ').replace("Women's ",'女子 ')
const matching=computed(()=>data.value?.events.filter(e=>(category.value==='all'||e.category===category.value)&&(sport.value==='all'||e.sport===sport.value))??[])
const visible=computed(()=>matching.value.slice(page.value*pageSize,(page.value+1)*pageSize))
const sports=computed(()=>[...new Map(data.value?.events.filter(e=>category.value==='all'||e.category===category.value).map(e=>[e.sport,e.label])).entries()])
function choose(value:Category,selectedSport='all'){category.value=value;sport.value=selectedSport;page.value=0}
function select(point:{dataIndex?:number}){choose(point.dataIndex===1?'double-bronze':point.dataIndex===2?'tied-bronze':'all')}
const chart=computed(()=>{
 if(!data.value)return {}
 const d=data.value,extra=d.categories.find(c=>c.id==='double-bronze')!.extra,ties=d.categories.find(c=>c.id==='tied-bronze')!.extra
 const values=[d.baseline,extra,ties,d.total]
 return {grid:{left:12,right:22,top:38,bottom:20,containLabel:true},tooltip:{trigger:'axis',formatter:(p:any[])=>{const i=p[0].dataIndex;return ['每小项假设三枚的比较基线','双铜牌小项增加的结果','并列铜牌增加的结果','独立结果表实际合计'][i]+'<br/>'+num(values[i])+' 枚'}},
 xAxis:{type:'category',data:['三枚基线','双铜牌','并列铜牌','实际合计'],axisLabel:{interval:0,fontSize:11}},
 yAxis:{type:'value',name:'奖牌结果 / 枚',min:0,splitLine:{lineStyle:{color:'#e4e7e4'}}},
 series:[{name:'累计基线',type:'bar',stack:'supply',silent:true,itemStyle:{color:'transparent'},emphasis:{disabled:true},data:[0,d.baseline,d.baseline+extra,0]},
 {name:'结果',type:'bar',stack:'supply',barMaxWidth:65,data:values.map((value,i)=>({value,itemStyle:{color:['#7c9aaf','#d69a63','#b28cae','#477c91'][i],borderRadius:[4,4,0,0]}})),label:{show:true,position:'top',fontSize:13,formatter:(p:any)=>(p.dataIndex===1||p.dataIndex===2?'+':'')+num(p.value)}}]}
})
</script>
<template>
 <section id="award-rules" class="award-rules" aria-labelledby="award-rules-title">
  <div class="atlas-module-heading"><div><p class="eyebrow">Q6 / HOW PODIUMS ADD UP</p><h3 id="award-rules-title">329 个小项，为何颁出 1,044 枚奖牌？</h3></div><p>固定巴黎2024。以每小项三枚奖牌为比较基线，逐项加上双铜牌规则与并列获奖产生的增量。</p></div>
  <p v-if="failure" class="api-error" role="alert">{{failure}} <button @click="load">重试</button></p>
  <p v-else-if="!data" role="status" class="small-note">正在核对小项领奖台…</p>
  <template v-else>
   <Chart :option="chart" :height="270" :min-width="470" label="巴黎奖牌供给分解 · 987＋54＋3＝1,044" reading="四柱依次为三枚基线、双铜牌增量、并列铜牌增量与实际总量；中间两柱从前一累计高度接续增加。团体按队伍计一枚，不数成员领取的实物奖牌。" interaction="点击柱形查看对应小项 · 下方支持按项目与规则筛选" :source="'法国体育主管部门巴黎2024结果 · '+data.version+' · 不含1906'" @select="select"/>
   <div class="award-category-picks"><button v-for="item in data.categories" :key="item.id" :aria-pressed="category===item.id" @click="choose(item.id)"><span>{{item.label}}</span><strong>{{item.events}}<small>个小项</small></strong><em>{{item.extra?'+ '+item.extra+' 枚':'合计不增加'}}</em></button></div>
   <div class="reading-note"><span>读图</span><p>拳击13项、柔道15项、跆拳道8项与摔跤18项实行双铜牌制，较三枚基线增加54枚。男子单杠、女子跳高与女子双人皮艇500米的并列铜牌再增3枚；男子100米蛙泳并列银牌、无铜牌，仍为3枚结果。全场金{{data.counts.gold}}、银{{data.counts.silver}}、铜{{data.counts.bronze}}，可逐项核对。</p></div>
   <details class="method-details award-podium-details"><summary>查看具体小项领奖台与获奖代表团</summary>
   <div class="section-controls"><label class="control-group">小项类型<select :value="category" aria-label="颁奖规则类型" @change="choose(($event.target as HTMLSelectElement).value as Category)"><option value="double-bronze">双铜牌小项</option><option value="tied-bronze">并列铜牌</option><option value="tied-silver">并列银牌</option><option value="standard">一金一银一铜</option><option value="all">全部小项</option></select></label><label class="control-group">研究项目<select v-model="sport" aria-label="颁奖规则项目" @change="page=0"><option value="all">全部项目</option><option v-for="[id,label] in sports" :value="id" :key="id">{{label}}</option></select></label><button class="outline-button" @click="choose('tied-bronze','Gymnastics')">看男子单杠</button><button class="outline-button" @click="choose('double-bronze','Judo')">看柔道</button><button class="outline-button" @click="choose('tied-silver')">看两银无铜</button></div>
   <div class="award-event-grid"><article v-for="event in visible" :key="event.id" class="award-event"><small>{{event.label}} · {{event.total}} 枚结果</small><h4>{{eventName(event)}}</h4><p class="small-note" v-if="labels[event.event]">{{event.event}}</p><ul><li v-for="(row,i) in event.podium" :key="i"><span class="award-medal" :class="['gold','silver','bronze'][row.medal-1]">{{['金','银','铜'][row.medal-1]}}</span><button @click="emit('pick',{year:2024,country:row.noc,sport:event.sport});emit('jump','body-atlas')">{{names[row.noc]??row.noc}} <small>{{row.name}}</small></button></li></ul></article></div>
   <div class="journey-pagination"><span>共 {{matching.length}} 个小项 · 第 {{page+1}} / {{Math.max(1,Math.ceil(matching.length/pageSize))}} 页</span><button class="outline-button" :disabled="page===0" @click="page--">上一页</button><button class="outline-button" :disabled="(page+1)*pageSize>=matching.length" @click="page++">下一页</button></div>
   </details>
   <p v-if="data.residual" class="scope-note">另有 {{data.residual}} 枚变动需要核验，不自动归为并列。</p><p class="chart-source">每个 discipline＋event 组合为一小项；完整保留获奖结果，不按代表团去重。<a :href="data.source" target="_blank" rel="noreferrer">查看原始结果 ↗</a> · 点击获奖队可进入该队同项目身体图谱。</p>
  </template>
 </section>
</template>
