<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,nextTick,onMounted,ref,watch} from 'vue'
import AtlasTable from './AtlasTable.vue'
import {readJson} from '../editionLens'
interface Event{ id:string;discipline:string;event:string;resultCode:string;resultLabel:string;programmeLabel:string;programmePage:number;exception:boolean;note:string;eligibility:string;resultSource:string;programmeSource:string;eligibilitySource:string|null }
interface Audit{total:number;version:string;resultCounts:Record<string,number>;programmeCounts:Record<string,number>;programmeUrl:string;womenFactsheetUrl:string;aquaticsEligibilityUrl:string;unresolved:string;events:Event[];mappingRule:string}
const data=ref<Audit>(),error=ref('')
const {query,code}=useLensState('audit',{query:'',code:'O',page:0})
const register=ref<InstanceType<typeof AtlasTable>>()
async function load(){error.value='';try{data.value=await readJson('/api/paris-programme-audit')}catch(e){error.value=(e as Error).message}}
onMounted(load)
const matching=computed(()=>data.value?.events.filter(e=>(code.value==='all'||e.resultCode===code.value)&&`${e.discipline} ${disciplineNames[e.discipline]??''} ${e.event} ${eventNames[e.event]??''} ${e.resultLabel}`.toLowerCase().includes(query.value.toLowerCase().trim()))??[])
const labels:Record<string,string>={M:'男子',W:'女子',X:'混合',O:'开放'}
const disciplineNames:Record<string,string>={'Artistic Swimming':'花样游泳',Equestrian:'马术'}
const eventNames:Record<string,string>={Team:'团体',Duet:'双人','Dressage Individual':'盛装舞步 · 个人','Dressage Team':'盛装舞步 · 团体','Eventing Individual':'三项赛 · 个人','Eventing Team':'三项赛 · 团体','Jumping Individual':'场地障碍 · 个人','Jumping Team':'场地障碍 · 团体'}
function eligibility(event:Event){
 if(event.discipline==='Artistic Swimming'&&event.resultCode==='O')return '团体每队最多2名男子。'
 if(event.discipline==='Equestrian')return '男女同场竞技，个人和团体均向男女运动员开放。'
 return ({M:'男子小项。',W:'女子小项。',X:'混合小项，按项目规则组队。'} as Record<string,string>)[event.resultCode]??event.eligibility.split('；')[0].replace(/。$/,'')+'。'
}
watch([query,code],async()=>{await nextTick();register.value?.scrollToStart()})
</script>

<template>
 <section id="gender-event-audit" class="research-addition gender-event-audit" aria-labelledby="gender-event-audit-title">
  <div class="atlas-module-heading"><div><p class="eyebrow">C / THE EVENT REGISTER</p><h3 id="gender-event-audit-title">同一个小项，为什么会有不同分类？</h3></div><p>对照巴黎329个小项的赛果分类、赛程栏位与参赛资格。</p></div>
  <p v-if="error" role="alert" class="api-error">{{error}} <button @click="load">重试</button></p><p v-else-if="!data" role="status" class="small-note">正在读取逐项核验…</p>
  <template v-else>
   <div class="audit-comparison"><div><small>政府结果表 · 逐项去重</small><p><template v-for="(label,key) in labels" :key="key"><b>{{data.resultCounts[key]}}</b>{{label}} </template></p></div><span aria-hidden="true">↔</span><div><small>IOC逐项赛程方案 · 栏位对照</small><p><b>{{data.programmeCounts.M}}</b>男子 <b>{{data.programmeCounts.W}}</b>女子 <b>{{data.programmeCounts.MX}}</b>混合／开放</p></div></div>
   <p class="scope-note">7个开放小项中，6个马术小项列入赛程的“混合／开放”栏，花样游泳团体列入女子栏。</p>
   <details class="method-details audit-details"><summary>查阅329个小项的分类与来源</summary>
    <div class="section-controls"><label class="control-group">结果表原分类<select v-model="code" aria-label="小项核验分类"><option value="all">全部小项 · 329</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}} · {{data.resultCounts[key]}}</option></select></label><label class="control-group">搜索项目或小项<input v-model="query" type="search" aria-label="搜索核验小项" placeholder="如 Equestrian / Team"/></label><a class="outline-button" href="/api/paris-programme-audit.csv" download>下载329项核验 CSV ↓</a></div>
    <div class="audit-category-strip" aria-label="巴黎小项结果分类总览"><button v-for="(label,key) in labels" :key="key" type="button" :data-code="key" :aria-pressed="code===key" @click="code=key"><span>{{key}}</span><strong>{{label}}</strong><b>{{data.resultCounts[key]}}</b><small>项</small></button></div>
    <AtlasTable ref="register" class="programme-register" title="巴黎小项分类核验" kicker="PARIS 2024 / EVENT REGISTER" :meta="matching.length+' 个小项'" :min-width="980" art-src="/media/chart-emblems/programme.webp" hide-footer>
     <table><thead><tr><th>项目 / 小项</th><th>赛果分类</th><th>IOC赛程栏位</th><th>参赛资格</th><th>来源</th></tr></thead><tbody>
      <tr v-for="event in matching" :key="event.id" :data-code="event.resultCode">
       <td class="table-key"><span class="audit-discipline">{{disciplineNames[event.discipline]??event.discipline}}</span><strong class="audit-event-title">{{eventNames[event.event]??event.event}}</strong><small class="audit-event-label">{{event.discipline}} · {{event.event}}</small></td>
       <td><span class="audit-code-badge" :data-code="event.resultCode"><b>{{event.resultCode}}</b>{{event.resultLabel}}</span></td>
       <td><span class="audit-programme-label">{{event.programmeLabel}}</span><small class="audit-event-label">赛程第{{event.programmePage}}页</small></td>
       <td class="audit-eligibility">{{eligibility(event)}}</td>
       <td class="audit-source"><a :href="event.resultSource" target="_blank" rel="noreferrer">赛果 ↗</a><a :href="event.programmeSource+'#page='+event.programmePage" target="_blank" rel="noreferrer">赛程 ↗</a><a v-if="event.eligibilitySource" :href="event.eligibilitySource" target="_blank" rel="noreferrer">资格 ↗</a></td>
      </tr>
      <tr v-if="!matching.length"><td colspan="5">没有匹配的小项，请调整分类或关键词。</td></tr>
     </tbody></table>
    </AtlasTable>
   </details>
   <p class="story-links"><a :href="data.programmeUrl" target="_blank" rel="noreferrer">IOC 巴黎逐项赛程 ↗</a><a :href="data.womenFactsheetUrl" target="_blank" rel="noreferrer">IOC 女性资料正文与附表 ↗</a><a :href="data.aquaticsEligibilityUrl" target="_blank" rel="noreferrer">世界泳联资格规则 ↗</a></p>
  </template>
 </section>
</template>
