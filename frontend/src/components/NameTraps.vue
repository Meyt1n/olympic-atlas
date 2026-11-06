<script setup lang="ts">
import {computed} from 'vue'
import {colors,nameOf} from '../charts'

interface NameCase{name:string;noc:string;editions:number;first:number;last:number;span:number;sports:string[];medalRows:number;verdict:string}
interface NameSuspect{name:string;noc:string;editions:number;first:number;last:number;span:number;sports:string[]}
const props=defineProps<{d:any}>()
const traps=computed(()=>props.d?.nameTraps??{impossibleCount:0,impossibleEditions8:0,suspects:[],cases:[]})
const cases=computed<NameCase[]>(()=>traps.value.cases??[])
const suspects=computed<NameSuspect[]>(()=>traps.value.suspects??[])
const cname=(noc:string)=>nameOf(props.d,noc)

const verdictLabel:Record<string,{text:string;cls:string}>= {
  'likely-merged':{text:'不可能是同一人：跨度超出人类运动寿命，是多人被姓名合并',cls:'merged'},
  'plausible':{text:'跨届连续、项目单一，可经独立来源核验为真实运动员',cls:'plausible'},
}
</script>

<template>
  <section id="name-traps" class="atlas-module name-traps" aria-labelledby="traps-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">NAME TRAPS / 姓名陷阱</p><h3 id="traps-title">"百岁运动员" John Jr.，和真正的十届元老。</h3></div>
      <p>按「姓名＋NOC」追踪个人，会撞上 {{traps.impossibleCount}} 个跨度超过 40 年的"不可能的一人"。跨度检验不能替代核验，但足以拦下最离谱的合并。</p>
    </div>
    <div class="trap-cards">
      <article v-for="c in cases" :key="c.name+c.noc" class="trap-card" :class="verdictLabel[c.verdict]?.cls">
        <header><h4>{{c.name}} <small>{{cname(c.noc)}} · {{c.noc}}</small></h4><span class="trap-verdict">{{verdictLabel[c.verdict]?.cls==='merged'?'多人合并':'可核验'}}</span></header>
        <div class="trap-stats">
          <div><b>{{c.editions}}</b><span>届</span></div>
          <div><b>{{c.first}}–{{c.last}}</b><span>{{c.span}} 年</span></div>
          <div><b>{{c.sports.length===1?'单一项目':c.sports.length+' 个项目'}}</b><span>{{c.sports.slice(0,2).join('、')}}</span></div>
        </div>
        <p class="trap-note">{{verdictLabel[c.verdict]?.text}}</p>
        <p class="small-note">{{verdictLabel[c.verdict]?.cls==='merged'
          ? `${c.first} 到 ${c.last} 相距 ${c.span} 年，射击与帆船两个大项——这是多位 John 的记录被同一姓名吸收。`
          : c.name==='Ian Millar'
            ? '1972–2012 连续十届马术（1980 因加拿大抵制莫斯科缺席，与史实一致），2008 年北京获团体银牌；独立来源可核验为同一人。'
            : `跨度本身正常，但 ${c.editions} 届 ${c.medalRows} 行奖牌全部来自游泳——这正是被截断的 Michael Phelps（详见人物档案）。姓名陷阱不止"超长跨度"一种。`}}</p>
      </article>
    </div>
    <details class="data-details">
      <summary>跨度超限的其他高届数候选 <span>{{suspects.length}} 例</span></summary>
      <div class="table-scroll"><table>
        <thead><tr><th>姓名</th><th>NOC</th><th>届数</th><th>跨度</th><th>涉及项目</th><th>判定</th></tr></thead>
        <tbody><tr v-for="s in suspects" :key="s.name+s.noc">
          <td>{{s.name}}</td><td>{{cname(s.noc)}} <small>{{s.noc}}</small></td><td>{{s.editions}}</td><td>{{s.first}}–{{s.last}}（{{s.span}}年）</td><td>{{s.sports.join('、')}}</td><td class="merged-tag">多人合并候选</td>
        </tr></tbody>
      </table></div>
    </details>
    <p class="chart-source">跨度 = 同「Name＋NOC」组内最大年份 − 最小年份 · 判定阈值 40 年（大于人类运动生涯可行上限）· {{traps.impossibleCount}} 个超限姓名中 {{traps.impossibleEditions8}} 个跨 8 届以上 · 该检验只用于排除，不用于确认身份；确认依赖逐人核验（见人物档案）</p>
  </section>
</template>
