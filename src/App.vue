<script setup lang="ts">
import {computed, ref, watch, onMounted, onUnmounted} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import {getCurrentWindow} from '@tauri-apps/api/window'
import WeatherGlyph from './WeatherGlyph.vue'
import AirQuality from './AirQuality.vue'
import DustFace from './DustFace.vue'
import {airKey,airGrade,readAir,type Observation} from './air'
import {outlook, icon, tone, regions, type Snapshot} from './model'
const desktop='__TAURI_INTERNALS__' in window
const details=!desktop || getCurrentWindow().label==='details'
const place=ref(localStorage.getItem('region') || regions[0])
const tabs=['hourly','weekly'] as const
type ForecastTab=typeof tabs[number]
const activeTab=ref<ForecastTab>(localStorage.getItem('forecast-tab')==='weekly'?'weekly':'hourly')
function selectTab(tab:ForecastTab){
  activeTab.value=tab
  localStorage.setItem('forecast-tab',tab)
}
function tabKey(event:KeyboardEvent){
  let target:ForecastTab
  switch(event.key){
    case 'ArrowLeft':case 'ArrowRight':target=activeTab.value==='hourly'?'weekly':'hourly';break
    case 'Home':target='hourly';break
    case 'End':target='weekly';break
    default:return
  }
  event.preventDefault()
  selectTab(target)
  document.getElementById(target+'-tab')?.focus()
}
const settings=ref(false), query=ref(''), enabled=ref(false), busy=ref(false)
const air=ref(readAir())
let airPending=false
async function refreshAir(){
  if(!desktop || !details || airPending)return
  airPending=true
  try{
    const observation=await invoke<Observation>('air_quality')
    air.value={observation,message:'',fetched:Date.now()}
  }catch(e){air.value={...air.value,message:String(e)}}
  finally{airPending=false}
  localStorage.setItem(airKey,JSON.stringify(air.value))
}
const choices=computed(()=>regions.filter(r=>('서울특별시 서초구 '+r).includes(query.value.trim())))
const now=ref(Date.now()), result=ref<Snapshot>({data:null,message:'',config:''})
const view=computed(()=>outlook(result.value.data,now.value))
const temp=(n:number|null)=>n==null?'—':Math.round(n)+'°'
const pct=(n:number|null)=>n==null?'—':n+'%'
const grade=computed(()=>airGrade(air.value,now.value))
const title=computed(()=>{
  const weather=place.value+' · '+view.value.text+' · '+(view.value.temp==null?'기온 정보 없음':temp(view.value.temp)+'C')+' · 강수 '+(view.value.pop==null?'정보 없음':pct(view.value.pop))
  const obs=air.value.observation
  return weather+' · 미세먼지 '+grade.value+(obs?' (PM10 '+obs.pm10.status+', PM2.5 '+obs.pm25.status+' · '+obs.time+')':'')
})
const scale=computed(()=>{const v=view.value.days.flatMap(d=>[d.min,d.max]).filter(n=>n!=null);return [Math.min(...v),Math.max(...v)]})
function position(n:number){const [lo,hi]=scale.value;return hi===lo?50:100*(n-lo)/(hi-lo)}
let seq=0
async function refresh(force=false){
  const region=place.value, id=++seq
  now.value=Date.now()
  if(!desktop)return
  busy.value=true
  try{
    if(!result.value.data){
      const cached=await invoke<Snapshot['data']>('cached_forecast',{region})
      if(cached && id===seq)result.value={...result.value,data:cached,message:cached.warning}
    }
    const next=await invoke<Snapshot>('forecast',{region,force});if(id===seq)result.value=next
  }
  catch(e){if(id===seq)result.value={...result.value,message:String(e)}}
  finally{if(id===seq)busy.value=false}
}
function choose(name:string){
  place.value=name; localStorage.setItem('region',name);settings.value=false;result.value={data:null,message:'',config:''};void refresh()
}
function sync(e:StorageEvent){if(e.key===airKey)air.value=readAir();if(e.key==='region' && e.newValue && e.newValue!==place.value)choose(e.newValue);if(e.key==='refreshed')void refresh()}
async function manual(){void refreshAir();await refresh(true);localStorage.setItem('refreshed',String(Date.now()))}
function close(){if(desktop)void invoke('dismiss_details')}
function key(e:KeyboardEvent){if(e.key==='Escape')close()}
async function changeStartup(){try{await invoke('set_startup',{enabled:!enabled.value});enabled.value=!enabled.value}catch(e){result.value.message=String(e)}}
function focus(){if(details)void refresh()}
let timer:ReturnType<typeof setInterval>
let airTimer:ReturnType<typeof setInterval>
onMounted(()=>{
  document.body.classList.toggle('widget',!details)
  void refresh()
  if(details){void refreshAir();airTimer=setInterval(refreshAir,15*60_000)}
  if(desktop && details)void invoke<boolean>('startup').then(v=>enabled.value=v)
  timer=setInterval(()=>{void refresh()},60000)
  window.addEventListener('storage',sync);window.addEventListener('keydown',key);window.addEventListener('focus',focus)
})
onUnmounted(()=>{clearInterval(timer);clearInterval(airTimer);window.removeEventListener('storage',sync);window.removeEventListener('keydown',key);window.removeEventListener('focus',focus)})
watch(title,t=>{if(desktop && !details)void invoke('tooltip',{text:t})},{immediate:true})
</script>
<template>
<button v-if="!details" class="badge" :title="title" :aria-label="title" @click="invoke('toggle_details')">
 <span class="ring" :class="tone(view.pop)" :style="{'--fill':(view.pop ?? 0)+'%'}"><WeatherGlyph :text="view.text"/></span><b>{{temp(view.temp)}}<small v-if="view.temp!=null">C</small></b>
 <DustFace :grade="grade"/>
</button>
<main v-else>
<header><div><small>서울특별시 · 서초구</small><h1>{{place}}</h1></div><nav><button aria-label="설정" title="설정" @click="settings=!settings">⚙</button><button aria-label="닫기" @click="close">×</button></nav></header>
<section v-if="settings" class="settings"><h2>설정</h2><label>지역 검색<input v-model="query" placeholder="동 이름 입력"></label><button v-for="r in choices" :key="r" @click="choose(r)">서울 서초구 {{r}}</button><p v-if="!choices.length">일치하는 지역이 없습니다.</p>
<label><input type="checkbox" :checked="enabled" @change="changeStartup"> Windows 로그인 시 시작</label><small>API 키 설정 파일</small><code>{{result.config}}</code><button @click="invoke('quit')">앱 종료</button></section>
<template v-else>
<section class="current"><div class="hero"><WeatherGlyph :text="view.text" class="hero-weather"/><strong>{{temp(view.temp)}}</strong><span>{{view.text}}</span></div>
<div class="metrics"><span>강수 확률 <b>{{pct(view.pop)}}</b></span><span>습도 <b>{{pct(view.humidity)}}</b></span><span>바람 <b>{{view.wind==null?'—':view.wind+' m/s'}}</b></span><span>체감 <b>{{temp(view.feels)}}</b></span></div></section>
<aside v-if="result.message" role="status">{{result.message}} <small v-if="result.data && now/1000-result.data.updated>=900">저장된 예보 표시</small><code v-if="result.message.includes('serviceKey')">{{result.config}}</code></aside>
<AirQuality :observation="air.observation" :message="air.message"/>
<div class="forecast-tabs" role="tablist" aria-label="예보 기간" @keydown="tabKey">
  <button v-for="tab in tabs" :key="tab" role="tab" :id="tab+'-tab'" :aria-selected="activeTab===tab" :aria-controls="tab+'-panel'" :tabindex="activeTab===tab?0:-1" @click="selectTab(tab)">{{tab==='hourly'?'시간별 예보':'주간 날씨'}}</button>
</div>
<section id="hourly-panel" role="tabpanel" aria-labelledby="hourly-tab" :hidden="activeTab!=='hourly'" tabindex="0"><div class="hours" aria-label="24시간 예보"><div v-for="(h,i) in view.hours" :key="i"><small>{{i===0?'지금':h.hour+'시'}}</small><i :title="h.text">{{icon(h.text)}}</i><b>{{temp(h.temp)}}</b><small>{{pct(h.pop)}}</small></div></div></section>
<section id="weekly-panel" role="tabpanel" aria-labelledby="weekly-tab" :hidden="activeTab!=='weekly'" tabindex="0"><div class="weeklabels"><span>날짜</span><span>오전</span><span>오후</span><span>최저 · 최고</span></div>
<div v-for="(d,i) in view.days" :key="d.date" class="day"><div><b>{{i===0?'오늘':d.weekday+'요일'}}</b><small>{{Number(d.date.slice(4,6))}}.{{d.date.slice(6)}}</small></div>
<div v-for="(p,j) in [d.am,d.pm]" :key="j" class="half" :title="p.text"><span>{{icon(p.text)}} {{p.text}}</span><small>{{pct(p.pop)}}</small></div>
<div class="range"><span>{{temp(d.min)}} / {{temp(d.max)}}</span><div><i v-if="d.min!=null && d.max!=null" :style="{left:position(d.min)+'%',width:Math.max(3,position(d.max)-position(d.min))+'%'}"></i></div></div></div>
<small>중기예보 권역 · 서울·인천·경기 / 기온 · 서울</small></section></template>
<footer><small :title="result.data?.basis">기상청 · {{result.data?Math.max(0,Math.floor((now/1000-result.data.updated)/60))+'분 전 갱신':'수신 대기'}}</small><button :disabled="busy" @click="manual">{{busy?'조회 중…':'↻ 새로고침'}}</button></footer>
</main>
</template>
