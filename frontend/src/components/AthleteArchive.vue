<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,onMounted,ref} from 'vue'
import {ArrowUpRight,Search} from 'lucide-vue-next'
import {readJson,type RecordsScope,type Selection} from '../editionLens'

interface Athlete {
  id:string;name:string;latin:string;noc:string;sport:string;tag:string;recordName:string;recordYears:number[]
  note:string;results:{year:number;result:string}[];source:{label:string;url:string}
}
const props=defineProps<{names:Record<string,string>;sports:Record<string,string>}>()
const emit=defineEmits<{pick:[selection:Selection];records:[scope:RecordsScope];jump:[id:string]}>()
const archive=ref<Athlete[]>([]),busy=ref(true),failure=ref('')
const {chosen,chosenYear}=useLensState('athlete',{chosen:'watanabe-badminton',chosenYear:2024})
const athlete=computed(()=>archive.value.find(row=>row.id===chosen.value))
onMounted(async ()=>{
  try{
    archive.value=await readJson<Athlete[]>('/api/athlete-archive')
  }catch(error){
    failure.value=(error as Error).message
  }finally{
    busy.value=false
  }
})
function select(row:Athlete){
  chosen.value=row.id
  chosenYear.value=row.results.at(-1)!.year
}
function records(row:Athlete){
  emit('records',{year:chosenYear.value,noc:row.noc,sport:row.sport,name:row.recordName,label:row.name+' · '+(props.sports[row.sport]??row.sport)})
}
function follow(row:Athlete,id:string){
  emit('pick',{year:chosenYear.value,country:row.noc,sport:row.sport})
  emit('jump',id)
}
</script>

<template>
  <section id="athlete-archive" class="atlas-module" aria-labelledby="athlete-archive-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">S6 / ATHLETE FILES</p><h3 id="athlete-archive-title">奖牌背后的运动员档案</h3></div>
      <p>经单项协会与官方赛果交叉核验的运动员样本。从同名辨析到跨届赛历，由个体轨迹回溯代表团与项目格局。</p>
    </div>
    <p v-if="failure" class="api-error" role="alert">{{failure}}</p>
    <p v-else-if="busy" class="small-note" role="status">正在读取人物档案…</p>
    <div v-else-if="athlete" class="athlete-workbench">
      <div class="route-picks athlete-index" role="group" aria-label="选择运动员档案">
        <button v-for="row in archive" :key="row.id" :aria-pressed="row.id===chosen" :class="{selected:row.id===chosen}" @click="select(row)">
          <span>{{row.name}} <small>{{row.noc}}</small></span><small>{{sports[row.sport]??row.sport}} · {{row.tag}}</small>
        </button>
      </div>
      <article class="athlete-profile" aria-live="polite">
        <p class="eyebrow">{{athlete.tag}} / {{athlete.noc}} · {{sports[athlete.sport]}}</p>
        <h4>{{athlete.name}} <span>{{athlete.latin}}</span></h4>
        <p>{{athlete.note}}</p>
        <div class="route-picks athlete-stations" role="group" aria-label="档案已核验届次">
          <button v-for="result in athlete.results" :key="result.year" :aria-pressed="chosenYear===result.year" :class="{selected:chosenYear===result.year}" @click="chosenYear=result.year">
            <strong>{{result.year}}</strong><span>{{result.result}}</span>
          </button>
        </div>
        <div class="section-controls supplement-controls">
          <button v-if="athlete.recordYears.includes(chosenYear)" class="outline-button" @click="records(athlete)"><Search :size="14"/>对照当届原始记录</button>
          <button class="outline-button" @click="follow(athlete,'country-journeys')">{{athlete.id==='alfred'?'查看首奖与成长地图':'查看代表团时间轴'}}<ArrowUpRight :size="13"/></button>
          <button class="outline-button" @click="follow(athlete,'body-atlas')">在人体图谱定位项目<ArrowUpRight :size="13"/></button>
        </div>
        <p class="story-links"><a :href="athlete.source.url" target="_blank" rel="noreferrer">{{athlete.source.label}} ↗</a></p>
      </article>
    </div>
    <p class="chart-source">仅展示逐人核验的小样本。原始姓名与player_id用于定位赛题CSV明细，跨届赛历依据所列协会与赛果资料核定。</p>
  </section>
</template>
