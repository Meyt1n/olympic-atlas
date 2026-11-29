<script setup lang="ts">
import {nextTick,onBeforeUnmount,onMounted,ref,watch} from 'vue'
import {ChevronLeft,ChevronRight,ScrollText} from 'lucide-vue-next'
import type {AtlasPage} from '../navigation'
import {evidence,toggleEvidence} from '../evidence'
const props=defineProps<{page:AtlasPage;topic:string;href:(topic:string)=>string}>()
const emit=defineEmits<{pick:[topic:string]}>()
const track=ref<HTMLElement>(),overflow=ref(false),atStart=ref(true),atEnd=ref(true)
let observer:ResizeObserver|undefined
function update(){const el=track.value;if(!el)return;overflow.value=el.scrollWidth>el.clientWidth+2;atStart.value=el.scrollLeft<2;atEnd.value=el.scrollLeft+el.clientWidth>=el.scrollWidth-2}
function reveal(){
 const el=track.value,active=el?.querySelector<HTMLElement>('[aria-current=page]');if(!el||!active)return
 const bounds=el.getBoundingClientRect(),item=active.getBoundingClientRect()
 if(item.left<bounds.left||item.right>bounds.right)el.scrollTo({left:el.scrollLeft+item.left-bounds.left-(el.clientWidth-item.width)/2,behavior:'instant'})
 update()
}
function move(direction:number){track.value?.scrollBy({left:direction*(track.value.clientWidth*.75),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
watch(()=>props.topic,()=>nextTick(reveal))
onMounted(()=>{observer=new ResizeObserver(()=>{update();reveal()});if(track.value)observer.observe(track.value);void document.fonts.ready.then(reveal)})
onBeforeUnmount(()=>observer?.disconnect())
</script>
<template>
 <div class="topic-navigation">
  <div class="topic-navigation-track">
   <button v-if="overflow" class="topic-scroll-button" :disabled="atStart" aria-label="向前查看栏目" @click="move(-1)"><ChevronLeft :size="16"/></button>
   <nav ref="track" :aria-label="page.label+'内容分类'" @scroll.passive="update"><a v-for="item in page.topics" :key="item.id" :href="href(item.id)" :aria-current="topic===item.id?'page':undefined" @click.prevent="emit('pick',item.id)">{{item.label}}</a></nav>
   <button v-if="overflow" class="topic-scroll-button" :disabled="atEnd" aria-label="向后查看栏目" @click="move(1)"><ChevronRight :size="16"/></button>
   <button class="evidence-toggle" type="button" :aria-pressed="evidence" :title="evidence?'收起图下的来源、口径与证据边界':'展开图下的来源、口径与证据边界'" @click="toggleEvidence"><ScrollText :size="15" aria-hidden="true"/><span>口径与证据</span></button>
  </div>
 </div>
</template>
