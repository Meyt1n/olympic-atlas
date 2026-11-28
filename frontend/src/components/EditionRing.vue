<script setup lang="ts">
// 小年轮：首屏那圈三十届年轮的缩影，放在章节页眉里当标记。
// 每一圈是一届，圈上的点是到场的代表团（金色 = 带走了奖牌）；当前的全局届次那一圈用锈红描出，换届次时描边滑过去。
// 点阵与首屏的大年轮是同一份（home/ringGlyph.ts）。读数文字在 ChapterHead 里，这里只画图。
import {computed} from 'vue'
import type {Edition} from '../home/data'
import {glyphOf,ringRadius} from '../home/ringGlyph'
const props=defineProps<{editions:Edition[];year:number}>()
const glyph=computed(()=>glyphOf(props.editions))
const at=computed(()=>{const i=props.editions.findIndex(e=>e.year===props.year);return i<0?props.editions.length-1:i})
const radius=computed(()=>ringRadius(glyph.value,at.value))
</script>

<template>
  <svg class="edition-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path class="er-grey" :d="glyph.grey"/>
    <path class="er-gold" :d="glyph.gold"/>
    <circle class="er-on" cx="50" cy="50" :r="radius"/>
  </svg>
</template>
