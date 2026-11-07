<script setup lang="ts">
import type {PageId} from '../navigation'
defineProps<{page:PageId}>()
</script>

<template>
  <div class="page-backdrop" :data-page-background="page" aria-hidden="true" inert>
    <div class="page-backdrop__wash"></div>
    <img :key="page" class="page-backdrop__art" :src="'/media/backgrounds/'+page+'.webp'"
      alt="" decoding="async" fetchpriority="low" :draggable="false"/>
    <div class="page-backdrop__reading-light"></div>
  </div>
</template>
