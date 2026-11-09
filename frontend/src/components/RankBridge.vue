<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {ArrowRight,ArrowUpRight,Search} from 'lucide-vue-next'
import Chart from './Chart.vue'
import {colors,num} from '../charts'
import {readJson,type MedalGroup,type MedalLedgerData,type MedalMetric,type RankedTeam,type RecordsScope,type Selection} from '../editionLens'

const props=defineProps<{country:string;sport:string;names:Record<string,string>;sports:Record<string,string>}>()
const emit=defineEmits<{pick:[selection:Selection];records:[scope:RecordsScope];jump:[id:string]}>()
const metric=defineModel<MedalMetric>({required:true})
const bridge=ref<{record:RankedTeam;medal:RankedTeam}[]>([])
const groups=ref<MedalGroup[]>([]),rankError=ref(''),groupError=ref(''),rankBusy=ref(true),groupBusy=ref(false)
const parisSource=ref('')
const cname=(noc:string)=>props.names[noc]??noc
const sname=(sport:string)=>props.sports[sport]??sport
const pair=computed(()=>bridge.value.find(pair=>pair.record.noc===props.country))
const teams=computed(()=>bridge.value.map(pair=>pair.record.noc).sort((a,b)=>cname(a).localeCompare(cname(b),'zh-CN')))
const selectedGroup=computed(()=>groups.value.find(group=>group.sport===props.sport))
const visibleGroups=computed(()=>[...groups.value]
  .filter(group=>group.records[metric.value]||group.medals[metric.value]||group.sport===props.sport)
  .sort((a,b)=>b.records[metric.value]-a.records[metric.value]||b.medals[metric.value]-a.medals[metric.value]))
const rankText=(rank:number|null)=>rank===null?'无名次':'第 '+rank+' 名'

watch(metric,async (value,_,onCleanup)=>{
  const controller=new AbortController()
  onCleanup(()=>controller.abort())
  rankBusy.value=true
  rankError.value=''
  try{
    const [records,medals]=await Promise.all(['records','medals'].map(basis=>readJson<MedalLedgerData>(
      '/api/medal-ledger?year=2024&scope=edition&metric='+value+'&basis='+basis,controller.signal)))
    const index=new Map(medals.data.map(row=>[row.noc,row]))
    bridge.value=records.data.flatMap(record=>{
      const medal=index.get(record.noc)
      return medal?[{record,medal}]:[]
    })
    parisSource.value=medals.sources.paris
  }catch(error){
    if(!controller.signal.aborted)rankError.value=(error as Error).message
  }finally{
    if(!controller.signal.aborted)rankBusy.value=false
  }
},{immediate:true})
watch(()=>pair.value?.record.noc,async (noc,_,onCleanup)=>{
  groups.value=[]
  groupError.value=''
  groupBusy.value=Boolean(noc)
  if(!noc)return
  const controller=new AbortController()
  onCleanup(()=>controller.abort())
  try{
    groups.value=(await readJson<{data:MedalGroup[]}>('/api/paris-medal-groups?noc='+noc,controller.signal)).data
  }catch(error){
    if(!controller.signal.aborted)groupError.value=(error as Error).message
  }finally{
    if(!controller.signal.aborted)groupBusy.value=false
  }
},{immediate:true})

const bridgePlot=computed(()=>{
  const rows=bridge.value.filter(({record,medal})=>record.noc===props.country||(record.rank!==null&&record.rank<=8)||(medal.rank!==null&&medal.rank<=8))
  rows.sort((a,b)=>Number(a.record.noc===props.country)-Number(b.record.noc===props.country))
  const label=metric.value==='gold'?'金牌':'奖牌'
  const topRank=Math.max(8,...rows.flatMap(({record,medal})=>[record.rank??0,medal.rank??0]))
  return {
    grid:{left:16,right:22,top:20,bottom:44,containLabel:true},
    tooltip:{trigger:'item',renderMode:'richText',formatter:(p:{seriesIndex:number;dataIndex:number})=>{
      const row=rows[p.seriesIndex]
      if(!row)return ''
      const left=p.dataIndex===0, data=left?row.record:row.medal
      return cname(data.noc)+' · '+label+'\n'+num(data[metric.value])+(left?' 条':' 枚')+' · '+rankText(data.rank)
    }},
    xAxis:{type:'category',data:['课程记录 / 条','政府结果 / 枚'],axisLabel:{interval:0},axisTick:{show:false}},
    yAxis:{type:'value',inverse:true,min:1,max:topRank,splitNumber:4,minInterval:1,
      axisLabel:{formatter:'第 {value}'},splitLine:{lineStyle:{color:'#e0e4dc'}}},
    series:rows.map(({record,medal})=>{
      const selected=record.noc===props.country
      const color=selected?colors[1]:'#7f9aa1'
      return {
        type:'line',name:cname(record.noc),noc:record.noc,data:[record.rank,medal.rank],
        symbolSize:selected?10:6,showSymbol:true,itemStyle:{color,opacity:selected?1:.75},
        lineStyle:{color,width:selected?3:1.4,opacity:selected?1:.46},z:selected?5:2,
        emphasis:{lineStyle:{width:3,opacity:1}},
        label:{show:selected,position:'top',formatter:(p:{value:number})=>record.noc+' · '+p.value,fontSize:11},
      }
    }),
  }
})
function pickTeam(country:string){emit('pick',{country,year:2024})}
function pickLine(point:{seriesName?:string}){
  const series=bridgePlot.value.series.find(row=>row.name===point.seriesName)
  if(series)pickTeam(series.noc)
}
function pickGroup(sport:string){emit('pick',{year:2024,sport})}
function inspect(){
  if(!selectedGroup.value)return
  emit('records',{
    year:2024,noc:props.country,sport:props.sport,medal:metric.value==='gold'?'Gold':'awarded',
    label:cname(props.country)+' · '+sname(props.sport)+' · '+(metric.value==='gold'?'金牌':'全部获奖')+'记录',
  })
}
</script>

<template>
  <section id="rank-bridge" class="atlas-module rank-bridge" aria-labelledby="rank-bridge-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">S2 / CHANGE THE UNIT</p><h3 id="rank-bridge-title">荷兰的名次为何随口径改变？</h3></div>
      <p>巴黎2024，荷兰有67条成员金牌记录，按此口径列第3；改数金牌枚数，15枚列第6。连接同一代表团在两种口径下的位置，再按项目查看差异。</p>
    </div>
    <div class="section-controls supplement-controls">
      <div class="segmented" role="group" aria-label="巴黎排名连线指标">
        <button :class="{selected:metric==='gold'}" :aria-pressed="metric==='gold'" @click="metric='gold'">金牌</button>
        <button :class="{selected:metric==='total'}" :aria-pressed="metric==='total'" @click="metric='total'">总牌</button>
      </div>
      <label class="control-group">巴黎代表团<select :value="pair?.record.noc??''" aria-label="巴黎排名连线代表团" @change="pickTeam(($event.target as HTMLSelectElement).value)">
        <option disabled value="">选择巴黎代表团</option><option v-for="noc in teams" :key="noc" :value="noc">{{cname(noc)}} · {{noc}}</option>
      </select></label>
      <button class="outline-button" @click="metric='gold';emit('pick',{year:2024,country:'NED',sport:'Hockey'})">定位荷兰曲棍球</button>
    </div>
    <p v-if="rankError" class="api-error" role="alert">{{rankError}}</p>
    <p v-else-if="rankBusy" class="small-note" role="status">正在对照巴黎名次…</p>
    <template v-else>
      <div class="bridge-workbench">
        <Chart reading="固定巴黎 2024。斜线连接同一代表团在两种统计口径下的排名，位置越靠上名次越高，橙线为当前选中队伍。" interaction="点击连线或下拉框选择代表团，展开下方项目明细" :option="bridgePlot" label="同一代表团在两种口径下的名次位移" :height="280" source="任一口径前八名及当前所选队伍 · 各按所选数量降序，同值共享名次，零值无名次" @select="pickLine"/>
        <div v-if="pair" class="bridge-readout">
          <p class="eyebrow">PARIS / {{pair.record.noc}}</p>
          <h4>{{cname(pair.record.noc)}}</h4>
          <div class="bridge-numbers" aria-live="polite">
            <div><strong>{{pair.record[metric]}}<small>条</small></strong><span>{{rankText(pair.record.rank)}}</span></div>
            <ArrowRight :size="18"/>
            <div><strong>{{pair.medal[metric]}}<small>枚</small></strong><span>{{rankText(pair.medal.rank)}}</span></div>
          </div>
          <p v-if="pair.record.noc==='NED'">荷兰男、女曲棍球队双双夺金，奖牌榜计2枚金牌；而运动员明细表为每位出场队员建档，共记入35条金牌记录。</p>
          <p v-else>按项目对照两种计数。成员数、并列结果、字段粒度与来源覆盖缺口都可能影响两表差异。</p>
          <button v-if="names[pair.record.noc]" class="outline-button" @click="emit('pick',{year:2024});emit('jump','body-atlas')">进入该代表团身体图谱<ArrowUpRight :size="14"/></button>
        </div>
        <p v-else class="bridge-readout">当前代表团未出现在巴黎2024快照中，请从上方下拉菜单选择206支当届参赛队伍。</p>
      </div>
      <div v-if="pair" class="bridge-projects">
        <div class="section-controls supplement-controls"><h4>拆解至项目</h4><button v-if="selectedGroup?.records[metric]" class="outline-button" @click="inspect"><Search :size="14"/>查看{{sname(sport)}}原始获奖记录</button></div>
        <p v-if="groupError" class="api-error" role="alert">{{groupError}}</p>
        <p v-else-if="groupBusy" class="small-note" role="status">正在展开项目…</p>
        <div v-else-if="visibleGroups.length" class="route-picks bridge-group-list">
          <button v-for="group in visibleGroups" :key="group.sport" :aria-pressed="group.sport===sport" :class="{selected:group.sport===sport}" @click="pickGroup(group.sport)">
            <span>{{sname(group.sport)}}</span><strong>{{group.records[metric]}} 条 <i>→</i> {{group.medals[metric]}} 枚</strong>
          </button>
        </div>
        <p v-else class="small-note">该代表团在当前指标下无获奖项目。</p>
      </div>
      <p class="story-links"><a :href="parisSource" target="_blank" rel="noreferrer">法国体育主管部门巴黎结果 ↗</a></p>
    </template>
  </section>
</template>
