<script setup lang="ts">
import {onBeforeUnmount,onMounted,ref,watch} from 'vue'
import {Ellipsis} from 'lucide-vue-next'

const props=defineProps<{context:string;message:string}>()
const emit=defineEmits<{copy:[];reset:[];resetPage:[];opened:[]}>()
const root=ref<HTMLElement>(),trigger=ref<HTMLButtonElement>(),open=ref(false),notice=ref(false)
let timer:ReturnType<typeof setTimeout>|undefined
function toggle(){open.value=!open.value;if(open.value)emit('opened')}
function outside(event:PointerEvent){if(event.target instanceof Node&&!root.value?.contains(event.target))open.value=false}
function escape(event:KeyboardEvent){
  if(event.key!=='Escape'||!open.value)return
  const restore=root.value?.contains(document.activeElement)
  open.value=false
  if(restore){event.preventDefault();trigger.value?.focus()}
}
watch(()=>props.context,()=>{open.value=false})
watch(()=>props.message,message=>{
  clearTimeout(timer);notice.value=Boolean(message)
  if(message)timer=setTimeout(()=>{notice.value=false},6500)
})
onMounted(()=>{document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)})
onBeforeUnmount(()=>{clearTimeout(timer);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)})
</script>

<template>
  <div ref="root" class="reader-tools">
    <button ref="trigger" type="button" class="icon-button reader-tools-trigger" aria-label="页面工具" title="复制链接与重置选择" :aria-expanded="open" aria-controls="reader-tools-panel" @click="toggle"><Ellipsis :size="19" aria-hidden="true"/></button>
    <section v-if="open" id="reader-tools-panel" class="reader-tools-panel" aria-label="页面操作">
      <p>页面工具</p>
      <button type="button" @click="emit('copy')">复制当前页链接</button>
      <button type="button" @click="emit('resetPage')">重置本页选择</button>
      <button type="button" @click="emit('reset')">重置全部选择</button>
      <p v-if="message" class="reader-tools-feedback" role="status">{{message}}</p>
    </section>
    <p v-if="message&&notice&&!open" class="reader-tools-notice" role="status">{{message}}</p>
  </div>
</template>
