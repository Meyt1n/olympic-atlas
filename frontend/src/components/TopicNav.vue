<script setup lang="ts">
import type {AtlasPage} from '../navigation'
defineProps<{page:AtlasPage;topic:string;href:(topic:string)=>string}>()
const emit=defineEmits<{pick:[topic:string]}>()
</script>
<template>
 <div class="topic-navigation">
  <nav :aria-label="page.label+'内容分类'"><a v-for="item in page.topics" :key="item.id" :href="href(item.id)" :aria-current="topic===item.id?'page':undefined" @click.prevent="emit('pick',item.id)">{{item.label}}</a></nav>
  <p>{{page.topics.find(item=>item.id===topic)?.description}}</p>
 </div>
</template>
