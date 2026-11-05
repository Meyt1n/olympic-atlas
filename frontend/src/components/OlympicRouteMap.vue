<script setup lang="ts">
import {computed} from 'vue'
import type {MapPoint} from '../olympicStories'

const props = defineProps<{points: MapPoint[]; active?: number; region?: 'caribbean'; label: string}>()
const locations = computed(() => props.points.map(({coordinates: [lon, lat], label}) => ({
  label, x: (lon + 180) * 2, y: (90 - lat) * 2,
})))
const bounds = computed(() => props.region === 'caribbean' ? '138 96 122 76' : '0 0 720 360')
const radius = computed(() => props.region === 'caribbean' ? 1.7 : 4.8)
const paths = computed(() => locations.value.slice(1).map((end, index) => {
  const start = locations.value[index]
  const lift = Math.min(props.region === 'caribbean' ? 12 : 72, Math.hypot(end.x - start.x, end.y - start.y) * .24)
  return `M${start.x},${start.y} Q${(start.x + end.x) / 2},${(start.y + end.y) / 2 - lift} ${end.x},${end.y}`
}))
</script>

<template>
  <svg class="olympic-route-map" :class="{regional: region}" :viewBox="bounds" role="img" :aria-label="label">
    <title>{{ label }}</title>
    <image href="/media/olympic-map-land.svg" width="720" height="360"/>
    <path v-for="(path, index) in paths" :key="path" :d="path" class="route-arc"
      :class="{emphasis: active == null || active === index || active === index + 1}" vector-effect="non-scaling-stroke"/>
    <g v-for="(location, index) in locations" :key="location.label" class="route-station"
      :class="{departure: index === 0, active: active === index}">
      <circle :cx="location.x" :cy="location.y" :r="radius * 1.65" class="route-halo"/>
      <circle :cx="location.x" :cy="location.y" :r="radius" class="route-pin" vector-effect="non-scaling-stroke">
        <title>{{ location.label }}</title>
      </circle>
    </g>
  </svg>
</template>
