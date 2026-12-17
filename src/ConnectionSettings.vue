<script setup lang="ts">
import {onMounted, ref, watch} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import {t,messageLabel} from './i18n'
const emit=defineEmits<{saved:[]}>()
const services=[
  {id:'15084084',name:'기상청 단기예보'},
  {id:'15059468',name:'기상청 중기예보'},
  {id:'15073861',name:'에어코리아 대기오염정보'}
]
const draft=ref(''),configured=ref<boolean|null>(null),busy=ref(false),notice=ref('')
const results=ref<(string|null)[]>([])
const desktop='__TAURI_INTERNALS__' in window
onMounted(async()=>{try{configured.value=desktop?await invoke<boolean>('has_key'):false}catch(e){configured.value=false;notice.value=String(e)}})
watch(draft,()=>{results.value=[];notice.value=''})
async function save(){
  if(!draft.value.trim()||busy.value)return
  busy.value=true
  try{
    await invoke('save_key',{key:draft.value.trim()})
    draft.value='';configured.value=true;emit('saved')
    await Promise.resolve();notice.value='저장 완료'
  }catch(e){notice.value=String(e)}finally{busy.value=false}
}
async function check(){
  busy.value=true;notice.value='확인 중…';results.value=[]
  try{results.value=await invoke('check_services',{key:draft.value.trim()||null});notice.value=''}
  catch(e){notice.value=String(e)}finally{busy.value=false}
}
async function open(id:string,event:MouseEvent){
  if(!desktop)return
  event.preventDefault()
  try{await invoke('open_service',{id})}catch(e){notice.value=String(e)}
}
</script>
<template>
<details class="connection settings-fold" :open="configured===false">
<summary>{{t('개인 API 키')}} <small v-if="configured">{{t('저장된 키 있음')}}</small></summary>
<label>{{t('공공데이터포털에서 발급한 원본(Decoding) 키를 입력하세요.')}}
<input v-model="draft" type="password" autocomplete="off" spellcheck="false" :disabled="busy" :placeholder="t(configured?'저장된 키 있음':'키를 입력하세요')" @keydown.enter.prevent="save"></label>
<div class="actions"><button :disabled="busy||!draft.trim()" @click="save">{{t('키 저장')}}</button><button :disabled="busy||(!configured&&!draft.trim())" @click="check">{{t('연결 확인')}}</button></div>
<small role="status">{{messageLabel(notice)}}</small>
<h2>{{t('서비스 신청')}}</h2>
<ul><li v-for="(service,i) in services" :key="service.id"><a :href="'https://www.data.go.kr/data/'+service.id+'/openapi.do'" target="_blank" rel="noopener noreferrer" @click="open(service.id,$event)">{{t(service.name)}} ↗</a><span v-if="results.length" role="status">{{results[i]?messageLabel(results[i]!):t('연결됨')}}</span></li></ul>
</details>
</template>
<style scoped>
.connection label{font-size:12px}.actions{display:flex;gap:8px;margin:6px 0}.actions button{border:1px solid var(--line)}ul{padding:0;margin:0;list-style:none}li{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:5px 0;border-bottom:1px solid var(--line);font-size:12px}li a{color:var(--accent)}li span{max-width:50%}
</style>
