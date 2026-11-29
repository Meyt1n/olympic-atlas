<script setup lang="ts">
// 招牌场景的外框：长轨道 + sticky 舞台 + 画布 + 文案块。画什么由各场景通过 hooks 决定（见 kit.ts）。
// 文案块写成 <div class="scene-blk" data-a="起,止">：进度落在 [起,止] 里时淡入上浮，出区间时淡出，和首页「荷兰」一幕同一套写法。
import {onBeforeUnmount,onMounted,ref} from 'vue'
import {smooth} from '../home/util'
import {ScrollScene,type SceneHooks,type SceneState} from './kit'

const props=withDefaults(defineProps<{hooks:SceneHooks;trackVh?:number;restP?:number;label:string;alt:string}>(),{trackVh:320,restP:0.62})
const root=ref<HTMLElement>(),stage=ref<HTMLElement>(),cv=ref<HTMLCanvasElement>()
let scene:ScrollScene|undefined
let blocks:{el:HTMLElement;a:number;b:number}[]=[]
const EPS=0.035

function blockDom(s:SceneState){
  for(const k of blocks){
    // 区间从 0 起的块一开始就是亮的；到 1 结束的块一直亮到最后
    const inn=k.a<=0?1:smooth(k.a,k.a+EPS,s.p),out=k.b>=1?0:smooth(k.b-EPS,k.b,s.p),o=inn*(1-out)
    k.el.style.opacity=o.toFixed(3)
    k.el.style.visibility=o<0.004?'hidden':'visible'
    k.el.style.transform=`translate3d(0,${((1-inn)*26-out*26).toFixed(1)}px,0)`
  }
  props.hooks.dom?.(s)
}

onMounted(()=>{
  const r=root.value!
  blocks=Array.from(r.querySelectorAll<HTMLElement>('.scene-blk')).map(el=>{const [a,b]=(el.dataset.a??'0,1').split(',').map(Number);return {el,a,b}})
  scene=new ScrollScene(r,stage.value!,cv.value!,{frame:(c,s)=>props.hooks.frame(c,s),resize:s=>props.hooks.resize?.(s),dom:blockDom},{restP:props.restP})
})
onBeforeUnmount(()=>{scene?.destroy();scene=undefined})

/** 数据到达或换届次后，让场景重排并重画一帧。 */
defineExpose({refresh:()=>scene?.refresh()})
</script>

<template>
  <section ref="root" class="scene" :style="{'--track':trackVh+'vh'}" :aria-label="label">
    <div ref="stage" class="scene-stage">
      <canvas ref="cv" class="scene-cv" role="img" :aria-label="alt"></canvas>
      <div class="scene-copy"><slot name="copy"/></div>
      <slot/>
    </div>
  </section>
</template>
