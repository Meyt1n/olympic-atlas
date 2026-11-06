<script setup lang="ts">
import {computed} from 'vue'
import {useObservation} from '../observation'
const props=defineProps<{name:string;label:string}>()
const state=useObservation()
const open=computed({get:()=>state.explorations.includes(props.name),set:value=>{state.explorations=value?[...new Set([...state.explorations,props.name])]:state.explorations.filter(s=>s!==props.name)}})
</script>
<template>
 <details class="data-details exploration-panel" :data-exploration="name" :open="open" @toggle="open=($event.currentTarget as HTMLDetailsElement).open">
  <summary>{{label}}<span>原有图表与资料，展开继续探索</span></summary>
  <div v-if="open" class="exploration-content"><slot/></div>
 </details>
</template>
