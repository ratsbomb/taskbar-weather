// Run with Node on Windows. Exercise the shipped Vue component in Chromium.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp,readFile,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {createServer} from 'vite'
const vite=await createServer({server:{port:0,strictPort:false,host:'127.0.0.1'}})
await vite.listen()
const origin=vite.resolvedUrls.local[0]
const profile=await mkdtemp(path.join(tmpdir(),'weather-motion-'))
const proc=spawn(path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
 ['--headless','--disable-gpu','--disable-extensions','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,origin],{windowsHide:true,stdio:'ignore'})
let socket
try{
 let port
 for(let i=0;i<100&&!port;i++){
  try{port=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await delay(100)}
 }
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl)
 await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}))
 let id=0
 function call(method,params={}){
  const request=++id
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{socket.removeEventListener('message',handler);reject(Error(method+' timed out'))},45000)
   function handler(e){const msg=JSON.parse(e.data);if(msg.id!==request)return;clearTimeout(timer);socket.removeEventListener('message',handler);if(msg.error)reject(Error(msg.error.message));else resolve(msg.result)}
   socket.addEventListener('message',handler);socket.send(JSON.stringify({id:request,method,params}))
  })
 }
 const run=async(expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
 await call('Page.enable')
 // Edge already opens the Vite URL. Navigating again can discard the first evaluation.
 for(let i=0;i<100;i++){if(await run('!!document.querySelector("main")'))break;await delay(100)}
 assert.equal(await run("localStorage.getItem('region')"),null)
 assert.ok(await run("document.querySelector('.region-search').open"))
 assert.ok(await run("!!document.querySelector('.settings input') && !document.querySelector('[role=tabpanel]')"))
 const localResults=term=>run(`(()=>{
   const input=document.querySelector('.region-search input')
   input.value=${JSON.stringify(term)}
   input.dispatchEvent(new Event('input'))
   return Promise.resolve().then(()=>Array.from(document.querySelectorAll('.search-fields>button'),b=>b.textContent))
 })()`)
 assert.ok((await localResults('서울 서초구 방배동')).some(label=>label.includes('방배3동')))
 assert.ok((await localResults('제주 애월읍'))[0].includes('애월읍'))
 assert.ok((await localResults('평창 대관령면'))[0].includes('대관령면'))
 assert.ok((await localResults('부산 해운대구 우1동'))[0].includes('우제1동'))
 assert.ok((await localResults('중앙동')).length>10)
 await run("document.querySelector('.search-fields .forecast-layout button:last-child').click()")
 assert.deepEqual(await localResults('방배3동'),[])
 await run("document.querySelector('.search-fields .forecast-layout button:first-child').click()")
 await run("(()=>{const input=document.querySelector('.settings input');input.value='방배3동';input.dispatchEvent(new Event('input'))})()")
 await run("document.querySelector('.settings label + button').click()")
 assert.equal(await run("localStorage.getItem('region')"),'방배3동')
 assert.ok(await run("(()=>{const [a,b]=Array.from(document.querySelectorAll('header .header-icon svg'),el=>el.getBoundingClientRect());return a.top===b.top && a.height===b.height})()"))
 const point=await run("(()=>{const r=document.querySelector('h1').getBoundingClientRect();return {x:r.x+1,y:r.y+r.height/2}})()")
 assert.equal(await run("document.querySelector('[role=tabpanel]:not([hidden])').id"),'hourly-panel')
 assert.equal(await run("document.querySelector('.forecast-layout button:last-child').getAttribute('aria-pressed')"),'true')
 await run("document.querySelector('.forecast-layout button:first-child').click()")
 assert.equal(await run("document.querySelectorAll('.hour-list>div').length"),24)
 await run("document.querySelector('#weekly-tab').click()")
 assert.equal(await run("document.querySelector('#weekly-panel:not([hidden])').querySelectorAll('.day').length"),7)
 assert.equal(await run("document.querySelector('#hourly-panel').getClientRects().length"),0)
 assert.equal(await run("document.querySelector('.forecast-layout button:last-child').getAttribute('aria-pressed')"),'true')
 assert.equal(await run("document.querySelectorAll('.week-strip .day').length"),7)
 assert.ok(await run("(()=>{const strip=document.querySelector('.week-strip');strip.style.width='360px';strip.scrollLeft=strip.scrollWidth;return strip.scrollLeft>0 && strip.lastElementChild.getBoundingClientRect().right<=strip.getBoundingClientRect().right+1})()"))
 await run("document.documentElement.dataset.weekReload='pending'")
 await call('Page.reload')
 for(let i=0;i<100;i++){if(await run("!document.documentElement.dataset.weekReload && document.querySelector('#weekly-tab')?.getAttribute('aria-selected')==='true'"))break;await delay(100)}
 assert.equal(await run("document.querySelectorAll('.week-strip .half').length"),14)
 await run("document.querySelector('.forecast-layout button:first-child').click()")
 assert.equal(await run("document.querySelector('.week-strip')"),null)
 assert.ok(await run("!!document.querySelector('#weekly-panel:not([hidden])')"))
 await run("document.querySelector('#weekly-tab').focus()")
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft'})
 assert.equal(await run("document.activeElement.id"),'hourly-tab')
 assert.equal(await run("document.querySelectorAll('.hour-list>div').length"),24)
 await run("document.querySelector('.forecast-layout button:last-child').click()")
 assert.ok(await run("!document.querySelector('.hour-list') && !document.querySelector('.week-strip')"))
 assert.equal(await run("document.querySelector('#hourly-panel:not([hidden])').querySelectorAll('.hours>div').length"),24)
 console.log('Verified forecast tab switching, persistence, keyboard focus and 24-hour/7-day views.')
 await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1})
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+80,y:point.y,buttons:1})
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+80,y:point.y,button:'left'})
 assert.equal(await run('window.getSelection().toString()'),'')
 assert.ok(await run("Array.from(document.querySelectorAll('main h1,main .day b,main button')).every(el=>getComputedStyle(el).userSelect==='none')"))
 await run(`(() => {
   const observation={station:'',time:'2026-12-16 16:00',pm10:{value:82,status:'나쁨'},pm25:{value:80,status:'매우 나쁨'}}
   localStorage.setItem('air-quality-v2:open-meteo:방배3동',JSON.stringify({observation,message:'',fetched:Date.now()}))
   window.dispatchEvent(new StorageEvent('storage',{key:'air-quality-v2:open-meteo:방배3동'}))
 })()`)
 assert.match(await run("document.querySelector('footer small').textContent"),/Open-Meteo/)
 assert.match(await run("document.querySelector('.air').textContent"),/Open-Meteo · CAMS/)
 assert.deepEqual(await run("Array.from(document.querySelectorAll('.air .dust-face'),el=>el.dataset.grade)"),['나쁨','매우 나쁨'])
 assert.equal(await run("document.querySelector('.readings').dataset.grade"),'매우 나쁨')
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 assert.equal(await run("document.querySelectorAll('.airflow circle').length"),30)
 assert.equal(await run("document.querySelector('.airflow circle').getAnimations()[0].playState"),'running')
 assert.ok(await run(`(async()=>{const p=document.querySelector('.airflow circle'),x=p.getBoundingClientRect().x;await new Promise(resolve=>setTimeout(resolve,250));return Math.abs(p.getBoundingClientRect().x-x)>1})()`))
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 assert.equal(await run("document.querySelector('.airflow circle').getAnimations()[0].playState"),'paused')
 await run(`(()=>{
   const state=JSON.parse(localStorage.getItem('air-quality-v2:open-meteo:방배3동'))
   state.observation.pm25={value:55,status:'나쁨'}
   localStorage.setItem('air-quality-v2:open-meteo:방배3동',JSON.stringify(state))
   window.dispatchEvent(new StorageEvent('storage',{key:'air-quality-v2:open-meteo:방배3동'}))
 })()`)
 assert.deepEqual(await run(`(()=>{
   const face=document.querySelector('.readings .shared-face')
   const values=Array.from(document.querySelectorAll('.readings strong'))
   return [document.querySelectorAll('.air .dust-face').length,face.dataset.grade,
     face.getBoundingClientRect().width,face.getBoundingClientRect().right<values[0].getBoundingClientRect().left,
     ...values.map(el=>el.textContent)]
 })()`),[1,'나쁨',52,true,'82','55'])
 await run(`(()=>{
   const key='air-quality-v2:open-meteo:방배3동'
   const state=JSON.parse(localStorage.getItem(key))
   localStorage.setItem(key,JSON.stringify({...state,message:'HTTP 503',fetched:Date.now()-3600000+1500}))
   window.dispatchEvent(new StorageEvent('storage',{key}))
 })()`)
 assert.equal(await run("document.querySelector('.air .dust-face').dataset.grade"),'나쁨')
 assert.ok(await run("!!document.querySelector('.air p span')"))
 await delay(1650)
 assert.deepEqual(await run("Array.from(document.querySelectorAll('.air strong'),el=>el.textContent)"),['—','—'])
 assert.equal(await run("document.querySelector('.air .dust-face').dataset.grade"),'미확인')
 await run("document.querySelector('header nav button').click()")
 assert.equal(await run("document.querySelector('.region-search').open"),false)
 assert.equal(await run("document.querySelectorAll('.settings .update-check').length"),1)
 assert.match(await run("document.querySelector('.update-check h2 span').textContent"),/^v\d+\.\d+\.\d+$/)
 assert.ok(await run("document.querySelector('.settings > label:has(input[type=checkbox]) + .update-check:last-child') !== null"))
 assert.equal(await run("document.querySelector('.connection').open"),true)
 await run("document.querySelector('.face-guide summary').click()")
 assert.deepEqual(await run("Array.from(document.querySelectorAll('.guide-row .dust-face'),e=>e.dataset.grade)"),['좋음','보통','나쁨','매우 나쁨','미확인'])
 for(const [lang,heading,location,checkButton] of [['en','Settings','Bangbae 3-dong','Test connection'],['ja','設定','方背3洞','接続を確認'],['ko','설정','방배3동','연결 확인']]){
   assert.ok(await run(`document.querySelector('.languages button[lang="${lang}"] svg[aria-hidden=true]').getBoundingClientRect().width>0`))
   await run(`document.querySelector('.languages button[lang="${lang}"]').click()`)
   assert.equal(await run("document.documentElement.lang"),lang)
   assert.equal(await run("document.querySelector('.back-weather').textContent.trim()"),'← '+({en:'Back to weather',ja:'天気に戻る',ko:'날씨로 돌아가기'}[lang]))
   assert.equal(await run("document.querySelector('.settings h2').textContent"),heading)
   assert.equal(await run("document.querySelector('main h1').textContent"),location)
   assert.equal(await run("document.querySelector('.connection .actions button:last-child').textContent"),checkButton)
   assert.equal(await run("document.querySelector('input[type=password]').value"),'')
 }
 assert.deepEqual(await run("Array.from(document.querySelectorAll('.connection a'),a=>a.href)"),['15084084','15059468','15073861'].map(id=>'https://www.data.go.kr/data/'+id+'/openapi.do'))
 await run(`window.__updateCalls=[];window.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
   window.__updateCalls.push(cmd)
   if(cmd==='install_update'){window.__version=args.version;throw Error('failed')}
   if(cmd==='check_update'){
     if(window.__offline)throw Error('offline')
     return {installed:'1.0.0',latest:'1.0.1',available:true}
   }
 }}`)
 assert.deepEqual(await run("window.__updateCalls"),[])
 await run("document.querySelector('.update-check button').click()")
 assert.match(await run("document.querySelector('.update-check [role=status]').textContent"),/새 버전이 있습니다/)
 await run("document.querySelector('.update-check button:last-child').click()")
 assert.deepEqual(await run("window.__updateCalls"),['check_update','open_release'])
 await run("document.querySelector('.update-check [role=status] + button').click()")
 assert.equal(await run('window.__version'),'1.0.1')
 assert.match(await run("document.querySelector('.update-check [role=status]').textContent"),/실패/)
 await run("window.__offline=true;document.querySelector('.update-check button').click()")
 assert.match(await run("document.querySelector('.update-check [role=status]').textContent"),/다시 시도/)
 await run(`(()=>{window.__keyCalls=[];window.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
   if(cmd==='save_key'||cmd==='check_services')window.__keyCalls.push([cmd,args.key])
   if(cmd==='remove_key')window.__keyCalls.push([cmd])
   return cmd==='check_services'?[null,'HTTP 403',null]:undefined
 }};const input=document.querySelector('input[type=password]');input.value='fixture-only';input.dispatchEvent(new Event('input'));})()`)
 await run("document.querySelector('.connection .actions button:last-child').click()")
 assert.deepEqual(await run("Array.from(document.querySelectorAll('.connection li span'),el=>el.textContent)"),['연결됨','HTTP 403','연결됨'])
 await run("document.querySelector('.connection .actions button').click()")
 assert.equal(await run("document.querySelector('.connection').open"),false)
 assert.equal(await run("document.querySelector('input[type=password]').value"),'')
 await run("document.querySelector('.connection .actions button:last-child').click()")
 assert.deepEqual(await run("window.__keyCalls"),[['check_services','fixture-only'],['save_key','fixture-only'],['check_services',null]])
 assert.match(await run("document.querySelector('footer small').textContent"),/기상청/)
 await run("document.querySelector('.connection summary').click()")
 await run("document.querySelector('.remove-key button').click()")
 assert.equal(await run("window.__keyCalls.length"),3)
 await run("document.querySelector('.remove-key button').click()")
 assert.deepEqual(await run("window.__keyCalls.at(-1)"),['remove_key'])
 assert.match(await run("document.querySelector('footer small').textContent"),/Open-Meteo/)
 await run("delete window.__TAURI_INTERNALS__")
 assert.equal(await run("getComputedStyle(document.querySelector('input:not([type])')).userSelect"),'text')
 console.log('Popup drag selection disabled; search input remains editable.')
 const mod=(await (await fetch(origin+'src/main.ts')).text()).match(/from "([^"]*vue\.js[^"]*)"/)?.[1]
 assert.ok(mod,'Vite Vue module URL')
 await run(`(async()=>{
   const {createApp,h}=await import(${JSON.stringify(mod)})
   const {default:Scene}=await import('/src/WeatherScene.vue')
   const host=document.body.appendChild(document.createElement('div'))
   host.id='scene-test'
   createApp({render:()=>['sun','cloud','rain','snow'].map(kind=>
     h('section',{class:'current','data-sky':kind},[h(Scene,{kind,showPlane:kind==='cloud',random:()=>.5})])
   )}).mount(host)
 })()`)
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 assert.ok(await run("Array.from(document.querySelectorAll('#scene-test .sky-scene')).every(el=>el.getAnimations({subtree:true}).length>0)"))
 assert.equal(await run("document.querySelectorAll('#scene-test .aircraft').length"),1)
 assert.ok(await run(`(()=>{
   const plane=document.querySelector('#scene-test .aircraft')
   const mask=getComputedStyle(plane.parentElement).maskImage
   if(!mask.includes('cloud-sky') || mask.includes('data:'))return false
   const animation=plane.getAnimations()[0]
   animation.pause()
   animation.currentTime=0
   const start=plane.getBoundingClientRect()
   const bounds=plane.parentElement.getBoundingClientRect()
   if(start.x<bounds.left || start.x>bounds.left+bounds.width*.5)return false
   animation.currentTime=2000
   const end=plane.getBoundingClientRect()
   return end.x>start.x && end.x-start.x<bounds.width*.1 && end.y<start.y && getComputedStyle(plane.parentElement).maskImage!=='none'
 })()`))
 for(const [type,seconds,next] of [['jet',28,'prop'],['prop',36,'duo'],['duo',31,'balloon'],['balloon',54,'jet']]){
   assert.deepEqual(await run(`(()=>{
     const plane=document.querySelector('#scene-test .aircraft')
     const animation=plane.getAnimations()[0]
     animation.finish()
     return [plane.dataset.plane,animation.effect.getTiming().duration]
   })()`),[type,seconds*1000])
   for(let i=0;i<50 && !await run(`!!document.querySelector('#scene-test [data-plane="${next}"]')`);i++)await delay(30)
   assert.equal(await run("document.querySelector('#scene-test .aircraft').dataset.plane"),next)
 }
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 assert.equal(await run("document.querySelector('#scene-test').getAnimations({subtree:true}).length"),0)
 assert.equal(await run("document.querySelector('#scene-test .flight').getClientRects().length"),0)
 await run("document.querySelector('#scene-test').remove()")
 assert.deepEqual(await run(`(async()=>{
   const {createApp,h}=await import(${JSON.stringify(mod)})
   const {default:Scene}=await import('/src/WeatherScene.vue')
   return [['20261219',19,.5],['20261220',0,.5],['20261231',23,0],['20270101',6,.5],['20270102',12,.009]].map(([date,hour,roll])=>{
     const root=document.createElement('div')
     const app=createApp({render:()=>h(Scene,{kind:'cloud',showPlane:true,date,hour,random:()=>roll})})
     app.mount(root)
     const result=[root.querySelector('.aircraft').dataset.plane,!!root.querySelector('.lights')]
     app.unmount()
     return result
   })
 })()`),[['jet',true],['sleigh',false],['sleigh',false],['jet',false],['ufo',false]])
 await run(`(async()=>{const {createApp,h}=await import(${JSON.stringify(mod)});const {default:Face}=await import('/src/DustFace.vue');const host=document.body.appendChild(document.createElement('div'));host.id='face-preview';host.style.cssText='position:fixed;top:0;left:0;z-index:9;display:flex;gap:12px;padding:10px;background:#20252b;color:white;text-align:center';createApp({render:()=>['좋음','보통','나쁨','매우 나쁨'].map(grade=>h('div',{style:'display:grid;justify-items:center;gap:4px;min-width:50px;font-size:12px'},[h(Face,{grade}),grade]))}).mount(host)})()`)
 const faceShapes=await run("Array.from(document.querySelectorAll('#face-preview svg')).map(el=>el.innerHTML)")
 assert.equal(new Set(faceShapes).size,4)
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 const scales=await run(`Array.from(document.querySelectorAll('#face-preview .eyes'),eyes=>{
   const [animation]=eyes.getAnimations()
   const {duration,delay}=animation.effect.getTiming()
   animation.pause()
   return [0.5,0.982,0.9999].map(phase=>{
     animation.currentTime=Number(delay)+Number(duration)*(1+phase)
     return new DOMMatrix(getComputedStyle(eyes).transform).d
   })
 })`)
 assert.equal(scales.length,4)
 assert.ok(scales.every(([open,closed,reopened])=>open===1 && closed<0.2 && reopened>0.99))
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 assert.equal(await run("document.querySelector('#face-preview').getAnimations({subtree:true}).length"),0)
 const clip=await run("(()=>{const {x,y,width,height}=document.querySelector('#face-preview').getBoundingClientRect();return {x,y,width,height,scale:2}})()")
 const preview=await call('Page.captureScreenshot',{format:'png',clip})
 await mkdir('src-tauri/target/face-tabs',{recursive:true})
 await writeFile('src-tauri/target/face-tabs/faces.png',Buffer.from(preview.data,'base64'))
 await run("document.querySelector('#face-preview').remove()")
 await run(`(async()=>{const {createApp,h}=await import(${JSON.stringify(mod)});const {default:Glyph}=await import('/src/WeatherGlyph.vue');const host=document.body.appendChild(document.createElement('div'));createApp({render:()=>h('div',['맑음','비','눈','흐림','정보 없음'].map(text=>h(Glyph,{text})))}).mount(host)})()`)
 const names=()=>run("Array.from(document.querySelectorAll('.sky')).map(el=>el.getAnimations({subtree:true}).map(a=>a.animationName))")
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 const moving=await names()
 for(const [i,name] of ['sunlight','rainfall','snowfall','cloud-drift'].entries())assert.ok(moving[i].some(n=>n.includes(name)))
 assert.deepEqual(moving[4],[])
 const drift=await run("(()=>{const el=document.querySelector('.cloud .glyph'),a=el.getAnimations()[0];a.pause();a.currentTime=0;const start=getComputedStyle(el).transform;a.currentTime=5900;return [start,getComputedStyle(el).transform]})()")
 assert.notEqual(...drift)
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 assert.ok((await names()).every(list=>list.length===0))
 await run("document.querySelector('header nav button').click()")
 await call('Emulation.setDeviceMetricsOverride',{width:430,height:620,deviceScaleFactor:1,mobile:false})
 assert.equal(await run("document.querySelector('.favorites')"),null)
 await run("document.querySelector('.favorite-toggle').click()")
 const aligned=()=>run(`(()=>{
   const title=document.querySelector('header h1').getBoundingClientRect()
   const toggle=document.querySelector('header h1 + .favorite-toggle').getBoundingClientRect()
   const nav=document.querySelector('header nav').getBoundingClientRect()
   return title.width>0 && title.right<=toggle.left && toggle.right<=nav.left &&
     Math.abs(title.top+title.height/2-toggle.top-toggle.height/2)<1
 })()`)
 for(const lang of ['en','ja','ko']){
   await run(`localStorage.setItem('weather-language','${lang}');window.dispatchEvent(new StorageEvent('storage',{key:'weather-language'}))`)
   assert.ok(await aligned(),lang)
 }
 assert.match(await run("document.querySelector('.favorite-toggle').textContent"),/즐겨찾기 해제/)
 const tokyo=JSON.stringify({name:'도쿄',country_code:'JP',admin1:'도쿄도',latitude:35.69,longitude:139.69})
 await run("localStorage.setItem('region',"+JSON.stringify(tokyo)+");window.dispatchEvent(new StorageEvent('storage',{key:'region'}))")
 await run("document.querySelector('.favorite-toggle').click()")
 await run("document.documentElement.dataset.beforeReload='yes'")
 await call('Page.reload')
 for(let i=0;i<100;i++){if(await run("!document.documentElement.dataset.beforeReload && document.querySelectorAll('.favorites button').length===2"))break;await delay(100)}
 assert.equal(await run("document.querySelector('h1').textContent"),'도쿄')
 await run("document.querySelectorAll('.favorites button')[0].click()")
 assert.equal(await run("document.querySelector('h1').textContent"),'방배3동')
 await run("document.querySelectorAll('.favorites button')[1].click()")
 assert.equal(await run("document.querySelector('h1').textContent"),'도쿄')
 await run("document.querySelector('.favorite-toggle').click()")
 assert.equal(await run("document.querySelectorAll('.favorites button').length"),1)
 assert.match(await run("document.querySelector('.favorite-toggle').textContent"),/즐겨찾기 추가/)
 const longCity=JSON.stringify({...JSON.parse(tokyo),name:'Very long city name for checking overflow'})
 await run("localStorage.setItem('region',"+JSON.stringify(longCity)+");window.dispatchEvent(new StorageEvent('storage',{key:'region'}))")
 assert.ok(await aligned())
 await run("localStorage.setItem('region',"+JSON.stringify(tokyo)+");window.dispatchEvent(new StorageEvent('storage',{key:'region'}))")
 assert.equal(await run("document.querySelector('h1').textContent"),'도쿄')
 console.log('Verified saving, reopening, switching and removing favorites.')
 console.log('Verified four weather animations, cloud travel, and reduced motion in Edge.')
}finally{socket?.close();proc.kill();await vite.close()}
