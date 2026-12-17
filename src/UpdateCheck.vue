<script setup lang="ts">
import {ref} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import {t} from './i18n'
import {version} from '../package.json'
const busy=ref(false), error=ref('')
const result=ref<{installed:string;latest:string;available:boolean}|null>(null)
async function check(){
  if(busy.value)return
  busy.value=true;error.value='';result.value=null
  try{result.value=await invoke('check_update')}
  catch{error.value='업데이트를 확인할 수 없습니다. 잠시 후 다시 시도하세요.'}
  finally{busy.value=false}
}
async function openRelease(){
  try{await invoke('open_release')}
  catch{error.value='링크 열기 실패'}
}
</script>
<template>
<section class="update-check">
  <h2>{{t('업데이트')}} <span>v{{version}}</span></h2>
  <button :disabled="busy" @click="check">{{t(busy?'업데이트 확인 중…':'업데이트 확인')}}</button>
  <div role="status">
    <small v-if="error">{{t(error)}}</small>
    <template v-else-if="result"><div>{{t(result.available?'새 버전이 있습니다.':'사용 가능한 업데이트가 없습니다.')}}</div>
    <small>{{t('최신 공개 버전')}} v{{result.latest}}</small></template>
  </div>
  <button v-if="result?.available" @click="openRelease">{{t('릴리스 페이지 열기')}} ↗</button>
</section>
</template>
<style scoped>
.update-check{border-top:1px solid var(--line);margin-top:5px;padding-top:13px}
.update-check h2{justify-content:flex-start;align-items:baseline;gap:6px;margin:0 0 9px;font-size:17px}
.update-check h2 span{font-size:14px;font-weight:600;color:var(--muted)}
.settings .update-check button{padding:5px 10px;border:1px solid var(--line);color:var(--ink);font-size:13px;border-radius:6px}
[role=status]:not(:empty){margin:8px 0;font-size:12px;line-height:1.5}
</style>
