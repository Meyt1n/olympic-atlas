<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,onMounted,ref} from 'vue'
import AtlasTable from './AtlasTable.vue'
import {readJson} from '../editionLens'
interface Event{ id:string;discipline:string;event:string;resultCode:string;resultLabel:string;programmeLabel:string;programmePage:number;exception:boolean;note:string;eligibility:string;resultSource:string;programmeSource:string;eligibilitySource:string|null }
interface Audit{total:number;version:string;resultCounts:Record<string,number>;programmeCounts:Record<string,number>;programmeUrl:string;womenFactsheetUrl:string;aquaticsEligibilityUrl:string;unresolved:string;events:Event[];mappingRule:string}
const data=ref<Audit>(),error=ref('')
const {query,code,page}=useLensState('audit',{query:'',code:'O',page:0})
const pageSize=10
async function load(){error.value='';try{data.value=await readJson('/api/paris-programme-audit')}catch(e){error.value=(e as Error).message}}
onMounted(load)
const matching=computed(()=>data.value?.events.filter(e=>(code.value==='all'||e.resultCode===code.value)&&`${e.discipline} ${e.event} ${e.resultLabel}`.toLowerCase().includes(query.value.toLowerCase().trim()))??[])
const visible=computed(()=>matching.value.slice(page.value*pageSize,(page.value+1)*pageSize))
const labels:Record<string,string>={M:'男子',W:'女子',X:'混合',O:'开放'}
</script>

<template>
 <section id="gender-event-audit" class="research-addition gender-event-audit" aria-labelledby="gender-event-audit-title">
  <div class="atlas-module-heading"><div><p class="eyebrow">C / CHECK THE CLASSIFICATION</p><h3 id="gender-event-audit-title">同一个小项，为什么会有不同分类？</h3></div><p>按规则对照巴黎329项的结果代码与IOC赛程栏位，保留原字段，另列参赛资格。默认先看人工核验的7个“开放”小项。</p></div>
  <p v-if="error" role="alert" class="api-error">{{error}} <button @click="load">重试</button></p><p v-else-if="!data" role="status" class="small-note">正在读取逐项核验…</p>
  <template v-else>
   <div class="audit-comparison"><div><small>政府结果表 · 逐项去重</small><p><template v-for="(label,key) in labels" :key="key"><b>{{data.resultCounts[key]}}</b>{{label}} </template></p></div><span aria-hidden="true">↔</span><div><small>IOC逐项赛程方案 · 栏位对照</small><p><b>{{data.programmeCounts.M}}</b>男子 <b>{{data.programmeCounts.W}}</b>女子 <b>{{data.programmeCounts.MX}}</b>混合／开放</p></div></div>
   <p class="scope-note">6个马术开放小项对应赛程的“混合／开放”栏；花游团体在结果表记为O，赛程方案仍列女子栏，但世界泳联已允许每队最多2名男子。这三种描述分别回答“如何编码”“列在哪一栏”和“谁有资格参赛”。</p>
   <details class="method-details audit-details"><summary>查阅329个小项的分类与来源</summary>
    <div class="section-controls"><label class="control-group">结果表原分类<select v-model="code" aria-label="小项核验分类" @change="page=0"><option value="all">全部小项 · 329</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}} · {{data.resultCounts[key]}}</option></select></label><label class="control-group">搜索项目或小项<input v-model="query" type="search" aria-label="搜索核验小项" placeholder="如 Equestrian / Team" @input="page=0"/></label><a class="outline-button" href="/api/paris-programme-audit.csv" download>下载329项核验 CSV ↓</a></div>
    <AtlasTable title="巴黎小项分类核验" kicker="PROGRAMME / EVIDENCE" :meta="matching.length+' 个小项 · 每页10项'" :min-width="1060" note="结果代码原样保留；赛程来源标注页码。点击链接可追查，不将汇总差异强行分配到具体小项。"><table><thead><tr><th>项目 / 小项</th><th>结果表原代码</th><th>IOC赛程栏位</th><th>资格与核验说明</th><th>来源</th></tr></thead><tbody><tr v-for="event in visible" :key="event.id"><td class="table-key">{{event.discipline}}<small class="audit-event-label">{{event.event}}</small></td><td>{{event.resultCode}} · {{event.resultLabel}}</td><td>{{event.programmeLabel}}<small class="audit-event-label">第{{event.programmePage}}页</small></td><td>{{event.note}}<small class="audit-event-label">{{event.eligibility}}</small></td><td class="audit-source"><a :href="event.resultSource" target="_blank" rel="noreferrer">结果 ↗</a><a :href="event.programmeSource+'#page='+event.programmePage" target="_blank" rel="noreferrer">赛程 ↗</a><a v-if="event.eligibilitySource" :href="event.eligibilitySource" target="_blank" rel="noreferrer">资格规则 ↗</a></td></tr><tr v-if="!matching.length"><td colspan="5">没有匹配的小项，请调整分类或关键词。</td></tr></tbody></table></AtlasTable>
    <div class="table-pagination"><span aria-live="polite">{{matching.length? page*pageSize+1:0}}–{{Math.min((page+1)*pageSize,matching.length)}} / {{matching.length}} 项</span><button class="outline-button" :disabled="page===0" @click="page--">上一页</button><button class="outline-button" :disabled="(page+1)*pageSize>=matching.length" @click="page++">下一页</button></div>
   </details>
   <p class="first-medal-notes">{{data.unresolved}}</p>
   <p class="story-links"><a :href="data.programmeUrl" target="_blank" rel="noreferrer">IOC 巴黎逐项赛程 ↗</a><a :href="data.womenFactsheetUrl" target="_blank" rel="noreferrer">IOC 女性资料正文与附表 ↗</a><a :href="data.aquaticsEligibilityUrl" target="_blank" rel="noreferrer">世界泳联资格规则 ↗</a></p>
  </template>
 </section>
</template>
