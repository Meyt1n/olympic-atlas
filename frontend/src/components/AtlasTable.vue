<script setup lang="ts">
import {computed,nextTick,onBeforeUnmount,onMounted,onUpdated,ref,useId} from 'vue'
import {ArrowLeft,ArrowRight,LocateFixed} from 'lucide-vue-next'

withDefaults(defineProps<{
 title:string;kicker?:string;meta?:string;note?:string;minWidth?:number;activeRow?:number|string
 layout?:'scroll'|'stack';compact?:boolean;art?:boolean;artSrc?:string;hideFooter?:boolean
}>(),{kicker:'DATA INDEX',meta:'',note:'',minWidth:640,layout:'scroll',compact:false,art:false,artSrc:'',hideFooter:false})
const id=useId(),viewport=ref<HTMLElement>(),frame=ref<HTMLElement>()
const overflow=ref(false),verticalOverflow=ref(false),atStart=ref(true),atEnd=ref(true),visible=ref(false)
const controls=computed(()=>overflow.value)
let resize:ResizeObserver|undefined,intersection:IntersectionObserver|undefined,animationFrame=0
const update=()=>{
 if(!viewport.value)return
 const el=viewport.value,max=el.scrollWidth-el.clientWidth
 overflow.value=max>2;atStart.value=el.scrollLeft<2;atEnd.value=el.scrollLeft>=max-2
 verticalOverflow.value=el.scrollHeight>el.clientHeight+2
}
function schedule(){
 if(animationFrame)return
 animationFrame=requestAnimationFrame(()=>{animationFrame=0;update()})
}
function move(direction:number){
 const el=viewport.value;if(!el)return
 const cells=[...el.querySelectorAll<HTMLTableCellElement>('thead tr:first-child th')]
 const pinned=cells[0]&&getComputedStyle(cells[0]).position==='sticky'?cells[0].getBoundingClientRect().width:0
 const left=el.getBoundingClientRect().left,max=el.scrollWidth-el.clientWidth
 const positions=cells.slice(1).map(cell=>{const box=cell.getBoundingClientRect();return {start:box.left-left+el.scrollLeft,end:box.right-left+el.scrollLeft}})
 const next=direction>0?positions.find(col=>col.end>el.scrollLeft+el.clientWidth+2):positions.filter(col=>col.start<el.scrollLeft+pinned-2).at(-1)
 let target=next?next.start-pinned:direction>0?max:0
 // A long evidence field can be wider than the free space beside the pinned column.
 if(direction>0&&target<=el.scrollLeft+2)target=Math.max(el.scrollLeft+40,(next?.end??max)-el.clientWidth)
 el.scrollTo({left:Math.max(0,Math.min(max,target)),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function locate(){
 const el=viewport.value,row=el?.querySelector<HTMLElement>('tbody .table-current')
 if(!el||!row)return
 const top=el.scrollTop+row.getBoundingClientRect().top-el.getBoundingClientRect().top-(el.clientHeight-row.offsetHeight)/2
 el.scrollTo({top:Math.max(0,top),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
onMounted(async()=>{
 await nextTick();update()
 resize=new ResizeObserver(schedule)
 if(viewport.value){resize.observe(viewport.value);const table=viewport.value.querySelector('table');if(table)resize.observe(table)}
 intersection=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){visible.value=true;intersection?.disconnect()}},{threshold:.04})
 if(frame.value)intersection.observe(frame.value)
 void document.fonts.ready.then(schedule)
})
onUpdated(schedule)
onBeforeUnmount(()=>{resize?.disconnect();intersection?.disconnect();cancelAnimationFrame(animationFrame)})
defineExpose({scrollToStart:()=>viewport.value?.scrollTo({top:0,left:0,behavior:'instant'})})
</script>

<template>
 <section ref="frame" class="atlas-table" :class="{'atlas-table--stack':layout==='stack','atlas-table--compact':compact,'atlas-table--art':art,'is-overflowing':overflow,'is-at-start':atStart,'is-at-end':atEnd,'is-visible':visible}" :style="{'--atlas-table-width':minWidth+'px'}" :aria-labelledby="id+'-title'">
  <div class="atlas-table-heading">
   <div><span class="atlas-table-kicker">{{kicker}}</span><h4 :id="id+'-title'">{{title}}</h4></div>
   <div v-if="meta||activeRow!==undefined" class="atlas-table-meta"><span v-if="meta">{{meta}}</span><button v-if="activeRow!==undefined" type="button" class="atlas-table-locate" :aria-controls="id+'-viewport'" @click="locate"><LocateFixed :size="12"/>定位{{activeRow}}</button></div>
   <img v-if="art||artSrc" class="atlas-table-art" :src="artSrc||'/media/ledger/olympic-engraving-v1.webp'" alt="" aria-hidden="true" loading="lazy" decoding="async" :width="artSrc?320:1120" :height="artSrc?320:560"/>
  </div>
  <div class="atlas-table-window">
   <div :id="id+'-viewport'" ref="viewport" class="table-scroll atlas-table-scroll" :tabindex="overflow||verticalOverflow?0:undefined" :role="overflow||verticalOverflow?'region':undefined" :aria-label="overflow||verticalOverflow?title+'，可滚动查阅':undefined" @scroll.passive="update"><slot/></div>
  </div>
  <div v-if="!hideFooter&&(controls||verticalOverflow||note)" class="atlas-table-footer">
   <p v-if="note" class="atlas-table-note">{{note}}</p>
   <span v-if="verticalOverflow" class="atlas-table-row-hint">上下滚动查看全部行</span>
   <div v-if="controls" class="atlas-table-navigation"><span>左右滑动查看其余列</span><button type="button" :disabled="atStart" :aria-label="title+'：向左查看'" :aria-controls="id+'-viewport'" @click="move(-1)"><ArrowLeft :size="13"/></button><button type="button" :disabled="atEnd" :aria-label="title+'：向右查看'" :aria-controls="id+'-viewport'" @click="move(1)"><ArrowRight :size="13"/></button></div>
  </div>
 </section>
</template>
