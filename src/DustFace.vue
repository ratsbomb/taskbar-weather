<script setup lang="ts">
defineProps<{grade:string}>()
const blinkDelay = -Math.random() * 6.8 + 's'
</script>
<template>
<svg class="dust-face" :data-grade="grade" :style="{'--blink-delay':blinkDelay}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
  <circle cx="16" cy="16" r="14" fill="currentColor" stroke="#152432" stroke-width="1.2"/>
  <g fill="none" stroke="#172938" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <template v-if="grade==='매우 나쁨'">
      <path d="M5 12 10 8h12l5 4-4 7-7 6-7-6z" fill="#32434d"/>
      <g fill="#caf1f6" stroke-width="1.5"><ellipse cx="11" cy="13" rx="3.6" ry="3"/><ellipse cx="21" cy="13" rx="3.6" ry="3"/></g>
      <g class="eyes" fill="#172938" stroke="none"><circle cx="11" cy="13" r="1.45"/><circle cx="21" cy="13" r="1.45"/></g>
      <path d="m16 17 5 4-2 5h-6l-2-5z" fill="#87949a"/>
      <g fill="#596973"><rect x="3.5" y="19" width="7" height="6" rx="2" transform="rotate(25 7 22)"/><rect x="21.5" y="19" width="7" height="6" rx="2" transform="rotate(-25 25 22)"/></g>
    </template>
    <template v-else-if="grade==='미확인'">
      <path d="M12 12a4 4 0 1 1 6 3.5c-1.7.9-2 1.6-2 3"/>
      <circle cx="16" cy="22" r="1.1" fill="#172938" stroke="none"/>
    </template>
    <template v-else>
      <g class="eyes">
        <path v-if="grade==='좋음'" d="M8.5 13q2-4 4 0m7 0q2-4 4 0" vector-effect="non-scaling-stroke"/>
        <g v-else fill="#172938" stroke="none"><circle cx="11" cy="12" r="1.6"/><circle cx="21" cy="12" r="1.6"/></g>
      </g>
      <path v-if="grade==='좋음'" d="M9 18q7 3 14 0-1.5 6-7 6t-7-6z" fill="#fff"/>
      <path v-else-if="grade==='보통'" d="M12 21h8"/>
      <g v-else stroke-width="1.4"><path d="m3 14 6 4m20-4-6 4"/><path d="m7.5 17 8.5-2 8.5 2-1 6q-7.5 6-15 0z" fill="#f7fbff"/><path d="M11 19.5q5 2 10 0" stroke="#8198a5"/></g>
    </template>
  </g>
</svg>
</template>
<style scoped>
.dust-face{display:block;width:28px;height:28px;flex:none;color:#b2bcc4}
.dust-face[data-grade="좋음"]{color:#78bef8}
.dust-face[data-grade="보통"]{color:#83d9a7}
.dust-face[data-grade="나쁨"]{color:#ffb050}
.dust-face[data-grade="매우 나쁨"]{color:#ff807c}
@media (prefers-reduced-motion:no-preference){
  .eyes{transform-box:fill-box;transform-origin:center;animation:blink 6.8s ease-in-out var(--blink-delay) infinite}
}
@keyframes blink{0%,96.8%,100%{transform:scaleY(1)}98.1%,98.5%{transform:scaleY(.12)}}
</style>
