<script setup lang="ts">
import DustFace from './DustFace.vue'
import {readingGrade,type Observation} from './air'
defineProps<{observation:Observation|null;message:string}>()
const labels={pm10:'미세먼지 (PM10)',pm25:'초미세먼지 (PM2.5)'}
</script>
<template>
<section class="air"><h2>대기질 <small>{{observation?.station ?? '서초구'}} 측정소</small></h2>
  <div class="readings"><div v-for="(label,key) in labels" :key="key">
    <span>{{label}}</span><div><strong>{{observation?.[key].value ?? '—'}}</strong> <small>µg/m³</small></div>
    <div class="reading-status">
      <DustFace :grade="readingGrade(observation?.[key])"/>
      <span>{{observation?.[key].status ?? (message?'자료 없음':'수신 대기')}}</span>
    </div>
  </div></div>
  <small>에어코리아<span v-if="observation"> · {{observation.time}} 측정</span></small>
  <p v-if="message" role="status">{{message}} <span v-if="observation">마지막 수신 자료 표시</span></p>
</section>
</template>
<style scoped>
.readings{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:6px 0;padding:9px 12px;background:var(--panel);border-radius:9px;font-size:12px}
.readings strong{font-size:20px}.air p{font-size:12px;margin:4px 0;color:var(--muted)}
.reading-status{display:flex;align-items:center;gap:5px;margin-top:3px}
.reading-status .dust-face{width:24px;height:24px}
</style>
