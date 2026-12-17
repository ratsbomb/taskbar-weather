<script setup lang="ts">
defineProps<{kind:string}>()
</script>
<template>
  <div class="sky-scene" aria-hidden="true">
    <div class="landscape"></div>
    <div v-if="kind==='rain' || kind==='snow'" class="precipitation">
      <i v-for="n in (kind==='rain'?22:16)" :key="n" :style="{
        left:(n*37%103)+'%',
        '--time':(kind==='rain'?0.65+n%5*0.12:3.8+n%5*0.65)+'s',
        '--phase':-(n*0.79)+'s',
        opacity:0.26+n%4*0.12
      }"></i>
    </div>
    <div v-if="kind==='sun'" class="birds">
      <svg viewBox="0 0 48 18"><g fill="none" stroke="#233c4b" stroke-width="1.6" stroke-linecap="round">
        <path d="M1 6q5-3 9 4 3-4 8-4"/><path d="M25 1q4 0 7 4 3-2 7-1"/>
      </g></svg>
    </div>
  </div>
</template>
<style scoped>
.sky-scene{overflow:hidden;background:#254458}
.landscape,.precipitation,.sky-scene::after{position:absolute;inset:0}
.landscape{background:var(--landscape,none) center/cover}
.sky-scene::after{content:"";background:linear-gradient(90deg,#071722b8,transparent 86%),linear-gradient(0deg,#091b27e6,transparent 76%)}
[data-sky=cloud] .landscape{inset:-2% -6%;animation:cloud-pan 24s ease-in-out infinite alternate}
@keyframes cloud-pan{from{transform:translateX(-4%)}to{transform:translateX(4%)}}
.precipitation{overflow:hidden}
.precipitation i{position:absolute;top:-15px;border-radius:50%;background:#fff}
[data-sky=rain] .precipitation i{width:1px;height:13px;animation:drop var(--time) linear var(--phase) infinite}
[data-sky=snow] .precipitation i{width:3px;height:3px;animation:flake var(--time) ease-in-out var(--phase) infinite}
@keyframes drop{from{transform:translate(5px,0) rotate(13deg)}to{transform:translate(-30px,185px) rotate(13deg)}}
@keyframes flake{0%{transform:translate(0,0)}50%{transform:translate(10px,80px)}100%{transform:translate(-3px,175px)}}
.birds{position:absolute;top:16%;width:33px;animation:fly-past 22s linear infinite}
.birds svg{display:block;animation:wingbeat 1s ease-in-out infinite alternate}
@keyframes fly-past{0%,62%{left:-12%;transform:translateY(4px)}82%{left:52%;transform:translateY(-5px)}100%{left:105%;transform:translateY(1px)}}
@keyframes wingbeat{from{transform:scaleY(.68)}to{transform:scaleY(1)}}
@media(prefers-reduced-motion:reduce){
  [data-sky=cloud] .landscape,.sky-scene *{animation:none!important}
  .precipitation,.birds{display:none}
}
</style>
