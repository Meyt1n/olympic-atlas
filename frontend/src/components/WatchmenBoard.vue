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
      <div><p class="eyebrow">THE LONG WAIT / 守望者</p><h3 id="watchmen-title">有的代表团，等一枚奖牌等了一百年。</h3></div>
      <p>首奖之后未必一直有奖。这里列出截至巴黎仍每届到场、但距离上一枚奖牌最久的代表团——缺席不按失败计，只在场时间才算守望。</p>
    </div>
    <p v-if="!rows.length" class="empty-state">当前快照没有守望者结果。</p>
    <template v-else>
      <div class="watchmen-list">
        <button v-for="r in rows" :key="r.noc" class="watchman-row" @click="emit('pick',{country:r.noc})">
          <span class="watchman-name">{{cname(r.noc)}} <small>{{r.noc}}</small></span>
          <span class="watchman-last"><b>{{r.lastMedalYear}}</b> 最后一次获奖</span>
          <span class="watchman-bar" :title="`空窗 ${r.gapEditions} 届，其中 ${r.attendedInGap} 届仍在参赛`">
            <i class="gap" :style="{width:barWidth(r)+'%'}"></i>
            <i class="attended" :style="{width:attWidth(r)+'%'}"></i>
          </span>
          <span class="watchman-gap"><b>{{r.gapEditions}}</b> 届无奖<br/><small>其中 {{r.attendedInGap}} 届在场</small></span>
        </button>
      </div>
      <p class="scope-note">摩纳哥 1924 年后 {{rows[0]?.gapEditions}} 届无奖、其中 {{rows[0]?.attendedInGap}} 届仍在派队参赛；卢森堡每一届空窗都有参赛记录。点击行查看该队完整时间轴。空窗届数按实际举办届次计算（不含 1906）；"在场"指该届有课程参赛记录。</p>
      <p class="chart-source">曾获奖（历史奖牌表或课程记录）且巴黎 2024 仍参赛的代表团 · 按空窗届数排序取前十二 · 不含从未获奖的代表团（见首奖时间轴的"至今未获奖"筛选）</p>
    </template>
  </section>
</template>
