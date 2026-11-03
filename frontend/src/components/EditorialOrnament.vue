<script setup lang="ts">
withDefaults(defineProps<{variant?:'divider'|'orbit'|'motion'|'arrow'}>(),{variant:'divider'})
</script>
<template>
 <svg v-if="variant==='divider'" viewBox="0 0 1200 50" preserveAspectRatio="none" class="editorial-ornament" fill="none" aria-hidden="true">
  <path d="M2 30C132 4 204 49 332 29S543 8 667 28S874 48 998 26S1140 13 1198 21" stroke="currentColor" stroke-width="1.25"/>
  <path d="M2 37C132 11 204 56 332 36S543 15 667 35S874 55 998 33S1140 20 1198 28" stroke="currentColor" stroke-width=".65" opacity=".35"/>
  <circle cx="998" cy="26" r="3" fill="currentColor"/>
  <path d="M675 19q8-16 13 0q-9 13-13 0Z" fill="currentColor" opacity=".45"/>
 </svg>
 <svg v-else-if="variant==='orbit'" viewBox="0 0 300 205" class="editorial-ornament" fill="none" aria-hidden="true">
  <ellipse cx="149" cy="102" rx="139" ry="67" transform="rotate(-18 149 102)" stroke="currentColor" stroke-width=".85" opacity=".65"/>
  <path d="M22 154C-6 97 102 8 215 28s47 138-66 151" stroke="currentColor" stroke-width="1.1" opacity=".4"/>
  <path d="m250 27 4 10 11 3-10 4-3 11-4-10-10-3 10-5Z" fill="currentColor" opacity=".7"/>
  <circle cx="29" cy="151" r="4" fill="currentColor"/>
  <circle cx="272" cy="134" r="2.5" fill="currentColor" opacity=".55"/>
 </svg>
 <svg v-else-if="variant==='motion'" viewBox="0 0 1250 170" preserveAspectRatio="none" class="editorial-ornament" fill="none" aria-hidden="true">
  <path d="M-30 125C148 170 187-30 354 52S596 185 753 86 1017-21 1291 59" stroke="currentColor" stroke-width="1.5"/>
  <path d="M-30 137C148 182 187-18 354 64S596 197 753 98 1017-9 1291 71" stroke="currentColor" stroke-width=".75" opacity=".45"/>
  <path d="M5 94C180 159 243 10 352 30" stroke="#d5a133" stroke-width="2" stroke-linecap="round"/>
  <circle cx="753" cy="86" r="4" fill="currentColor"/>
  <path d="m1051 25 5 13 13 4-13 5-4 13-5-13-13-4 13-5Z" fill="#e66b46"/>
 </svg>
 <svg v-else viewBox="0 0 145 75" class="editorial-ornament" fill="none" aria-hidden="true">
  <path d="M5 10c35 39 73-24 102 2s-5 47-27 40 1-31 23-14 20 24 29 28m-16-2 17 3-2-16" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
 </svg>
</template>
