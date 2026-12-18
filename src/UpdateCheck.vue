<script setup lang="ts">
import {ref} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import {t} from './i18n'
import {version} from '../package.json'
const busy=ref(false), installing=ref(false), error=ref('')
const result=ref<{installed:string;latest:string;available:boolean}|null>(null)
async function check(){
  if(busy.value||installing.value)return
  busy.value=true;error.value='';result.value=null
  try{result.value=await invoke('check_update')}
  catch{error.value='업데이트를 확인할 수 없습니다. 잠시 후 다시 시도하세요.'}
  finally{busy.value=false}
}
async function install(){
  if(!result.value?.available||installing.value)return
  installing.value=true;error.value=''
  try{await invoke('install_update',{version:result.value.latest})}
  catch{
    installing.value=false
    error.value='업데이트에 실패했습니다. 다시 확인하거나 릴리스 페이지에서 설치하세요.'
  }
}
async function openRelease(){
  try{await invoke('open_release')}
  catch{error.value='링크 열기 실패'}
}
</script>
<template>
<section class="update-check">
  <h2>{{t('업데이트')}} <span>v{{version}}</span></h2>
  <button :disabled="busy||installing" @click="check">{{t(busy?'업데이트 확인 중…':'업데이트 확인')}}</button>
  <div role="status">
    <small v-if="installing">{{t('설치 파일 다운로드 및 검증 중…')}}</small>
    <small v-else-if="error">{{t(error)}}</small>
    <template v-else-if="result"><div>{{t(result.available?'새 버전이 있습니다.':'사용 가능한 업데이트가 없습니다.')}}</div>
    <small>{{t('최신 공개 버전')}} v{{result.latest}}</small></template>
  </div>
  <template v-if="result?.available">
    <button :disabled="installing" @click="install">{{t('설치 후 앱 재시작')}}</button>
    <button :disabled="installing" @click="openRelease">{{t('릴리스 페이지 열기')}} ↗</button>
  </template>
</section>
</template>
<style scoped>
.update-check{border-top:1px solid var(--line);margin-top:5px;padding-top:13px}
.update-check h2{justify-content:flex-start;align-items:baseline;gap:6px;margin:0 0 9px;font-size:17px}
.update-check h2 span{font-size:14px;font-weight:600;color:var(--muted)}
.update-check button+button{margin-left:6px}
.settings .update-check button{padding:5px 10px;border:1px solid var(--line);color:var(--ink);font-size:13px;border-radius:6px}
[role=status]:not(:empty){margin:8px 0;font-size:12px;line-height:1.5}
</style>
