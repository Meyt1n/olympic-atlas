<script setup lang="ts">
import {computed} from 'vue'
import {nameOf,num} from '../charts'
import type {Selection} from '../editionLens'

interface Watchman{noc:string;lastMedalYear:number;gapEditions:number;attendedInGap:number}
const props=defineProps<{d:any}>()
const emit=defineEmits<{pick:[value:Selection]}>()
const rows=computed<Watchman[]>(()=>props.d?.watchlist??[])
const cname=(noc:string)=>nameOf(props.d,noc)
const maxGap=computed(()=>Math.max(1,...rows.value.map(r=>r.gapEditions)))

function barWidth(r:Watchman){return r.gapEditions/maxGap.value*100}
function attWidth(r:Watchman){return r.attendedInGap/maxGap.value*100}
</script>

<template>
  <section id="watchmen-board" class="atlas-module watchmen-board" aria-labelledby="watchmen-title">
    <div class="atlas-module-heading">
      <div><p class="eyebrow">THE LONG WAIT / 漫长守望</p><h3 id="watchmen-title">跨越世纪的领奖台守望</h3></div>
      <p>列出历史曾获奖、巴黎2024仍有参赛记录且距上一枚奖牌间隔最久的十二支代表团。按实际举办的空窗届数排序，同时列出期间实际参赛届数；缺席与参赛无奖分别阅读。</p>
    </div>
    <p v-if="!rows.length" class="empty-state">当前快照未包含守望者数据。</p>
    <template v-else>
      <div class="watchmen-list">
        <button v-for="r in rows" :key="r.noc" class="watchman-row" @click="emit('pick',{country:r.noc})">
          <span class="watchman-name">{{cname(r.noc)}} <small>{{r.noc}}</small></span>
          <span class="watchman-last"><b>{{r.lastMedalYear}}</b> 末次获奖</span>
          <span class="watchman-bar" :title="`空窗 ${r.gapEditions} 届，其中 ${r.attendedInGap} 届仍在参赛`">
            <i class="gap" :style="{width:barWidth(r)+'%'}"></i>
            <i class="attended" :style="{width:attWidth(r)+'%'}"></i>
          </span>
          <span class="watchman-gap"><b>{{r.gapEditions}}</b> 届无奖<br/><small>其中 {{r.attendedInGap}} 届在场</small></span>
        </button>
      </div>
      <p class="scope-note">摩纳哥1924年后{{rows[0]?.gapEditions}}届未见获奖、其中{{rows[0]?.attendedInGap}}届有参赛记录；卢森堡在其每一届空窗均有记录。历史获奖含源数据保留的艺术竞赛，不等同于当代官方奖牌榜口径。空窗按实际举办届次计算（排除1906），「在场」指有CSV参赛记录。点击条目查看完整时间轴。</p>
      <p class="chart-source">统计范围：历史曾获奖且巴黎2024仍参赛的代表团 · 按空窗届数降序取前十二名（历史零奖牌代表团详见上方时间轴图集筛选）</p>
    </template>
  </section>
</template>
