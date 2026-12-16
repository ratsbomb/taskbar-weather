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
   const timer=setTimeout(()=>{socket.removeEventListener('message',handler);reject(Error(method+' timed out'))},15000)
   function handler(e){const msg=JSON.parse(e.data);if(msg.id!==request)return;clearTimeout(timer);socket.removeEventListener('message',handler);if(msg.error)reject(Error(msg.error.message));else resolve(msg.result)}
   socket.addEventListener('message',handler);socket.send(JSON.stringify({id:request,method,params}))
  })
 }
 const run=async(expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
 await call('Page.enable')
 await call('Page.navigate',{url:origin})
 for(let i=0;i<100;i++){if(await run('!!document.querySelector("main")'))break;await delay(100)}
 const point=await run("(()=>{const r=document.querySelector('h1').getBoundingClientRect();return {x:r.x+1,y:r.y+r.height/2}})()")
 assert.equal(await run("document.querySelector('[role=tabpanel]:not([hidden])').id"),'hourly-panel')
 await run("document.querySelector('#weekly-tab').click()")
 assert.equal(await run("document.querySelector('#weekly-panel:not([hidden])').querySelectorAll('.day').length"),7)
 assert.equal(await run("document.querySelector('#hourly-panel').getClientRects().length"),0)
 await call('Page.reload')
 for(let i=0;i<100;i++){if(await run("document.querySelector('#weekly-tab')?.getAttribute('aria-selected')==='true'"))break;await delay(100)}
 assert.ok(await run("!!document.querySelector('#weekly-panel:not([hidden])')"))
 await run("document.querySelector('#weekly-tab').focus()")
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft'})
 assert.equal(await run("document.activeElement.id"),'hourly-tab')
 assert.equal(await run("document.querySelector('#hourly-panel:not([hidden])').querySelectorAll('.hours>div').length"),24)
 console.log('Verified forecast tab switching, persistence, keyboard focus and 24-hour/7-day views.')
 await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1})
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+80,y:point.y,buttons:1})
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+80,y:point.y,button:'left'})
 assert.equal(await run('window.getSelection().toString()'),'')
 assert.ok(await run("Array.from(document.querySelectorAll('main h1,main .day b,main button')).every(el=>getComputedStyle(el).userSelect==='none')"))
 await run(`(() => {
   const observation={station:'서초구',time:'2026-12-16 16:00',pm10:{value:82,status:'나쁨'},pm25:{value:80,status:'매우 나쁨'}}
   localStorage.setItem('air-quality-v1',JSON.stringify({observation,message:'',fetched:Date.now()}))
   window.dispatchEvent(new StorageEvent('storage',{key:'air-quality-v1'}))
 })()`)
 assert.deepEqual(await run("Array.from(document.querySelectorAll('.air .dust-face'),el=>el.dataset.grade)"),['나쁨','매우 나쁨'])
 await run("document.querySelector('[aria-label=설정]').click()")
 assert.equal(await run("getComputedStyle(document.querySelector('input:not([type])')).userSelect"),'text')
 console.log('Popup drag selection disabled; search input remains editable.')
 const mod=(await (await fetch(origin+'src/main.ts')).text()).match(/from "([^"]*vue\.js[^"]*)"/)?.[1]
 assert.ok(mod,'Vite Vue module URL')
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
 console.log('Verified four weather animations, cloud travel, and reduced motion in Edge.')
}finally{socket?.close();proc.kill();await vite.close()}
