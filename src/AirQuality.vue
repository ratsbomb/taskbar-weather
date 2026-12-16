<script setup lang="ts">
import {t,messageLabel} from './i18n'
import DustFace from './DustFace.vue'
import {readingGrade,type Observation} from './air'
defineProps<{grade:string;modeled:boolean;observation:Observation|null;message:string}>()
const labels={pm10:'미세먼지 (PM10)',pm25:'초미세먼지 (PM2.5)'}
</script>
<template>
<section class="air"><h2>{{t('대기질')}} <small v-if="observation && !modeled">{{t(observation.station)}} {{t('측정소')}}</small></h2>
  <div class="readings" :data-grade="grade">
    <svg class="airflow" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor">
        <path v-for="n in 5" :key="n" :transform="'translate(0 '+(n*5-15)+')'" d="M-35 86 C45 86 82 45 136 53 S222 72 277 36 S360 9 435 15"/>
      </g>
    </svg>
    <div v-for="(label,key) in labels" :key="key">
    <span>{{t(label)}}</span><div><strong>{{observation?.[key].value ?? '—'}}</strong> <small>µg/m³</small></div>
    <div class="reading-status">
      <DustFace :grade="readingGrade(observation?.[key])"/>
      <span>{{t(observation?.[key].status ?? (message?'자료 없음':'수신 대기'))}}</span>
    </div>
  </div></div>
  <small>{{modeled?'Open-Meteo · CAMS · '+t('모델 추정치 (한국 등급 기준)'):t('에어코리아')}}<span v-if="observation"> · {{observation.time}} {{observation.timezone ?? 'KST'}}</span></small>
  <p v-if="message" role="status">{{messageLabel(message)}} <span v-if="observation">{{t('마지막 수신 자료 표시')}}</span></p>
</section>
</template>
<style scoped>
.readings{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:6px 0;padding:9px 12px;background:var(--panel);border-radius:9px;font-size:12px}
.readings strong{font-size:20px}.air p{font-size:12px;margin:4px 0;color:var(--muted)}
.readings{--flow:#81969d;position:relative;isolation:isolate;overflow:hidden;background:linear-gradient(110deg,var(--panel),color-mix(in srgb,var(--flow) 14%,var(--panel)))}
.readings[data-grade="좋음"]{--flow:#438acb}.readings[data-grade="보통"]{--flow:#398f75}.readings[data-grade="나쁨"]{--flow:#cd8530}.readings[data-grade="매우 나쁨"]{--flow:#ba5260}
.airflow{position:absolute;inset:0;width:100%;height:100%;z-index:-1;color:var(--flow);opacity:.28;pointer-events:none}
.airflow g{animation:air-current 9s ease-in-out infinite alternate}
@keyframes air-current{from{transform:translate(-10px,3px)}to{transform:translate(12px,-3px)}}
@media(prefers-reduced-motion:reduce){.airflow g{animation:none}}
.reading-status{display:flex;align-items:center;gap:5px;margin-top:3px}
.reading-status .dust-face{width:24px;height:24px}
</style>
