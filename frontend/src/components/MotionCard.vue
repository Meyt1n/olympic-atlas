<script setup lang="ts">
import {onBeforeUnmount,onMounted,ref} from 'vue'
import {ArrowUpRight,ArrowRight} from 'lucide-vue-next'

withDefaults(defineProps<{
  href?:string;variant?:'theme'|'story';tone:string;eyebrow:string;title:string
  description?:string;image:string
}>(),{variant:'theme'})
const emit=defineEmits<{activate:[]}>()
const root=ref<HTMLElement>()
const hovered=ref(false),pressed=ref(false)
let motion:MediaQueryList,finePointer:MediaQueryList,reduce=false,canTilt=false
let frame=0,bounds:DOMRect|undefined
let x=0,y=0

function reset(){
  cancelAnimationFrame(frame);frame=0;bounds=undefined
  hovered.value=false;pressed.value=false
  root.value?.style.setProperty('--card-x','0')
  root.value?.style.setProperty('--card-y','0')
  root.value?.style.setProperty('--card-glow-x','35%')
  root.value?.style.setProperty('--card-glow-y','20%')
}
function syncMotion(){
  reduce=motion.matches;canTilt=finePointer.matches&&!reduce
  if(!canTilt)reset()
}
function move(event:PointerEvent){
  if(!canTilt||event.pointerType==='touch')return
  bounds??=root.value!.getBoundingClientRect()
  x=Math.max(-1,Math.min(1,(event.clientX-bounds.left)/bounds.width*2-1))
  y=Math.max(-1,Math.min(1,(event.clientY-bounds.top)/bounds.height*2-1))
  if(frame)return
  frame=requestAnimationFrame(()=>{
    frame=0
    const style=root.value?.style
    style?.setProperty('--card-x',x.toFixed(3));style?.setProperty('--card-y',y.toFixed(3))
    style?.setProperty('--card-glow-x',((x+1)*50).toFixed(1)+'%')
    style?.setProperty('--card-glow-y',((y+1)*50).toFixed(1)+'%')
  })
}
function enter(event:PointerEvent){
  if(canTilt&&event.pointerType!=='touch'){hovered.value=true;bounds=undefined;move(event)}
}
function down(event:PointerEvent){if(event.isPrimary&&event.button===0)pressed.value=true}
function keyDown(event:KeyboardEvent){
  if(event.key==='Enter'||(event.key===' '&&root.value?.tagName==='BUTTON'))pressed.value=true
}
function activate(event:MouseEvent){
  // 保留链接的 Ctrl/Command 点击、新标签打开等浏览器行为。
  if(root.value?.tagName==='A'&&(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey))return
  event.preventDefault()
  pressed.value=false
  // 导航立即发生；悬停反馈由CSS承担，不用回弹动画延迟阅读。
  emit('activate')
}
onMounted(()=>{
  motion=matchMedia('(prefers-reduced-motion: reduce)')
  finePointer=matchMedia('(hover: hover) and (pointer: fine)')
  syncMotion();motion.addEventListener('change',syncMotion);finePointer.addEventListener('change',syncMotion)
})
onBeforeUnmount(()=>{
  cancelAnimationFrame(frame)
  motion?.removeEventListener('change',syncMotion);finePointer?.removeEventListener('change',syncMotion)
})
</script>

<template>
  <component :is="href?'a':'button'" ref="root" :href="href" :type="href?undefined:'button'"
    class="motion-card" :class="{'is-hovered':hovered,'is-pressed':pressed}"
    :data-tone="tone" :data-variant="variant"
    :draggable="false" @pointerenter="enter" @pointermove="move" @pointerdown="down"
    @pointerup="pressed=false" @pointerleave="reset" @pointercancel="reset" @blur="reset"
    @keydown="keyDown" @keyup="pressed=false" @click="activate">
    <span class="motion-card__tilt">
      <span class="motion-card__surface">
        <span class="motion-card__glaze" aria-hidden="true"></span>
        <span class="motion-card__copy">
          <span class="motion-card__eyebrow">{{eyebrow}}</span>
          <strong class="motion-card__title"><slot name="title">{{title}}</slot></strong>
          <span v-if="description" class="motion-card__description">{{description}}</span>
          <span class="motion-card__action">
            <span>{{variant==='story'?'沿线索探索':'进入主题'}}</span>
            <span class="motion-card__arrow" aria-hidden="true"><ArrowRight v-if="variant==='story'" :size="15"/><ArrowUpRight v-else :size="15"/></span>
          </span>
        </span>
        <span class="motion-card__art" aria-hidden="true">
          <span class="motion-card__orbit"></span><span class="motion-card__orbit motion-card__orbit--second"></span>
          <img :src="image" alt="" loading="lazy" decoding="async" width="200" height="200" :draggable="false"/>
        </span>
      </span>
    </span>
  </component>
</template>
