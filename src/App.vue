<script setup lang="ts">
import {computed, ref, watch, onMounted, onUnmounted} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import {getCurrentWindow} from '@tauri-apps/api/window'
import WeatherGlyph from './WeatherGlyph.vue'
import WeatherScene from './WeatherScene.vue'
import AirQuality from './AirQuality.vue'
import ConnectionSettings from './ConnectionSettings.vue'
import UpdateCheck from './UpdateCheck.vue'
import {t,locale,languages,languageKey,preferredLanguage,setLanguage,conditionLabel,messageLabel,formatHour,formatDay,updated} from './i18n'
import DustFace from './DustFace.vue'
import LanguageFlag from './LanguageFlag.vue'
import {airKey,airGrade,airLifetime,refreshIntervalMs,visibleAir,receivedAir,readAir,type Observation} from './air'
import {outlook, icon, motion, tone, regions, type Snapshot} from './model'
import {searchKorea} from './korea'
const desktop='__TAURI_INTERNALS__' in window
const details=!desktop || getCurrentWindow().label==='details'
const place=ref(localStorage.getItem('region') || '')
const tabs=['hourly','weekly'] as const
type ForecastTab=typeof tabs[number]
const activeTab=ref<ForecastTab>(localStorage.getItem('forecast-tab')==='weekly'?'weekly':'hourly')
const horizontal=ref({
  hourly:localStorage.getItem('hourly-layout')!=='vertical',
  weekly:localStorage.getItem('weekly-layout')!=='vertical'
})
const horizontalWeek=computed(()=>horizontal.value.weekly)
function setLayout(isHorizontal:boolean){
  horizontal.value[activeTab.value]=isHorizontal
  localStorage.setItem(activeTab.value+'-layout',isHorizontal?'horizontal':'vertical')
}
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
interface City {name:string;admin1:string;country_code:string;latitude:number;longitude:number;code?:string}
function parseCity(region:string):City|null {
  try {const c=JSON.parse(region);return c && typeof c.name==='string' && typeof c.country_code==='string' && Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)?c:null}catch{return null}
}
const city=computed(()=>parseCity(place.value))
const domestic=computed(()=>!city.value || city.value.country_code==='KR')
const configured=ref(false)
const useKma=computed(()=>domestic.value && configured.value)
const placeName=computed(()=>city.value?.name ?? t(place.value))
function context(c:City){
  const country=new Intl.DisplayNames([locale.value],{type:'region'}).of(c.country_code)
  return [country,c.admin1].filter(Boolean).join(' · ')
}
const favoritesKey='favorite-regions-v1'
function regionId(region:string){
  const c=parseCity(region)
  return c?.code ?? (c ? [c.country_code,c.latitude,c.longitude].join('/') : region)
}
function readFavorites():string[]{
  try{
    const saved:unknown=JSON.parse(localStorage.getItem(favoritesKey) ?? '[]')
    if(!Array.isArray(saved))return []
    return saved.filter((item):item is string=>{
      if(typeof item!=='string')return false
      const c=parseCity(item)
      return regions.includes(item) || !!c && /^[A-Z]{2}$/.test(c.country_code)
    })
  }catch{return []}
}
const favorites=ref(readFavorites())
const selectedId=computed(()=>regionId(place.value))
const isFavorite=computed(()=>favorites.value.some(item=>regionId(item)===selectedId.value))
function toggleFavorite(){
  favorites.value=isFavorite.value
    ? favorites.value.filter(item=>regionId(item)!==selectedId.value)
    : [...favorites.value,place.value]
  localStorage.setItem(favoritesKey,JSON.stringify(favorites.value))
}
function favoriteName(region:string){
  const c=parseCity(region)
  return c ? c.name+' · '+(c.code && c.admin1 ? c.admin1.split(' ').at(-1) : c.country_code) : t(region)
}
const matches=ref<City[]>([]),searchStatus=ref('')
const faceGuide=[
  ['좋음','웃는 얼굴'],['보통','무표정한 얼굴'],['나쁨','마스크를 쓴 얼굴'],
  ['매우 나쁨','방독면을 쓴 얼굴'],['미확인','물음표 · 현재 등급을 확인할 수 없음'],
]
const showWheelCity=ref(false)
let wheelCityTimer:ReturnType<typeof setTimeout>|undefined
function cycleFavorite(steps:number){
  const saved=readFavorites()
  if(!saved.length || !Number.isInteger(steps) || !steps)return
  const current=saved.findIndex(item=>regionId(item)===selectedId.value)
  const start=current<0 && steps<0 ? 0 : current
  const next=((start+steps)%saved.length+saved.length)%saved.length
  if(regionId(saved[next])===selectedId.value)return
  choose(saved[next])
  showWheelCity.value=true
  wheelCityTimer=setTimeout(()=>{showWheelCity.value=false},1500)
}
const pickingCity=computed(()=>settings.value || !place.value)
const overseas=ref(!domestic.value)
const limit=ref(20)
const choices=computed(()=>overseas.value?[]:searchKorea(query.value))
watch([query,locale,pickingCity,overseas],([input,lang,open,global],_,onCleanup)=>{
  limit.value=20
  matches.value=[];searchStatus.value=''
  if(!global || !open || input.trim().length<2 || !desktop)return
  let active=true
  searchStatus.value='검색 중…'
  const timer=setTimeout(async()=>{
    try{const cities=await invoke<City[]>('search_cities',{name:input.trim(),language:lang})
      if(active){matches.value=cities;searchStatus.value=''}
    }catch{if(active)searchStatus.value='도시 검색 연결 실패'}
  },300)
  onCleanup(()=>{active=false;clearTimeout(timer)})
})
// Existing domestic cache entries were all AirKorea observations.
const modeledKorea=computed(()=>domestic.value && !configured.value)
const airId=computed(()=>modeledKorea.value?'open-meteo:'+selectedId.value:selectedId.value)
function savedAir(){return readAir(airId.value,place.value,!modeledKorea.value)}
const air=ref(savedAir())
let airRequest=0
async function refreshAir(){
  clearTimeout(airTimer)
  if(!place.value || !desktop || !details)return
  airTimer=setTimeout(refreshAir,refreshIntervalMs)
  const region=place.value,id=++airRequest
  try{
    const observation=await invoke<Observation>('air_quality',{region})
    if(region!==place.value || id!==airRequest)return
    air.value=receivedAir(air.value,observation,Date.now())
  }catch(e){
    if(region!==place.value || id!==airRequest)return
    air.value={...air.value,message:String(e)}
  }
  now.value=Date.now()
  localStorage.setItem(airKey(airId.value),JSON.stringify(air.value))
}
const now=ref(Date.now()), result=ref<Snapshot>({data:null,message:'',config:''})
watch(()=>air.value.fetched,(fetched,_,onCleanup)=>{
  now.value=Date.now()
  const remaining=fetched+airLifetime-now.value
  if(remaining<=0 || remaining>airLifetime)return
  const expiry=setTimeout(()=>{now.value=Date.now()},remaining)
  onCleanup(()=>clearTimeout(expiry))
},{immediate:true})
const shownAir=computed(()=>visibleAir(air.value,now.value))
const kmaForecast=computed(()=>result.value.data ? !result.value.data.global : useKma.value)
const view=computed(()=>outlook(result.value.data,now.value))
const temp=(n:number|null)=>n==null?'—':Math.round(n)+'°'
const pct=(n:number|null)=>n==null?'—':n+'%'
const grade=computed(()=>airGrade(air.value,now.value))
const title=computed(()=>{
  if(!place.value)return t('도시 선택')
  const weather=placeName.value+' · '+conditionLabel(view.value.text)+' · '+(view.value.temp==null?t('기온 정보 없음'):temp(view.value.temp)+'C')
  const obs=shownAir.value
  const lines=[weather,t('강수 확률')+' '+(view.value.pop==null?t('정보 없음'):pct(view.value.pop)),t('대기질')+' · '+t(grade.value)]
  if(obs)lines.push('PM10 '+t(obs.pm10.status)+'  /  PM2.5 '+t(obs.pm25.status),obs.time+' '+(obs.timezone ?? 'KST'))
  if(obs && air.value.message)lines.push(t('마지막 수신 자료 표시'))
  return lines.join('\r\n')
})
const scale=computed(()=>{const v=view.value.days.flatMap(d=>[d.min,d.max]).filter(n=>n!=null);return [Math.min(...v),Math.max(...v)]})
function position(n:number){const [lo,hi]=scale.value;return hi===lo?50:100*(n-lo)/(hi-lo)}
let seq=0
async function refresh(force=false){
  const region=place.value, id=++seq
  now.value=Date.now()
  if(!desktop || !region)return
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
function selectRegion(name:string){
  query.value=''
  settings.value=false
  if(name===place.value)return
  clearTimeout(wheelCityTimer)
  showWheelCity.value=false
  airRequest++
  place.value=name
  reloadSources()
}
function reloadSources(force=false){
  air.value=savedAir()
  result.value={data:null,message:'',config:''}
  void refreshAir()
  void refresh(force)
}
function keyChanged(saved:boolean){
  configured.value=saved
  if(domestic.value)reloadSources(true)
  localStorage.setItem('weather-key-changed',String(Date.now()))
}
function choose(name:string){
  localStorage.setItem('region',name)
  selectRegion(name)
}
function sync(e:StorageEvent){
  if(e.key===languageKey)locale.value=preferredLanguage()
  if(e.key===airKey(airId.value)){now.value=Date.now();air.value=savedAir()}
  if(e.key==='weather-key-changed')void loadKey()
  if(e.key===favoritesKey)favorites.value=readFavorites()
  if(e.key==='region')selectRegion(localStorage.getItem('region') || '')
  if(e.key==='refreshed')void refresh()
}
async function manual(){void refreshAir();await refresh(true);localStorage.setItem('refreshed',String(Date.now()))}
function close(){if(desktop)void invoke('dismiss_details')}
function key(e:KeyboardEvent){
  if(e.key!=='Escape' || e.isComposing)return
  if(settings.value)settings.value=false
  else close()
}
async function changeStartup(){try{await invoke('set_startup',{enabled:!enabled.value});enabled.value=!enabled.value}catch(e){result.value.message=String(e)}}
const sceneStart=ref(0)
function focus(){
  if(!details)return
  if(view.value.text==='구름많음')sceneStart.value++
  void refresh()
}
let timer:ReturnType<typeof setInterval>
let airTimer:ReturnType<typeof setTimeout>
let wheelListener:Promise<()=>void>|undefined
const widgetHovered=ref(false)
let hoverListener:Promise<()=>void>|undefined
async function loadKey(){
  if(desktop){
    try{configured.value=await invoke<boolean>('has_key')}
    catch(e){result.value.message=String(e);return}
  }
  reloadSources()
}
onMounted(()=>{
  document.body.classList.toggle('widget',!details)
  if(desktop && !details)wheelListener=getCurrentWindow().listen<number>('favorite-wheel',e=>cycleFavorite(e.payload))
  if(desktop && !details)hoverListener=getCurrentWindow().listen<boolean>('widget-hover',e=>{widgetHovered.value=e.payload})
  if(desktop && !details && !place.value)void invoke('toggle_details',{showOnly:true})
  void loadKey()
  if(desktop && details)void invoke<boolean>('startup').then(v=>enabled.value=v)
  timer=setInterval(()=>{void refresh()},60000)
  window.addEventListener('storage',sync);window.addEventListener('keydown',key);window.addEventListener('focus',focus)
})
onUnmounted(()=>{clearInterval(timer);clearTimeout(airTimer);window.removeEventListener('storage',sync);window.removeEventListener('keydown',key);window.removeEventListener('focus',focus)})
watch(title,t=>{if(desktop && !details)void invoke('tooltip',{text:t})},{immediate:true})
onUnmounted(()=>{clearTimeout(wheelCityTimer);void wheelListener?.then(stop=>stop());void hoverListener?.then(stop=>stop())})
</script>
<template>
<button v-if="!details" class="badge" :class="{'is-hovered':widgetHovered}" :title="title" :aria-label="title" @click="invoke('toggle_details')">
 <span v-if="showWheelCity" class="wheel-city" dir="auto">{{placeName}}</span>
 <template v-else>
 <span class="ring" :class="tone(view.pop)" :style="{'--fill':(view.pop ?? 0)+'%'}"><WeatherGlyph :text="view.text"/></span><b>{{temp(view.temp)}}<small v-if="view.temp!=null">C</small></b>
 <DustFace :grade="grade"/>
 </template>
</button>
<main v-else>
<header :class="{'settings-header':settings}">
  <div v-if="place" class="place-heading">
    <small>{{city?context(city):t('서울특별시 · 서초구')}}</small>
    <div class="place-row">
      <h1 :title="placeName">{{placeName}}</h1>
      <button v-if="!settings" class="favorite-toggle" :aria-pressed="isFavorite" @click="toggleFavorite">
        <span aria-hidden="true">{{isFavorite?'★':'☆'}}</span> {{t(isFavorite?'즐겨찾기 해제':'즐겨찾기 추가')}}
      </button>
    </div>
  </div>
  <h1 v-else>{{t('도시 선택')}}</h1>
  <nav>
    <button v-if="settings" class="back-weather" @click="settings=false"><span aria-hidden="true">←</span> {{t('날씨로 돌아가기')}}</button>
    <button v-else-if="place" class="header-icon" :aria-label="t('설정')" :title="t('설정')" @click="settings=true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="m9.8 3 .5-1h3.4l.5 2.2 1.6.9 2.1-.6 1.7 2.9-1.5 1.6v2l1.5 1.6-1.7 2.9-2.1-.6-1.6.9-.5 2.2h-3.4l-.5-2.2-1.6-.9-2.1.6-1.7-2.9L5.9 11V9L4.4 7.4l1.7-2.9 2.1.6 1.6-.9z" transform="translate(0 2)"/>
        <circle cx="12" cy="12" r="3.1"/>
      </svg>
    </button>
    <button class="header-icon close-popup" :aria-label="t('닫기')" :title="t('닫기')" @click="close">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 2.8v9.4M7.2 5.8a8.3 8.3 0 1 0 9.6 0"/></svg>
    </button>
  </nav>
</header>
<section v-if="pickingCity" class="settings"><h2 v-if="place">{{t('설정')}}</h2><div>{{t('언어')}}</div>
<div class="languages" role="group" :aria-label="t('언어')"><button v-for="(name,code) in languages" :key="code" :lang="code" :aria-pressed="locale===code" @click="setLanguage(code)"><LanguageFlag :language="code"/>{{name}}</button></div>

<details class="settings-fold region-search" :open="!place">
  <summary>{{t('지역 검색')}} <small v-if="place">{{placeName}}</small></summary>
  <div class="search-fields">
    <div class="forecast-layout">
      <button :aria-pressed="!overseas" @click="overseas=false">{{t('국내')}}</button>
      <button :aria-pressed="overseas" @click="overseas=true">{{t('해외')}}</button>
    </div>
    <label><input v-model="query" :aria-label="t('지역 검색')" :placeholder="t('도시 또는 동 이름')"></label>
    <button v-for="r in choices.slice(0,limit)" :key="r.region" @click="choose(r.region)">{{r.label}}</button>
    <button v-if="choices.length>limit" @click="limit+=20">{{t('더 보기')}} ({{limit}} / {{choices.length}})</button>
    <button v-for="c in matches" :key="JSON.stringify(c)" @click="choose(JSON.stringify(c))">{{c.name}} · {{context(c)}}</button>
    <small>{{overseas?'GeoNames · Open-Meteo':t('기상청 행정구역 · 오프라인 검색')}}</small><p v-if="searchStatus" role="status">{{t(searchStatus)}}</p><p v-else-if="query.trim().length>=2 && !choices.length && !matches.length">{{t('일치하는 지역이 없습니다.')}}</p>
  </div>
</details>
<template v-if="place"><ConnectionSettings :configured="configured" @saved="keyChanged"/>
<details class="settings-fold face-guide">
  <summary>{{t('대기질 얼굴 안내')}}</summary>
  <p>{{t('작업 표시줄에는 PM10과 PM2.5 중 더 나쁜 등급이 표시됩니다.')}}</p>
  <div v-for="[level,description] in faceGuide" :key="level" class="guide-row">
    <DustFace :grade="level"/><b>{{t(level)}}</b><span>{{t(description)}}</span>
  </div>
</details>
<label><input type="checkbox" :checked="enabled" @change="changeStartup"> {{t('Windows 로그인 시 시작')}}</label>
</template>
<UpdateCheck/>
</section>
<template v-else>
<div v-if="favorites.length" class="favorites" role="group" :aria-label="t('즐겨찾기')">
  <button v-for="item in favorites" :key="regionId(item)" :aria-current="regionId(item)===selectedId?'location':undefined" :title="parseCity(item)?.admin1" @click="choose(item)">{{favoriteName(item)}}</button>
</div>
<section class="current" :data-sky="motion(view.text)">
  <WeatherScene :key="sceneStart" :start-index="sceneStart" :hour="view.hours[0].hour" :date="view.days[0].date"
    :kind="motion(view.text)" :show-plane="view.text==='구름많음'"/>
  <div class="hero"><WeatherGlyph :text="view.text" class="hero-weather"/><strong>{{temp(view.temp)}}</strong><span>{{conditionLabel(view.text)}}</span></div>
<div class="metrics"><span>{{t('강수 확률')}} <b>{{pct(view.pop)}}</b></span><span>{{t('습도')}} <b>{{pct(view.humidity)}}</b></span><span>{{t('바람')}} <b>{{view.wind==null?'—':view.wind+' m/s'}}</b></span><span>{{t('체감')}} <b>{{temp(view.feels)}}</b></span></div></section>
<aside v-if="result.message" role="status">{{messageLabel(result.message)}} <small v-if="result.data && now-result.data.updated*1000>=refreshIntervalMs">{{t('저장된 예보 표시')}}</small><code v-if="result.message.includes('serviceKey')">{{result.config}}</code></aside>
<AirQuality :grade="grade" :modeled="!useKma" :observation="shownAir" :message="air.message"/>
<div class="forecast-tabs" role="tablist" :aria-label="t('예보 기간')" @keydown="tabKey">
  <button v-for="tab in tabs" :key="tab" role="tab" :id="tab+'-tab'" :aria-selected="activeTab===tab" :aria-controls="tab+'-panel'" :tabindex="activeTab===tab?0:-1" @click="selectTab(tab)">{{t(tab==='hourly'?'시간별 예보':'주간 날씨')}}</button>
</div>
<div class="forecast-layout" role="group" :aria-label="t('보기 방식')">
  <button :aria-pressed="!horizontal[activeTab]" @click="setLayout(false)"><span aria-hidden="true">↕</span> {{t('세로')}}</button>
  <button :aria-pressed="horizontal[activeTab]" @click="setLayout(true)"><span aria-hidden="true">↔</span> {{t('가로')}}</button>
</div>
<section id="hourly-panel" role="tabpanel" aria-labelledby="hourly-tab" :hidden="activeTab!=='hourly'" tabindex="0">
  <div class="hours" :class="{'hour-list':!horizontal.hourly}" :aria-label="t('24시간 예보')">
    <div v-for="(h,i) in view.hours" :key="i">
      <small>{{i===0?t('지금'):formatHour(h.hour)}}</small>
      <span><i :title="conditionLabel(h.text)">{{icon(h.text)}}</i> {{horizontal.hourly?'':conditionLabel(h.text)}}</span>
      <b>{{temp(h.temp)}}</b><small :title="t('강수 확률')">{{pct(h.pop)}}</small>
    </div>
  </div>
</section>
<section id="weekly-panel" role="tabpanel" aria-labelledby="weekly-tab" :hidden="activeTab!=='weekly'" tabindex="0">
<div v-if="!horizontalWeek" class="weeklabels"><span>{{t('날짜')}}</span><span>{{t('오전')}}</span><span>{{t('오후')}}</span><span>{{t('최저 · 최고')}}</span></div>
<div :class="{'week-strip':horizontalWeek}" :tabindex="horizontalWeek?0:undefined">
<div v-for="(d,i) in view.days" :key="d.date" class="day"><div><b>{{i===0?t('오늘'):formatDay(d.date,{weekday:'short'})}}</b><small>{{formatDay(d.date,{month:'numeric',day:'numeric'})}}</small></div>
<div v-for="(p,j) in [d.am,d.pm]" :key="j" class="half" :title="conditionLabel(p.text)">
  <small v-if="horizontalWeek">{{t(j===0?'오전':'오후')}}</small>
  <span>{{icon(p.text)}} {{conditionLabel(p.text)}}</span><small>{{pct(p.pop)}}</small>
</div>
<div class="range"><small v-if="horizontalWeek">{{t('최저 · 최고')}}</small><span>{{temp(d.min)}} / {{temp(d.max)}}</span><div><i v-if="d.min!=null && d.max!=null" :style="{left:position(d.min)+'%',width:Math.max(3,position(d.max)-position(d.min))+'%'}"></i></div></div></div>
</div>
<small>{{!kmaForecast?result.data?.basis:city?t('중기예보 기준 도시')+' · '+(result.data?.basis.split(' · ')[1] ?? '—'):t('중기예보 권역 · 서울·인천·경기 / 기온 · 서울')}}</small></section></template>
<footer v-if="place"><small :title="result.data?.basis">{{kmaForecast?t('기상청'):'Open-Meteo'}} · {{result.data?updated(Math.max(0,Math.floor((now/1000-result.data.updated)/60))):t('수신 대기')}}</small><button :disabled="busy" @click="manual">{{busy?t('조회 중…'):'↻ '+t('새로고침')}}</button></footer>
</main>
</template>
