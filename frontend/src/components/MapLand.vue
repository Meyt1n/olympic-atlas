<script setup lang="ts">
// 地图的陆地。素材 olympic-map-land.svg（Natural Earth 1:110m）是浅灰绿的，直接贴上去在夜色里是一大块亮斑；
// 这里把它当 SVG 蒙版用，填色走令牌 --map-land（夜色里是比底色略亮的石板蓝，纸色主题里是浅灰褐），跟着主题走。
// 放在一个 <svg viewBox="0 0 720 360"> 里面用（奖牌地图、首奖之路地图共用）。
import {useId} from 'vue'
const id=useId()+'-land'
</script>

<template>
  <defs><mask :id="id" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="360"><image href="/media/olympic-map-land.svg" width="720" height="360"/></mask></defs>
  <rect class="map-land" x="0" y="0" width="720" height="360" :mask="'url(#'+id+')'"/>
</template>
