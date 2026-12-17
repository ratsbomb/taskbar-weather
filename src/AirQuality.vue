<script setup lang="ts">
import {computed} from 'vue'
import {t,messageLabel} from './i18n'
import DustFace from './DustFace.vue'
import {readingGrade,type Observation} from './air'
const props=defineProps<{grade:string;modeled:boolean;observation:Observation|null;message:string}>()
const particleCounts: Record<string,number>={'좋음':6,'보통':12,'나쁨':20,'매우 나쁨':30}
const count=computed(()=>particleCounts[props.grade] ?? 0)
const sharedGrade=computed(()=>{
  const pm10=readingGrade(props.observation?.pm10)
  return pm10===readingGrade(props.observation?.pm25) ? pm10 : null
})
const labels={pm10:'미세먼지 (PM10)',pm25:'초미세먼지 (PM2.5)'}
</script>
<template>
<section class="air"><h2>{{t('대기질')}} <small v-if="observation && !modeled">{{t(observation.station)}} {{t('측정소')}}</small></h2>
  <div class="readings" :class="{shared:sharedGrade}" :data-grade="grade">
    <svg class="airflow" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <g class="particles">
        <g v-for="n in count" :key="n" :transform="'translate(0 '+((n*17)%62-31)+')'">
          <circle :r="0.7+(n%4)*0.34" :opacity="0.5+(n%3)*0.18" :style="{'--period':(10+n%7)+'s','--phase':-(n*7.37)+'s'}"/>
        </g>
      </g>
    </svg>
    <DustFace v-if="sharedGrade" class="shared-face" :grade="sharedGrade"/>
    <div v-for="(label,key) in labels" :key="key">
    <span>{{t(label)}}</span><div><strong>{{observation?.[key].value ?? '—'}}</strong> <small>µg/m³</small></div>
    <div class="reading-status">
      <DustFace v-if="!sharedGrade" :grade="readingGrade(observation?.[key])"/>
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
.readings{--flow:#81969d;position:relative;isolation:isolate;overflow:hidden;color:#fff;background:#173a48 url('./assets/atmosphere/air.jpg') center/cover}
.readings::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#071c29ba,#071c2980),linear-gradient(0deg,color-mix(in srgb,var(--flow) 24%,transparent),transparent)}
.readings::after{content:"";position:absolute;inset:-6% -4%;z-index:-2;background:inherit;pointer-events:none;animation:mist-drift 16s ease-in-out infinite alternate}
@keyframes mist-drift{from{transform:translateX(-2%)}to{transform:translateX(2%)}}
@media(prefers-reduced-motion:reduce){.readings::after{animation:none}}
.readings small{color:#e0eaf0}
.readings[data-grade="좋음"]{--flow:#438acb}.readings[data-grade="보통"]{--flow:#398f75}.readings[data-grade="나쁨"]{--flow:#cd8530}.readings[data-grade="매우 나쁨"]{--flow:#ba5260}
.airflow{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.particles circle{fill:color-mix(in srgb,var(--flow) 32%,white);offset-path:path('M-8 64 C62 37 98 72 151 46 S219 13 270 29 S352 62 408 22');animation:particle-drift var(--period) linear var(--phase) infinite}
@keyframes particle-drift{from{offset-distance:0%}to{offset-distance:100%}}
@media(prefers-reduced-motion:reduce){.particles circle{animation-play-state:paused}}
.readings.shared{grid-template-columns:auto 1fr 1fr}
.readings .shared-face{width:52px;height:52px;align-self:center}
.reading-status{display:flex;align-items:center;gap:5px;margin-top:3px;min-height:24px}
.reading-status .dust-face{width:24px;height:24px}
</style>
