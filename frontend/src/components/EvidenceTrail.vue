<script setup lang="ts">
import {useLensState} from '../observation'
import {computed,ref} from 'vue'
import {ArrowRight,Search} from 'lucide-vue-next'
import type {EditionData,RecordsScope} from '../editionLens'
import type {VenueStory} from '../olympicStories'

const props=defineProps<{data:EditionData;venues?:VenueStory[]}>()
const emit=defineEmits<{records:[scope:RecordsScope];jump:[id:string]}>()
const {active}=useLensState('evidence',{active:'event'})
const cases=computed(()=>{
  const paris=props.data.editions.at(-1)!
  const surfing=props.venues?.find(venue=>venue.year===2024&&venue.sport==='Surfing')
  return [
    {
      id:'event',title:'小项字段被泛化',
      rule:'标记 Men、Women 等缺少小项名称的 Event 值，并保留原字段。',
      example:'巴黎曲棍球的 415 行只用 Men 和 Women 两种 Event 文本；其他项目也使用相同的标签。',
      impact:'全届 '+paris.eventLabels+' 种 Event 文本与 IOC '+paris.events+' 个正式小项需要分别读。'+paris.genericRows.toLocaleString('zh-CN')+' 条泛化记录仍用于参赛统计。',
      scope:{year:2024,label:'巴黎曲棍球 · 泛化小项',sport:'Hockey',issue:'generic'} as RecordsScope,
      link:'programme-lens',source:props.data.sources.programme.url,sourceLabel:'IOC 赛程附表',
    },
    {
      id:'venue',title:'主办城与赛场分开',
      rule:'用项目级赛场资料核对 City，保留源字段以便追溯。',
      example:'巴黎冲浪的 '+(surfing?.records??48)+' 条记录中，City 写的是 Paris；比赛在塔希提的 Teahupo’o 举行。',
      impact:'画实际赛场地图时将这些参赛记录归到塔希提。届次仍归巴黎 2024。',
      scope:{year:2024,label:'巴黎冲浪 · City 字段',sport:'Surfing',recordCity:'Paris'},
      link:'venue-atlas',source:surfing?.source??'https://www.olympics.com/ioc/news/ioc-executive-board-approves-paris-2024-venue-proposal',sourceLabel:'IOC 塔希提场地公告',
    },
    {
      id:'person',title:'同名运动员拆开核验',
      rule:'将代表团、届次、项目与协会档案一起核对身份。',
      example:'日本的两条 Yuta Watanabe 记录，一条在羽毛球，一条在篮球。原始 player_id 分别是 1541614 和 1901954。',
      impact:'按字符串分组会只数到 1 人。与赛果和名单核对后，这组样本应保留 2 位运动员，羽毛球铜牌归渡边勇大。',
      scope:{year:2024,label:'日本 · 同名 Yuta Watanabe',noc:'JPN',name:'Yuta Watanabe'},
      link:'athlete-archive',source:'https://www.olympics.com/ioc/news/olympics-badminton-history-winners-debut-barcelona-1992',sourceLabel:'IOC 羽毛球赛果',
    },
  ]
})
const selected=computed(()=>cases.value.find(item=>item.id===active.value)!)
</script>

<template>
  <section id="evidence-trail" class="atlas-module" aria-labelledby="evidence-trail-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">DATA AUDIT / FOLLOW THE ROW</p><h3 id="evidence-trail-title">一条规则怎样改变读图结果？</h3></div>
      <p>从三个会影响结论的字段入手。每个案例都可以打开对应的原始行，再回到用到这个字段的图。</p>
    </div>
    <div class="section-controls supplement-controls"><div class="segmented" role="group" aria-label="数据体检证据案例">
      <button v-for="item in cases" :key="item.id" :aria-pressed="item.id===active" :class="{selected:item.id===active}" @click="active=item.id">{{item.title}}</button>
    </div></div>
    <ol class="evidence-steps" aria-live="polite">
      <li><span>01 / 检查规则</span><p>{{selected.rule}}</p></li>
      <li><span>02 / 原始记录</span><p>{{selected.example}}</p><button class="outline-button" @click="emit('records',selected.scope)"><Search :size="14"/>打开原始行</button></li>
      <li><span>03 / 统计变化</span><p>{{selected.impact}}</p><button class="outline-button" @click="emit('jump',selected.link)">看对应图表<ArrowRight :size="13"/></button></li>
    </ol>
    <p class="story-links"><a :href="selected.source" target="_blank" rel="noreferrer">{{selected.sourceLabel}} ↗</a><a v-if="active==='person'" href="https://www.fiba.basketball/en/events/mens-olympic-basketball-tournament-paris-2024/teams/japan/205382-yuta-watanabe" target="_blank" rel="noreferrer">FIBA 日本男篮档案 ↗</a></p>
  </section>
</template>
