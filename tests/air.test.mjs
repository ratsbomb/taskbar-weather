import test from 'node:test'
import assert from 'node:assert/strict'
import {airGrade} from '../src/air.ts'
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
  assert.equal(airGrade({...single,message:'연결 실패'},1000),'미확인')
  assert.equal(airGrade(single,2_000_000),'미확인')
})
