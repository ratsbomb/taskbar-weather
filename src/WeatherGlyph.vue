<script setup lang="ts">
import {computed} from 'vue'
import {icon, motion} from './model'
const props=defineProps<{text:string}>()
const kind=computed(()=>motion(props.text))
</script>
<template>
<span class="sky" :class="kind" aria-hidden="true">
  <span class="glyph">{{icon(text)}}</span>
  <span v-if="kind==='rain' || kind==='snow'" class="particles"><i></i><i></i><i></i></span>
</span>
</template>
<style scoped>
.sky{position:relative;display:grid;place-items:center;width:100%;height:100%;overflow:hidden;border-radius:50%;background:var(--paper)}
.glyph{display:block;line-height:1;font-size:16px;position:relative}
.sky.hero-weather{width:48px;height:48px;background:transparent;--fall-distance:48px}
.hero-weather .glyph{font-size:32px}
.particles,.particles i{position:absolute;pointer-events:none}
.particles{inset:0}
.particles i{width:1.2px;height:4px;background:#62b6e7;border-radius:2px;left:17%;top:0;animation:rainfall 1.1s linear infinite}
.particles i:nth-child(2){left:78%;animation-delay:-.37s}
.particles i:nth-child(3){left:55%;animation-delay:-.74s}
.snow .particles i{width:2.5px;height:2.5px;background:#b0dbef;animation:snowfall 2.8s ease-in-out infinite}
.snow .particles i:nth-child(2){animation-delay:-1s}.snow .particles i:nth-child(3){animation-delay:-2s}
.sun .glyph{animation:sunlight 3.8s ease-in-out infinite}
.cloud .glyph{animation:cloud-drift 6s ease-in-out infinite alternate}
@keyframes rainfall{0%{transform:translate(2px,-4px) rotate(12deg);opacity:0}15%{opacity:.95}90%{opacity:.8}100%{transform:translate(-2px,var(--fall-distance,24px)) rotate(12deg);opacity:0}}
@keyframes snowfall{0%{transform:translate(-1px,-3px);opacity:0}20%{opacity:.95}55%{transform:translate(2px,11px)}100%{transform:translate(-1px,var(--fall-distance,25px));opacity:0}}
@keyframes sunlight{0%,100%{transform:scale(.93);filter:drop-shadow(0 0 1px #ffb83955)}50%{transform:scale(1.06);filter:drop-shadow(0 0 3px #ffc13aaa)}}
@keyframes cloud-drift{from{transform:translateX(-2.5px)}to{transform:translateX(2.5px)}}
@media(prefers-reduced-motion:reduce){.sky .glyph,.sky .particles i{animation:none}.particles{display:none}}
</style>
