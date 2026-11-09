<script setup lang="ts">
import {computed,ref,toRefs,watch} from 'vue'
import {useObservation} from '../observation'
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-vue-next'
import {num} from '../charts'
import {readJson,type LedgerScope,type MedalBasis,type MedalLedgerData,type MedalMetric,type Selection} from '../editionLens'

const props=defineProps<{year:number;country:string;years:number[];names:Record<string,string>;playing:boolean}>()
const emit=defineEmits<{pick:[selection:Selection];play:[]}>()
const {ledgerScope:scope,ledgerBasis:basis,ledgerMetric:metric}=toRefs(useObservation())
const query=ref(''),page=ref(0),ledger=ref<MedalLedgerData>(),busy=ref(true),failure=ref('')
const pageSize=8

const name=(noc:string)=>props.names[noc]??(noc==='MIX'?'早期混合代表队':noc)
const unit=computed(()=>ledger.value?.basis==='medals'?'枚':'条')
const max=computed(()=>ledger.value?.data[0]?.[ledger.value.metric]||1)
const filtered=computed(()=>{
  const term=query.value.trim().toLowerCase()
  return (ledger.value?.data??[]).filter(row=>!term||name(row.noc).toLowerCase().includes(term)||row.noc.toLowerCase().includes(term))
})
const visible=computed(()=>filtered.value.slice(page.value*pageSize,(page.value+1)*pageSize))

watch([()=>props.year,scope,basis,metric],async ([year,scope,basis,metric],_,onCleanup)=>{
  const controller=new AbortController()
  onCleanup(()=>controller.abort())
  page.value=0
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
watch(query,()=>{page.value=0})

function selectTeam(noc:string){
  if(props.names[noc])emit('pick',{country:noc})
}
</script>

<template>
  <section id="medal-ledger" class="atlas-module" aria-labelledby="medal-ledger-title">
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
      <div class="table-scroll ledger-table" :aria-busy="busy">
        <table>
          <caption>{{ledger.scope==='cumulative'?'1896—'+ledger.year:ledger.year+' 届'}} · {{ledger.basis==='medals'?'颁发奖牌':'成员获奖记录'}} / {{unit}}</caption>
          <thead><tr><th scope="col">名次</th><th scope="col">代表团</th><th scope="col">金</th><th scope="col">银</th><th scope="col">铜</th><th scope="col">合计</th></tr></thead>
          <tbody>
            <tr v-for="row in visible" :key="row.noc" :class="{'ledger-current':country===row.noc}">
              <td>{{row.rank??'—'}}</td>
              <th scope="row">
                <button v-if="names[row.noc]" class="ledger-team" @click="selectTeam(row.noc)">{{name(row.noc)}} <small>{{row.noc}}</small></button>
                <span v-else>{{name(row.noc)}} <small>{{row.noc}}</small></span>
                <span class="ledger-bar" aria-hidden="true"><i :style="{width:(100*row[ledger.metric]/max)+'%'}"></i></span>
              </th>
              <td>{{num(row.gold)}}</td><td>{{num(row.silver)}}</td><td>{{num(row.bronze)}}</td><td>{{num(row.total)}}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!visible.length" class="empty-state">当前范围内未找到匹配代表团。</p>
      </div>
      <div class="pagination">
        <span>{{filtered.length}} 支代表团 · {{filtered.length?page*pageSize+1:0}}—{{Math.min((page+1)*pageSize,filtered.length)}}</span>
        <button class="outline-button" :disabled="page===0" @click="page--"><ChevronLeft :size="14"/>上一页</button>
        <button class="outline-button" :disabled="(page+1)*pageSize>=filtered.length" @click="page++">下一页<ChevronRight :size="14"/></button>
      </div>
      <p class="chart-source">条形长度对应所选数量，同值共享名次，零值显示破折号；此处名次不等同于官方金银铜字典序排名。累计榜保留历史代表团代码，1956年合并墨尔本与斯德哥尔摩赛果。</p>
      <p class="story-links"><a :href="ledger.sources.historical" target="_blank" rel="noreferrer">1896—2020 历史奖牌表 ↗</a><a :href="ledger.sources.paris" target="_blank" rel="noreferrer">巴黎 2024 政府结果表 ↗</a></p>
    </template>
  </section>
</template>
