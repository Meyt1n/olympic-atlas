<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,nextTick,onBeforeUnmount,ref,toRefs,watch} from 'vue'
import {useObservation} from '../observation'
import {ArrowUp,ArrowUpRight,LocateFixed,Pause,Play} from 'lucide-vue-next'
import {num} from '../charts'
import {readJson,type MedalLedgerData,type RankedTeam,type Selection} from '../editionLens'

const props=defineProps<{year:number;country:string;years:number[];names:Record<string,string>;playing:boolean}>()
const emit=defineEmits<{pick:[selection:Selection];play:[]}>()
const {ledgerScope:scope,ledgerBasis:basis,ledgerMetric:metric}=toRefs(useObservation())
const {query}=useLensState('ledger',{query:''})
const ledger=ref<MedalLedgerData>(),busy=ref(true),failure=ref('')
const scrollArea=ref<HTMLElement>(),canScroll=ref(false),scrolled=ref(false)
let resize:ResizeObserver|undefined

const name=(noc:string)=>props.names[noc]??(noc==='MIX'?'早期混合代表队':noc)
const unit=computed(()=>ledger.value?.basis==='medals'?'枚':'条')
const max=computed(()=>ledger.value?.data[0]?.[ledger.value.metric]||1)
const filtered=computed(()=>{
  const term=query.value.trim().toLowerCase()
  return (ledger.value?.data??[]).filter(row=>!term||name(row.noc).toLowerCase().includes(term)||row.noc.toLowerCase().includes(term))
})
const selectedInResults=computed(()=>filtered.value.some(row=>row.noc===props.country))
const medalKinds=[{key:'gold',label:'金'},{key:'silver',label:'银'},{key:'bronze',label:'铜'}] as const
const measure=computed(()=>ledger.value?.metric==='gold'?'金牌':'合计')
function barShare(row:RankedTeam,key:'gold'|'silver'|'bronze'){
  if(ledger.value?.metric==='gold')return key==='gold'?100:0
  return row.total?100*row[key]/row.total:0
}

watch([()=>props.year,scope,basis,metric],async ([year,scope,basis,metric],_,onCleanup)=>{
  const controller=new AbortController()
  onCleanup(()=>controller.abort())
  busy.value=true
  failure.value=''
  try{
    const params=new URLSearchParams({year:String(year),scope,basis,metric})
    ledger.value=await readJson<MedalLedgerData>('/api/medal-ledger?'+params,controller.signal)
  }catch(error){
    if(!controller.signal.aborted)failure.value=(error as Error).message
  }finally{
    if(!controller.signal.aborted)busy.value=false
  }
},{immediate:true})
function updateScroll(){
  const area=scrollArea.value
  canScroll.value=!!area&&area.scrollHeight>area.clientHeight+2
  scrolled.value=!!area&&area.scrollTop>2
}
watch(scrollArea,area=>{
  resize?.disconnect()
  if(area){resize=new ResizeObserver(updateScroll);resize.observe(area)}
  updateScroll()
})
watch(filtered,async()=>{await nextTick();if(scrollArea.value)scrollArea.value.scrollTop=0;updateScroll()},{flush:'post'})
onBeforeUnmount(()=>resize?.disconnect())
function scrollTo(top:number){
  scrollArea.value?.scrollTo({top:Math.max(0,top),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function locateSelected(){
  const area=scrollArea.value,row=area?.querySelector<HTMLElement>('.ledger-current')
  if(!area||!row)return
  scrollTo(area.scrollTop+row.getBoundingClientRect().top-area.getBoundingClientRect().top-(area.clientHeight-row.offsetHeight)/2)
}

function selectTeam(noc:string){
  if(props.names[noc])emit('pick',{country:noc})
}
</script>

<template>
  <section id="medal-ledger" class="atlas-module medal-ledger" aria-labelledby="medal-ledger-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">A / MEDAL LEDGER</p><h3 id="medal-ledger-title">百年奖牌簿</h3></div>
      <p>任一届次既可独立成榜，亦可作为历史累计榜的截止节点。播放状态下，两种视图沿时间线同步推进。</p>
    </div>
    <div class="section-controls supplement-controls">
      <div class="segmented" role="group" aria-label="奖牌榜时间范围">
        <button :class="{selected:scope==='edition'}" :aria-pressed="scope==='edition'" @click="scope='edition'">当届</button>
        <button :class="{selected:scope==='cumulative'}" :aria-pressed="scope==='cumulative'" @click="scope='cumulative'">历史累计</button>
      </div>
      <label class="control-group">截至届次<select :value="year" aria-label="奖牌簿届次" @change="emit('pick',{year:Number(($event.target as HTMLSelectElement).value)})">
        <option v-for="y in years" :key="y" :value="y">{{y}}</option>
      </select></label>
      <label class="control-group">口径<select v-model="basis" aria-label="奖牌簿口径"><option value="medals">结果表 / 枚</option><option value="records">成员获奖 / 条</option></select></label>
      <label class="control-group">排序<select v-model="metric" aria-label="奖牌簿排序"><option value="total">总牌</option><option value="gold">金牌</option></select></label>
      <button class="outline-button" @click="emit('play')"><Pause v-if="playing" :size="14"/><Play v-else :size="14"/>{{playing?'暂停播放':'逐届播放'}}</button>
      <label class="control-group lens-search">找代表团<input v-model="query" type="search" placeholder="名称或 NOC" aria-label="搜索奖牌簿代表团"/></label>
    </div>
    <p v-if="failure" role="alert" class="api-error">{{failure}}</p>
    <p v-else-if="busy&&!ledger" role="status" class="small-note">正在读取奖牌簿…</p>
    <template v-else-if="ledger">
      <div class="ledger-sheet" :aria-busy="busy" :data-metric="ledger.metric">
        <div class="ledger-sheet-heading">
          <svg class="ledger-traces" viewBox="0 0 1200 180" preserveAspectRatio="none" aria-hidden="true"><path d="M-30 158 C180 195 344 9 630 60 S1015 190 1240 63"/><path d="M-30 172 C210 190 350 24 635 72 S1000 200 1240 82"/><path class="ledger-trace-moving" d="M-30 158 C180 195 344 9 630 60 S1015 190 1240 63"/></svg>
          <div class="ledger-edition"><span class="ledger-kicker">OLYMPIC ARCHIVE / MEDAL INDEX</span><h4>{{ledger.scope==='cumulative'?'1896—'+ledger.year:ledger.year+' 届'}}<span>{{ledger.scope==='cumulative'?'历史累计':'当届榜单'}}</span></h4><p class="ledger-intro">一页奖牌簿，读一段奥运史。</p></div>
          <figure class="ledger-art"><img src="/media/ledger/olympic-engraving-v1.webp" alt="铁饼、跑步与游泳运动员的奥运主题线刻版画" loading="lazy" decoding="async" width="1120" height="560"/><figcaption>AI 主题版画 · 非历史影像与统计图</figcaption></figure>
          <div class="ledger-reading"><span class="ledger-unit">{{ledger.basis==='medals'?'颁发奖牌':'成员获奖记录'}} / {{unit}}</span><p>条长对应{{measure}}<span v-if="ledger.metric==='total'"> · 三色展示金银铜构成</span><span v-if="busy" class="ledger-updating" role="status"> · 正在更新</span></p></div>
        </div>
        <div ref="scrollArea" class="table-scroll ledger-table" :tabindex="canScroll?0:undefined" role="region" aria-label="奖牌簿代表团列表" aria-describedby="ledger-scroll-help" @scroll.passive="updateScroll">
          <table role="table">
            <caption class="ledger-sr-only">{{ledger.scope==='cumulative'?'1896—'+ledger.year:ledger.year+' 届'}} · {{ledger.basis==='medals'?'颁发奖牌':'成员获奖记录'}} / {{unit}}，按{{measure}}排序，同值共享名次</caption>
            <colgroup><col class="ledger-col-rank"/><col class="ledger-col-team"/><col v-for="kind in medalKinds" :key="kind.key" class="ledger-col-medal"/><col class="ledger-col-total"/></colgroup>
            <thead role="rowgroup"><tr role="row"><th scope="col">名次</th><th scope="col">代表团<span class="ledger-column-note">点击名称选择</span></th><th v-for="kind in medalKinds" :key="kind.key" scope="col"><span class="ledger-column-kind" :class="'is-'+kind.key"><span class="ledger-column-roman" aria-hidden="true">{{kind.key}}</span>{{kind.label}}</span></th><th scope="col">合计<span class="ledger-column-unit"> / {{unit}}</span></th></tr></thead>
            <tbody :key="[ledger.scope,ledger.year,ledger.basis,ledger.metric,query].join('-')" role="rowgroup">
              <tr v-for="(row,index) in filtered" :key="row.noc" role="row" :data-noc="row.noc" :data-rank="row.rank" :style="{'--ledger-row-index':Math.min(index,7)}" :class="{'ledger-current':country===row.noc,'ledger-leading':row.rank!==null&&row.rank<=3}">
                <td class="ledger-rank-cell" role="cell"><span class="ledger-rank" :data-place="row.rank">{{row.rank??'—'}}</span></td>
                <th scope="row" class="ledger-country-cell" role="rowheader">
                  <div class="ledger-team-line"><button v-if="names[row.noc]" class="ledger-team" :aria-pressed="country===row.noc" :title="'选择'+name(row.noc)+'作为当前观察'" @click="selectTeam(row.noc)"><span>{{name(row.noc)}}</span><small>{{row.noc}}</small><ArrowUpRight class="ledger-team-arrow" :size="13" aria-hidden="true"/></button><span v-else class="ledger-team ledger-team-static"><span>{{name(row.noc)}}</span><small>{{row.noc}}</small></span><span v-if="country===row.noc" class="ledger-selected-label">当前观察</span></div>
                  <span class="ledger-bar" aria-hidden="true"><span class="ledger-bar-fill" :style="{width:(100*row[ledger.metric]/max)+'%'}"><i v-for="kind in medalKinds" :key="kind.key" :class="'is-'+kind.key" :style="{width:barShare(row,kind.key)+'%'}"></i></span></span>
                </th>
                <td v-for="kind in medalKinds" :key="kind.key" role="cell" class="ledger-medal-cell" :class="'is-'+kind.key"><span class="ledger-medal-count"><span class="ledger-mobile-kind" aria-hidden="true">{{kind.label}}</span><span>{{num(row[kind.key])}}</span></span></td>
                <td class="ledger-total-cell" role="cell"><span class="ledger-mobile-total" aria-hidden="true">合计 / {{unit}}</span><strong>{{num(row.total)}}</strong></td>
              </tr>
            </tbody>
          </table>
          <p v-if="!filtered.length" class="empty-state">当前范围内未找到匹配代表团。</p>
        </div>
      </div>
      <div class="pagination ledger-pagination">
        <span id="ledger-scroll-help" aria-live="polite">{{filtered.length}} 支代表团<span v-if="canScroll" class="ledger-scroll-hint">表内上下滚动<span class="ledger-fixed-head-hint"> · 表头固定</span></span></span>
        <button v-if="canScroll&&selectedInResults" class="outline-button" aria-label="定位当前观察代表团" @click="locateSelected"><LocateFixed :size="14"/>定位当前观察</button>
        <button v-if="canScroll" class="outline-button" :disabled="!scrolled" @click="scrollTo(0)"><ArrowUp :size="14"/>回到顶部</button>
      </div>
      <p class="chart-source">条形长度对应所选数量，同值共享名次，零值显示破折号；此处名次不等同于官方金银铜字典序排名。累计榜保留历史代表团代码，1956年合并墨尔本与斯德哥尔摩赛果。</p>
      <p class="story-links"><a :href="ledger.sources.historical" target="_blank" rel="noreferrer">1896—2020 历史奖牌表 ↗</a><a :href="ledger.sources.paris" target="_blank" rel="noreferrer">巴黎 2024 政府结果表 ↗</a></p>
    </template>
  </section>
</template>

<style src="../medal-ledger.css" scoped></style>
