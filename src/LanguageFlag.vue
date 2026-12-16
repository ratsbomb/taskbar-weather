<script setup lang="ts">
import type {Locale} from './i18n'
defineProps<{language:Locale}>()
const trigrams=[
  {x:-17,y:-11,angle:-56,bars:[false,false,false]},
  {x:17,y:11,angle:-56,bars:[true,true,true]},
  {x:17,y:-11,angle:56,bars:[true,false,true]},
  {x:-17,y:11,angle:56,bars:[false,true,false]},
]
</script>
<template>
<svg class="language-flag" viewBox="0 0 60 40" aria-hidden="true" focusable="false">
  <rect width="60" height="40" fill="white"/>
  <circle v-if="language==='ja'" cx="30" cy="20" r="12" fill="#bc002d"/>
  <g v-else-if="language==='ko'" transform="translate(30 20)">
    <g transform="rotate(34)">
      <circle r="10" fill="#0047a0"/>
      <path d="M-10 0a10 10 0 0 1 20 0a5 5 0 0 0-10 0a5 5 0 0 1-10 0" fill="#cd2e3a"/>
    </g>
    <g v-for="g in trigrams" :key="g.x+','+g.y" :transform="'translate('+g.x+' '+g.y+') rotate('+g.angle+')'">
      <g v-for="(split,i) in g.bars" :key="i" :transform="'translate(0 '+(i*2.4-2.4)+')'">
        <rect x="-5" width="10" height="1.5"/>
        <rect v-if="split" x="-.6" width="1.2" height="1.5" fill="white"/>
      </g>
    </g>
  </g>
  <g v-else>
    <rect v-for="i in 7" :key="i" :y="(i-1)*80/13" width="60" :height="40/13" fill="#b31942"/>
    <rect width="25" :height="280/13" fill="#0a3161"/>
    <g v-for="row in 9" :key="row" fill="white">
      <path v-for="n in (row%2?6:5)" :key="n" :transform="'translate('+((n-(row%2 ? 0.5 : 0))*25/6)+' '+(row*2.15)+')'" d="m0-1 .25.72h.76l-.6.45.23.72L0 .45l-.64.44.23-.72-.6-.45h.76z"/>
    </g>
  </g>
</svg>
</template>
<style scoped>
.language-flag{width:23px;height:auto;flex:none;border-radius:2px;box-shadow:0 0 0 1px #80808055}
</style>
