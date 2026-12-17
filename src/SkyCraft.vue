<script setup lang="ts">
import {useId} from 'vue'
defineProps<{type:'jet'|'prop'|'duo'|'balloon'|'sleigh'|'ufo';night:boolean}>()
const id=useId()
const paint=(name:string)=>'url(#'+id+name+')'
</script>
<template>
<svg :class="type" :viewBox="type==='balloon'?'0 0 60 82':type==='prop'?'0 0 108 52':type==='ufo'?'0 0 72 46':'0 0 180 56'" fill="none">
  <defs>
    <linearGradient :id="id+'metal'" x2="0" y2="1">
      <stop stop-color="#fff"/><stop offset=".38" stop-color="#ebf6ff"/><stop offset=".64" stop-color="#aabfd4"/><stop offset="1" stop-color="#304460"/>
    </linearGradient>
    <linearGradient :id="id+'wing'" x2=".35" y2="1">
      <stop stop-color="#253953"/><stop offset=".6" stop-color="#7993ac"/><stop offset="1" stop-color="#effaff"/>
    </linearGradient>
    <linearGradient :id="id+'vapor'"><stop stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="#e7faff" stop-opacity=".8"/></linearGradient>
    <radialGradient :id="id+'gold'" cx=".65" cy=".28" r=".75">
      <stop stop-color="#fff3ab"/><stop offset=".55" stop-color="#ffb12e"/><stop offset="1" stop-color="#ab3e16"/>
    </radialGradient>
    <radialGradient :id="id+'glass'" cx=".65" cy=".25" r=".75">
      <stop stop-color="white"/><stop offset=".4" stop-color="#77dcff"/><stop offset="1" stop-color="#12274d"/>
    </radialGradient>
  </defs>
  <g v-if="type==='jet'">
    <path d="M0 22 121 24 0 26M0 36 122 32 0 40" :fill="paint('vapor')"/>
    <path d="M114 25 89 4 96 5 142 24" :fill="paint('wing')"/>
    <path d="M74 27 61 4Q68 2 73 6L95 25" fill="#134884"/>
    <path d="M66 14 80 12 84 16 68 19" fill="#38c3d4"/>
    <path d="M62 28Q79 23 109 22L152 21Q162 21 167 25C182 30 176 35 157 36L108 36Q83 35 62 28" :fill="paint('metal')"/>
    <path d="M66 28Q95 36 169 34Q155 40 96 36Z" fill="#143b70"/>
    <path d="M155 24h8l5 3h-12Z" fill="#122a40"/>
    <path d="M92 27h57" stroke="#335274" stroke-width="2.3" stroke-dasharray="2 3"/>
    <path d="M79 28 58 36h9l27-7M122 30 86 51 96 52 145 31" :fill="paint('wing')" stroke="#526d89" stroke-width=".7"/>
    <path d="M95 52 86 51 82 46 90 49Z" fill="#158db5"/>
    <rect x="120" y="35" width="21" height="9" rx="4" :fill="paint('metal')"/>
    <ellipse cx="139" cy="39" rx="3" ry="4" fill="#183650" stroke="#e8f5ff"/>
    <g v-if="night" class="lights"><circle cx="87" cy="50" r="3"/><circle cx="65" cy="5" r="2.5" fill="white"/></g>
  </g>
  <g v-else-if="type==='prop'">
    <path d="M5 24 3 9Q11 4 17 13L26 23 81 19Q98 19 98 27Q98 40 66 37Z" :fill="paint('gold')"/>
    <path d="M5 24Q63 29 92 25L92 30Q62 34 5 24" fill="#a62c17"/>
    <path d="M43 22 53 9H73L84 21Z" :fill="paint('glass')" stroke="#532d1c" stroke-width="2"/>
    <path d="M62 10v12M37 11l26 23 20-23M57 34l-6 9m15-8 9 8" stroke="#293449" stroke-width="2.6"/>
    <path d="M24 10Q19 4 41 4H86Q97 5 94 10L53 13Z" :fill="paint('gold')"/>
    <path d="M1 24 25 20 29 23 3 27Z" fill="#ffdf86"/>
    <circle v-for="x in [51,75]" :key="x" :cx="x" cy="44" r="4" fill="#bcc7ce" stroke="#202536" stroke-width="4"/>
    <ellipse cx="100" cy="26" rx="5" ry="23" fill="#fff5"/>
    <path class="blade" d="M100 4v44" stroke="#442a21" stroke-width="3"/>
    <circle cx="100" cy="26" r="4" fill="#d23817"/>
    <circle v-if="night" class="lights" cx="25" cy="8" r="3"/>
  </g>
  <g v-else-if="type==='duo'">
    <g v-for="(color,i) in ['#db3730','#107cc2']" :key="color" :transform="i?'translate(0 26)':'translate(58 0)'">
      <path d="M0 10 78 14 0 18" :fill="paint('vapor')"/>
      <path d="M83 14 71 1h6l25 13M67 15 58 2h8l17 13" :fill="color"/>
      <path d="M55 15 95 10Q105 6 119 15L100 19H75Z" :fill="paint('metal')"/>
      <path d="M90 12q9-10 17 0" fill="#102e49"/>
      <path d="M60 15h54l-16 4-26 10h-7l18-12Z" :fill="color"/>
      <path d="M74 27 95 17" stroke="#fff" stroke-width="2"/>
      <circle v-if="night" class="lights" cx="67" cy="27" r="2.7"/>
    </g>
  </g>
  <g v-else-if="type==='balloon'">
    <path d="M19 58 25 73H35L41 58" stroke="#463028" stroke-width="2"/>
    <path d="M23 62C-7 31-4 3 30 3S67 31 37 62Z" :fill="paint('gold')"/>
    <path d="M23 62C-5 34 1 3 30 3 9 6 11 36 26 62M28 62C19 24 24 3 30 3S41 24 32 62M34 62C49 36 51 6 30 3 59 3 65 34 37 62" fill="#c52422"/>
    <path d="M6 35Q30 43 54 35L50 44Q30 50 10 44Z" fill="#fff6de"/>
    <path d="M22 69h16l-2 11H24Z" fill="#794325" stroke="#ffce80" stroke-width="2"/>
  </g>
  <g v-else-if="type==='ufo'">
    <ellipse cx="36" cy="23" rx="19" ry="19" :fill="paint('glass')"/>
    <ellipse cx="36" cy="27" rx="34" ry="10" :fill="paint('metal')"/>
    <ellipse cx="36" cy="32" rx="28" ry="7" fill="#23324a"/>
    <circle v-for="n in 5" :key="n" class="port" :cx="n*10+6" cy="32" r="3" :style="{animationDelay:n*-.2+'s'}"/>
  </g>
  <g v-else>
    <path d="M5 26Q4 4 26 15L38 32" :fill="paint('gold')"/>
    <path d="M24 30Q21 14 36 14L49 33M25 8Q19-6 44 7L29 13" fill="#f23432"/>
    <circle cx="37" cy="13" r="8" fill="#fff1dd"/>
    <circle cx="23" cy="8" r="4" fill="white"/>
    <path d="M3 22Q23 38 59 25L48 42H16Z" fill="#b41926" stroke="#ffc557" stroke-width="3"/>
    <path d="M10 49h45q13 0 12-9M23 42v7m21-7v7M52 30Q90 48 165 21" stroke="#ffd684" stroke-width="3"/>
    <g v-for="n in 2" :key="n" :transform="'translate('+(n*46+23)+' '+(16-7*n)+')'">
      <path d="M6 21 1 15 11 16Q19 12 29 16L36 7 45 10 46 14 39 15 32 24 14 26Z" fill="#753722" stroke="#da9356" stroke-width="2"/>
      <path d="M12 23 2 33m15-9-3 11m14-13 9 10m-6-11 13 4M36 9 29 1m6 6 4-6" stroke="#663526" stroke-width="3" stroke-linecap="round"/>
      <circle cx="46" cy="12" r="3" fill="#ff4133"/>
    </g>
  </g>
</svg>
</template>
<style scoped>
svg{display:block;width:var(--span);filter:drop-shadow(0 1px .7px #0b243c88)}
.jet,.prop,.duo,.sleigh{transform:translateY(3px) rotate(-5deg)}
.blade{transform-origin:100px 26px;animation:spin .15s ease-in-out infinite alternate}
@keyframes spin{to{transform:scaleY(.1)}}
.lights{fill:#ff3930;filter:drop-shadow(0 0 4px #ff4234);animation:beacon 2.4s infinite}
@keyframes beacon{0%,12%,23%,100%{opacity:.18}6%,18%{opacity:1}}
.balloon,.ufo{animation:drift 4s ease-in-out infinite alternate}
.ufo{animation-duration:1.6s}
@keyframes drift{from{transform:translateY(3px) rotate(-4deg)}to{transform:translateY(-2px) rotate(4deg)}}
.port{fill:#7affea;animation:shine 1s linear infinite}
@keyframes shine{50%{opacity:.2}}
</style>
