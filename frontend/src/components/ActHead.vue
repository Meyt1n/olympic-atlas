<script setup lang="ts">
// 一幕的开场：一句大标题 + 一行导语。样式与各模块的 .atlas-module-heading 完全相同（styles/acts.css），
// 用在滚动场景之后的「自己动手」部分，让场景与下面的操作区之间有一次明确的换气。
defineProps<{title:string;lead?:string}>()
</script>

<template>
  <div class="atlas-module-heading act-head">
    <div><h3>{{title}}</h3></div>
    <p v-if="lead">{{lead}}</p>
  </div>
</template>
