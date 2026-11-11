<script setup lang="ts">
import {computed} from 'vue'
import {useObservation} from '../observation'
const props=defineProps<{name:string;label:string}>()
const state=useObservation()
const open=computed({get:()=>state.explorations.includes(props.name),set:value=>{state.explorations=value?[...new Set([...state.explorations,props.name])]:state.explorations.filter(s=>s!==props.name)}})
</script>
<template>
 <details class="data-details exploration-panel" :data-exploration="name" :open="open" @toggle="open=($event.currentTarget as HTMLDetailsElement).open">
  <summary>{{label}}<span>{{open?'收起补充分析':'展开图表与证据'}}</span></summary>
  <div v-if="open" class="exploration-content"><slot/></div>
 </details>
</template>
