<script setup lang="ts">
// 水彩纸底：日场/夜场两层晕染 + 纸纹。夜场层的透明度跟随 --tone（首页「反转」一幕里由脚本写入），其余页面恒为日场。
defineProps<{page?:string}>()
</script>

<template>
  <div class="backdrop" aria-hidden="true" inert>
    <div class="wash wash-day"></div>
    <div class="wash wash-night"></div>
    <div class="grain"></div>
  </div>
</template>
