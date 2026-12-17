import test from 'node:test'
import assert from 'node:assert/strict'
import {airGrade,visibleAir,receivedAir,readAir,airKey,refreshIntervalMs,airLifetime} from '../src/air.ts'
test('air refresh runs every half hour with a separate one-hour expiry',()=>{
  assert.equal(refreshIntervalMs,1_800_000)
  assert.equal(airLifetime,3_600_000)
})
const reading=(status,value=10)=>({status,value})
const snapshot=(pm10,pm25)=>({observation:{pm10,pm25},message:'',fetched:1000})
test('widget shows the worse available hourly grade in either order',()=>{
  const grades=['좋음','보통','나쁨','매우 나쁨']
  for(const [i,a] of grades.entries())for(const [j,b] of grades.entries()){
    assert.equal(airGrade(snapshot(reading(a),reading(b)),1000),grades[Math.max(i,j)])
  }
})
test('unavailable measurements, failures and expired responses',()=>{
  const unavailable=reading('자료 없음',null)
  const single=snapshot(unavailable,reading('좋음',0))
  assert.equal(airGrade(single,1000),'좋음')
  assert.equal(airGrade(snapshot(unavailable,unavailable),1000),'미확인')
  const failure={...single,message:'연결 실패'}
  assert.equal(airGrade(failure,3_600_999),'좋음')
  assert.equal(airGrade(failure,3_601_000),'미확인')
  assert.equal(visibleAir(single,3_601_000),null)
  assert.equal(visibleAir({...failure,observation:null},2000),null)
  const missing=receivedAir(failure,snapshot(unavailable,unavailable).observation,3000)
  assert.equal(missing.fetched,1000)
  assert.equal(visibleAir(missing,4000),single.observation)
  const recovered=receivedAir(missing,snapshot(reading('보통'),unavailable).observation,4_000_000)
  assert.equal(recovered.message,'')
  assert.equal(airGrade(recovered,4_000_000),'보통')
})
test('air readings stay with their city across favorite switches and upgrades',()=>{
  const state=snapshot(reading('좋음'),reading('보통'))
  const values=new Map([['air-region','방배3동'],['air-quality-v1',JSON.stringify(state)]])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null}})
  assert.deepEqual(readAir('방배3동','방배3동'),state)
  assert.equal(readAir('open-meteo:방배3동','방배3동',false).observation,null)
  assert.equal(readAir('Tokyo','Tokyo').observation,null)
  values.set(airKey('Tokyo'),JSON.stringify({...state,fetched:3000}))
  assert.equal(readAir('Tokyo','Tokyo').fetched,3000)
  assert.equal(readAir('방배3동','방배3동').fetched,1000)
})
